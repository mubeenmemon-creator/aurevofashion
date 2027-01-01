import { isOwnerEmail } from "./owner";

// Gives the admin role to the signed-in user only when their confirmed email is OWNER_EMAIL.
// The role table accepts writes from the server alone, so nobody can grant it to themselves.
export async function claimOwner(userId: string): Promise<boolean> {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const { data, error } = await supabaseAdmin.auth.admin.getUserById(userId);
  if (error || !data.user) return false;
  const { email, email_confirmed_at: confirmedAt } = data.user;
  if (!isOwnerEmail(email, Boolean(confirmedAt), process.env["OWNER_EMAIL"])) return false;
  const { error: insertError } = await supabaseAdmin.from("user_roles").insert({ user_id: userId, role: "admin" });
  // 23505: the role is already there.
  if (insertError && insertError.code !== "23505") throw insertError;
  return true;
}
