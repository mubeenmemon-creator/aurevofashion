import { formatRs } from "./format";

// Tells the owner about a new order through the Meta WhatsApp Business Cloud API.
// A business-started message needs the approved "new_order" template; a plain text message is the fallback
// and only arrives when the owner wrote to the business number in the last 24 hours.

const GRAPH = "https://graph.facebook.com/v21.0";
const NAMES = ["WHATSAPP_ACCESS_TOKEN", "WHATSAPP_PHONE_NUMBER_ID", "OWNER_WHATSAPP_NUMBER"] as const;

export type WhatsappResult = { status: "sent" | "failed" | "pending"; error: string | null };

export function whatsappMissing(): string[] {
  return NAMES.filter((name) => !process.env[name]);
}

// Template variables take no line breaks, tabs or long runs of spaces.
const param = (value: string) => value.replace(/\s+/g, " ").trim().slice(0, 900) || "-";

async function send(body: Record<string, unknown>): Promise<string | null> {
  try {
    const response = await fetch(`${GRAPH}/${process.env["WHATSAPP_PHONE_NUMBER_ID"]}/messages`, {
      method: "POST",
      headers: { Authorization: `Bearer ${process.env["WHATSAPP_ACCESS_TOKEN"]}`, "Content-Type": "application/json" },
      body: JSON.stringify({ messaging_product: "whatsapp", to: process.env["OWNER_WHATSAPP_NUMBER"], ...body }),
      signal: AbortSignal.timeout(8000),
    });
    if (response.ok) return null;
    const detail = (await response.json().catch(() => null)) as { error?: { message?: string } } | null;
    return detail?.error?.message ?? `WhatsApp answered ${response.status}`;
  } catch (error) {
    return error instanceof Error ? error.message : "WhatsApp could not be reached";
  }
}

export async function notifyOwnerWhatsapp(orderId: string): Promise<WhatsappResult> {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const { data: order, error } = await supabaseAdmin
    .from("orders")
    .select("*, order_items(product_name, size, quantity, line_total)")
    .eq("id", orderId)
    .single();
  if (error || !order) throw error ?? new Error("Order not found");

  const save = async (result: WhatsappResult): Promise<WhatsappResult> => {
    await supabaseAdmin
      .from("orders")
      .update({ whatsapp_status: result.status, whatsapp_error: result.error })
      .eq("id", orderId);
    return result;
  };

  const missing = whatsappMissing();
  if (missing.length > 0) return save({ status: "pending", error: "WhatsApp isn’t set up yet" });

  const lines = order.order_items.map(
    (i) => `• ${i.product_name} | Size ${i.size} | Qty ${i.quantity} | ${formatRs(i.line_total)}`,
  );
  const text = [
    `🛍️ New Aurevo order ${order.order_number}`,
    `Name: ${order.customer_name}`,
    `Phone: ${order.phone}`,
    `City: ${order.city}`,
    `Address: ${order.address}`,
    "Items:",
    ...lines,
    `Subtotal: ${formatRs(order.subtotal)}`,
    `Discount: ${formatRs(order.discount)}`,
    `Delivery: ${formatRs(order.delivery)}`,
    `Total (Cash on Delivery): ${formatRs(order.total)}`,
    `Notes: ${order.notes || "None"}`,
  ].join("\n");

  const template = {
    type: "template",
    template: {
      name: "new_order",
      language: { code: "en" },
      components: [
        {
          type: "body",
          parameters: [
            order.order_number,
            order.customer_name,
            order.phone,
            `${order.address}, ${order.city}`,
            order.order_items.map((i) => `${i.product_name} (${i.size}) x${i.quantity}`).join("; "),
            Math.round(order.total).toLocaleString("en-US"),
          ].map((value) => ({ type: "text", text: param(value) })),
        },
      ],
    },
  };

  let lastError = "";
  for (let attempt = 0; attempt < 3; attempt++) {
    if (attempt > 0) await new Promise((resolve) => setTimeout(resolve, 700 * attempt));
    const templateError = await send(template);
    if (templateError === null) return save({ status: "sent", error: null });
    const textError = await send({ type: "text", text: { body: text } });
    if (textError === null) return save({ status: "sent", error: null });
    lastError = `Template: ${templateError} · Text: ${textError}`;
  }
  return save({ status: "failed", error: lastError.slice(0, 500) });
}
