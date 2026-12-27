import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod/v4";

import { apiError, apiGet, apiHandlers } from "@/lib/api-route";
import { TrackedOrder } from "@/lib/api-schemas/store";
import { normalizePkPhone } from "@/lib/phone";
import { allowRequest } from "@/lib/rate-limit.server";

export const Route = createFileRoute("/api/public/orders/track")({
  server: {
    handlers: apiHandlers(
      apiGet({
        name: "trackOrder",
        summary: "Order status for a customer who knows both the order number and the phone number on it.",
        public: true,
        input: z.object({ orderNumber: z.string().trim().min(3).max(20), phone: z.string().trim().min(10).max(20) }),
        output: TrackedOrder,
        handler: async ({ input, request }) => {
          const phone = normalizePkPhone(input.phone);
          if (!phone) throw apiError(400, "Enter a Pakistani mobile number, like 03001234567.");
          if (!(await allowRequest(request, "track", 30, "1 hour"))) {
            throw apiError(429, "Too many tries. Please wait a while and try again.");
          }
          const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
          const { data, error } = await supabaseAdmin.rpc("track_order", { _number: input.orderNumber, _phone: phone });
          if (error) throw error;
          if (!data) throw apiError(404, "We couldn’t find an order with that number and phone.");
          const order = TrackedOrder.extend({ createdAt: z.string() }).parse(data);
          return { ...order, createdAt: new Date(order.createdAt).toISOString() };
        },
      }),
    ),
  },
});
