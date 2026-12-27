import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { format } from "date-fns";
import { useState } from "react";
import { toast } from "sonner";
import { z } from "zod";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { supabase } from "@/integrations/supabase/client";
import type { Database } from "@/integrations/supabase/types";
import { resendWhatsapp } from "@/lib/admin.functions";
import { downloadCsv } from "@/lib/csv";
import { formatRs } from "@/lib/format";

type OrderStatus = Database["public"]["Enums"]["order_status"];
const STATUSES: { value: OrderStatus; label: string }[] = [
  { value: "new", label: "New" },
  { value: "confirmed", label: "Confirmed" },
  { value: "dispatched", label: "Dispatched" },
  { value: "delivered", label: "Delivered" },
  { value: "cancelled", label: "Cancelled" },
];
const statusLabel = (value: string) => STATUSES.find((s) => s.value === value)?.label ?? value;
const isStatus = (value: string | undefined): value is OrderStatus => STATUSES.some((s) => s.value === value);

export const Route = createFileRoute("/admin/orders")({
  validateSearch: z.object({ status: z.string().optional(), from: z.string().optional(), to: z.string().optional() }),
  component: Orders,
});

interface Filters {
  status?: string | undefined;
  from?: string | undefined;
  to?: string | undefined;
}
const isDay = (value: string | undefined): value is string => /^\d{4}-\d{2}-\d{2}$/.test(value ?? "");

// Days are Pakistan days (UTC+5).
async function fetchOrders(filters: Filters, start: number, end: number) {
  let query = supabase
    .from("orders")
    .select("*, order_items(id, product_name, size, quantity, unit_price, line_total)")
    .order("created_at", { ascending: false })
    .order("id")
    .range(start, end);
  if (isStatus(filters.status)) query = query.eq("status", filters.status);
  if (isDay(filters.from)) query = query.gte("created_at", new Date(`${filters.from}T00:00:00+05:00`).toISOString());
  if (isDay(filters.to)) query = query.lte("created_at", new Date(`${filters.to}T23:59:59.999+05:00`).toISOString());
  const { data, error } = await query;
  if (error) throw error;
  return data;
}
type Order = Awaited<ReturnType<typeof fetchOrders>>[number];

const PAGE = 100;

function whatsappBadge(order: Order) {
  if (order.whatsapp_status === "sent") return <Badge variant="secondary">WhatsApp sent</Badge>;
  if (order.whatsapp_status === "failed") return <Badge variant="destructive">WhatsApp failed</Badge>;
  return <Badge variant="outline">WhatsApp pending</Badge>;
}

function Orders() {
  const search = Route.useSearch();
  const navigate = Route.useNavigate();
  const queryClient = useQueryClient();
  const [openId, setOpenId] = useState<string | null>(null);
  const [pages, setPages] = useState(1);
  const [exporting, setExporting] = useState(false);
  const resend = useServerFn(resendWhatsapp);

  const orders = useQuery({
    queryKey: ["admin", "orders", search, pages],
    queryFn: () => fetchOrders(search, 0, pages * PAGE - 1),
  });
  const open = orders.data?.find((order) => order.id === openId) ?? null;
  const refresh = () => queryClient.invalidateQueries({ queryKey: ["admin"] });

  const setFilter = (patch: Filters) => {
    setPages(1);
    void navigate({ to: ".", search: (prev) => ({ ...prev, ...patch }) });
  };

  const setStatus = useMutation({
    mutationFn: async ({ id, status }: { id: string; status: OrderStatus }) => {
      const { error } = await supabase.from("orders").update({ status }).eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => {
      toast.success("Status updated");
      return refresh();
    },
    onError: () => toast.error("The status could not be changed."),
  });
  const resendMessage = useMutation({
    mutationFn: (orderId: string) => resend({ data: { orderId } }),
    onSuccess: (result) => {
      if (result.status === "sent") toast.success("WhatsApp message sent");
      else toast.error(result.error ?? "The WhatsApp message was not sent.");
      return refresh();
    },
    onError: () => toast.error("The WhatsApp message was not sent."),
  });

  const exportCsv = async () => {
    setExporting(true);
    try {
      const all: Order[] = [];
      for (;;) {
        const page = await fetchOrders(search, all.length, all.length + 999);
        all.push(...page);
        if (page.length === 0) break;
      }
      downloadCsv(
        "aurevo-orders.csv",
        ["Order", "Date", "Status", "Name", "Phone", "City", "Address", "Items", "Subtotal", "Discount", "Delivery", "Total", "Notes", "WhatsApp"],
        all.map((o) => [
          o.order_number,
          format(new Date(o.created_at), "yyyy-MM-dd HH:mm"),
          statusLabel(o.status),
          o.customer_name,
          o.phone,
          o.city,
          o.address,
          o.order_items.map((i) => `${i.product_name} (${i.size}) x${i.quantity}`).join("; "),
          o.subtotal,
          o.discount,
          o.delivery,
          o.total,
          o.notes,
          o.whatsapp_status,
        ]),
      );
    } catch {
      toast.error("The export failed. Please try again.");
    } finally {
      setExporting(false);
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="font-display text-3xl font-black tracking-tight">Orders</h1>
        <Button variant="outline" disabled={exporting} onClick={() => void exportCsv()}>
          {exporting ? "Exporting…" : "Export CSV"}
        </Button>
      </div>

      <div className="grid gap-3 sm:grid-cols-3">
        <div className="space-y-1">
          <Label htmlFor="filter-status">Status</Label>
          <Select value={isStatus(search.status) ? search.status : "all"} onValueChange={(value) => setFilter({ status: value === "all" ? undefined : value })}>
            <SelectTrigger id="filter-status">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All statuses</SelectItem>
              {STATUSES.map((status) => (
                <SelectItem key={status.value} value={status.value}>
                  {status.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        <div className="space-y-1">
          <Label htmlFor="filter-from">From</Label>
          <Input id="filter-from" type="date" value={search.from ?? ""} onChange={(e) => setFilter({ from: e.target.value || undefined })} />
        </div>
        <div className="space-y-1">
          <Label htmlFor="filter-to">To</Label>
          <Input id="filter-to" type="date" value={search.to ?? ""} onChange={(e) => setFilter({ to: e.target.value || undefined })} />
        </div>
      </div>

      {orders.isError && <p role="alert" className="text-sm text-destructive">Orders didn’t load. Refresh to try again.</p>}
      {orders.isLoading ? (
        <Skeleton className="h-40 w-full" />
      ) : orders.data && orders.data.length > 0 ? (
        <>
          <ul className="divide-y divide-border border border-border">
            {orders.data.map((order) => (
              <li key={order.id}>
                <button
                  type="button"
                  onClick={() => setOpenId(order.id)}
                  className="grid w-full grid-cols-[minmax(0,1fr)_auto] items-center gap-x-3 gap-y-1 px-3 py-3 text-left hover:bg-secondary focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-hidden md:grid-cols-[110px_minmax(0,1fr)_150px_110px_auto]"
                >
                  <span className="font-display font-extrabold">{order.order_number}</span>
                  <span className="text-right text-sm tabular-nums md:order-4">{formatRs(order.total)}</span>
                  <span className="min-w-0 truncate text-sm">
                    {order.customer_name} · {order.city}
                  </span>
                  <span className="text-right text-xs text-muted-foreground md:text-left">{format(new Date(order.created_at), "d MMM, h:mm a")}</span>
                  <span className="col-span-2 flex flex-wrap gap-1 md:order-5 md:col-span-1">
                    <Badge>{statusLabel(order.status)}</Badge>
                    {whatsappBadge(order)}
                  </span>
                </button>
              </li>
            ))}
          </ul>
          {orders.data.length === pages * PAGE && (
            <Button variant="outline" className="w-full" onClick={() => setPages(pages + 1)}>
              Show more orders
            </Button>
          )}
        </>
      ) : (
        <p className="border border-border p-6 text-sm text-muted-foreground">No orders match. New orders from the app show here.</p>
      )}

      <Dialog open={open !== null} onOpenChange={(isOpen) => !isOpen && setOpenId(null)}>
        <DialogContent className="max-h-[90vh] overflow-y-auto">
          {open && (
            <div className="space-y-4">
              <DialogHeader>
                <DialogTitle>Order {open.order_number}</DialogTitle>
                <DialogDescription>{format(new Date(open.created_at), "d MMM yyyy, h:mm a")} · Cash on Delivery</DialogDescription>
              </DialogHeader>
              <dl className="grid grid-cols-[90px_minmax(0,1fr)] gap-x-3 gap-y-1 text-sm">
                <dt className="text-muted-foreground">Name</dt>
                <dd>{open.customer_name}</dd>
                <dt className="text-muted-foreground">Phone</dt>
                <dd>{open.phone}</dd>
                <dt className="text-muted-foreground">City</dt>
                <dd>{open.city}</dd>
                <dt className="text-muted-foreground">Address</dt>
                <dd className="break-words">{open.address}</dd>
                <dt className="text-muted-foreground">Notes</dt>
                <dd className="break-words">{open.notes || "None"}</dd>
              </dl>
              <ul className="divide-y divide-border border-y border-border text-sm">
                {open.order_items.map((item) => (
                  <li key={item.id} className="grid grid-cols-[minmax(0,1fr)_auto] gap-3 py-2">
                    <span className="min-w-0">
                      {item.product_name} · Size {item.size} · Qty {item.quantity}
                    </span>
                    <span className="tabular-nums">{formatRs(item.line_total)}</span>
                  </li>
                ))}
              </ul>
              <dl className="grid grid-cols-[minmax(0,1fr)_auto] gap-y-1 text-sm tabular-nums">
                <dt>Subtotal</dt>
                <dd>{formatRs(open.subtotal)}</dd>
                <dt>Bundle discount</dt>
                <dd>−{formatRs(open.discount)}</dd>
                <dt>Delivery</dt>
                <dd>{formatRs(open.delivery)}</dd>
                <dt className="font-bold">Total</dt>
                <dd className="font-bold">{formatRs(open.total)}</dd>
              </dl>
              <div className="space-y-1">
                <Label htmlFor="order-status">Status</Label>
                <Select value={open.status} onValueChange={(value) => isStatus(value) && setStatus.mutate({ id: open.id, status: value })}>
                  <SelectTrigger id="order-status">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {STATUSES.map((status) => (
                      <SelectItem key={status.value} value={status.value}>
                        {status.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-2 border border-border p-3">
                <div className="flex flex-wrap items-center gap-2">
                  {whatsappBadge(open)}
                  {open.whatsapp_error && <span className="text-xs text-muted-foreground">{open.whatsapp_error}</span>}
                </div>
                <div className="flex flex-wrap gap-2">
                  <Button variant="outline" size="sm" disabled={resendMessage.isPending} onClick={() => resendMessage.mutate(open.id)}>
                    {resendMessage.isPending ? "Sending…" : "Resend WhatsApp"}
                  </Button>
                  <Button asChild size="sm">
                    <a
                      href={`https://wa.me/${open.phone.replace(/\D/g, "")}?text=${encodeURIComponent(
                        `Hi ${open.customer_name}, this is Aurevo. We received your order ${open.order_number} and will confirm it shortly.`,
                      )}`}
                      target="_blank"
                      rel="noreferrer"
                    >
                      Message customer on WhatsApp
                    </a>
                  </Button>
                </div>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
