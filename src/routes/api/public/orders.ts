import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod/v4";

import { apiError, apiHandlers, apiPost } from "@/lib/api-route";
import { OrderSummary, SIZES } from "@/lib/api-schemas/store";
import { cleanText } from "@/lib/format";
import { normalizePkPhone } from "@/lib/phone";
import { allowRequest, callerIp } from "@/lib/rate-limit.server";
import { notifyOwnerWhatsapp } from "@/lib/whatsapp.server";

const CreateOrderInput = z.object({
  name: z.string().trim().min(2).max(80),
  phone: z.string().trim().min(10).max(20),
  city: z.string().trim().min(2).max(60),
  address: z.string().trim().min(8).max(300),
  notes: z.string().trim().max(500).optional(),
  // Cash on delivery today; online methods join this list later.
  paymentMethod: z.enum(["cod"]).optional(),
  items: z
    .array(z.object({ productId: z.uuid(), size: z.enum(SIZES), quantity: z.number().int().min(1).max(10) }))
    .min(1)
    .max(30),
});

export const Route = createFileRoute("/api/public/orders")({
  server: {
    handlers: apiHandlers(
      apiPost({
        name: "createOrder",
        summary: "Guest checkout: saves the order, then tells the owner on WhatsApp.",
        // Guest checkout has no accounts: the input is validated, counted per phone and per IP, and the
        // WhatsApp message only ever goes to the owner's own number.
        public: true,
        input: CreateOrderInput,
        output: OrderSummary,
        handler: async ({ input, request }) => {
          const phone = normalizePkPhone(input.phone);
          if (!phone) throw apiError(400, "Enter a Pakistani mobile number, like 03001234567.");
          if (!(await allowRequest(request, "order", 20, "1 hour"))) {
            throw apiError(429, "Too many orders from this connection. Please try again later.");
          }
          const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
          const { data, error } = await supabaseAdmin.rpc("create_order", {
            _payload: {
              name: cleanText(input.name),
              phone,
              city: cleanText(input.city),
              address: cleanText(input.address),
              notes: input.notes ? cleanText(input.notes) : "",
              ip: callerIp(request),
              items: input.items.map((i) => ({ product_id: i.productId, size: i.size, quantity: i.quantity })),
            },
          });
          if (error) {
            const message = error.message;
            if (message.includes("RATE_LIMIT")) {
              throw apiError(429, "This number has placed 5 orders in the last hour. Please try again later.");
            }
            const gone = /(?:UNAVAILABLE|OUT_OF_STOCK):(.+)/.exec(message)?.[1];
            if (gone) throw apiError(409, `${gone} is no longer available. Please update your bag.`);
            throw error;
          }
          const order = z.object({ id: z.uuid() }).and(OrderSummary.extend({ createdAt: z.string() })).parse(data);
          // The order is saved; a WhatsApp failure is recorded on it and never reaches the customer.
          try {
            await notifyOwnerWhatsapp(order.id);
          } catch (notifyError) {
            console.error("[whatsapp] notify failed", notifyError);
          }
          return { ...order, createdAt: new Date(order.createdAt).toISOString() };
        },
      }),
    ),
  },
});
