import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod/v4";

import { apiError, apiHandlers, apiPost } from "@/lib/api-route";
import { allowRequest } from "@/lib/rate-limit.server";

export const Route = createFileRoute("/api/public/subscribers")({
  server: {
    handlers: apiHandlers(
      apiPost({
        name: "subscribe",
        summary: "Newsletter sign-up: stores the email, sends nothing.",
        public: true,
        input: z.object({ email: z.email().max(200) }),
        output: z.object({ ok: z.boolean() }),
        handler: async ({ input, request }) => {
          if (!(await allowRequest(request, "subscribe", 10, "1 hour"))) {
            throw apiError(429, "Too many sign-ups from this connection. Please try again later.");
          }
          const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
          const { error } = await supabaseAdmin
            .from("subscribers")
            .upsert({ email: input.email.trim().toLowerCase() }, { onConflict: "email", ignoreDuplicates: true });
          if (error) throw error;
          return { ok: true };
        },
      }),
    ),
  },
});
