// A simple counter in the database, keyed by the caller's IP address: enough to stop a loop, not a full defence.
export function callerIp(request: Request): string {
  return (
    request.headers.get("cf-connecting-ip") ??
    request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ??
    "unknown"
  );
}

export async function allowRequest(request: Request, scope: string, max: number, window: string): Promise<boolean> {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const { data, error } = await supabaseAdmin.rpc("check_rate_limit", {
    _key: `${scope}:${callerIp(request)}`,
    _max: max,
    _window: window,
  });
  if (error) throw error;
  return data === true;
}
