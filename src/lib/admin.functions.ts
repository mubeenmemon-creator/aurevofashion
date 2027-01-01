import type { SupabaseClient } from "@supabase/supabase-js";
import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";

import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import type { Database } from "@/integrations/supabase/types";

import { notifyOwnerWhatsapp, whatsappMissing } from "./whatsapp.server";

async function assertAdmin(context: { supabase: SupabaseClient<Database>; userId: string }) {
  const { data, error } = await context.supabase.rpc("has_role", { _user_id: context.userId, _role: "admin" });
  if (error || data !== true) throw new Error("Only the store owner can do this.");
}

export const resendWhatsapp = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => z.object({ orderId: z.string().uuid() }).parse(d))
  .handler(async ({ data, context }) => {
    await assertAdmin(context);
    return notifyOwnerWhatsapp(data.orderId);
  });

export const getWhatsappSetup = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    await assertAdmin(context);
    const missing = whatsappMissing();
    return { configured: missing.length === 0, missing };
  });

// Called after sign-in: turns the OWNER_EMAIL login into the admin. Everyone else gets false.
export const claimOwnerAccess = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { claimOwner } = await import("./owner.server");
    return { admin: await claimOwner(context.userId) };
  });
