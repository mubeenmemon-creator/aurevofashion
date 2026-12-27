import { useQuery } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod";

import { Skeleton } from "@/components/ui/skeleton";
import { supabase } from "@/integrations/supabase/client";
import { formatRs } from "@/lib/format";

export const Route = createFileRoute("/admin/")({ component: Dashboard });

const DashboardData = z.object({
  todayOrders: z.number(),
  weekRevenue: z.number(),
  topProducts: z.array(z.object({ name: z.string(), pieces: z.number() })),
});

function Dashboard() {
  const { data, isLoading, isError } = useQuery({
    queryKey: ["admin", "dashboard"],
    queryFn: async () => {
      const { data: result, error } = await supabase.rpc("admin_dashboard");
      if (error) throw error;
      return DashboardData.parse(result);
    },
  });

  return (
    <div className="space-y-6">
      <h1 className="font-display text-3xl font-black tracking-tight">Dashboard</h1>
      {isError && <p role="alert" className="text-sm text-destructive">The figures didn’t load. Refresh to try again.</p>}
      <div className="grid gap-3 sm:grid-cols-2">
        <Figure label="Orders today" value={isLoading ? null : String(data?.todayOrders ?? 0)} />
        <Figure label="Revenue this week" value={isLoading ? null : formatRs(data?.weekRevenue ?? 0)} />
      </div>
      <section className="border border-border p-4">
        <h2 className="font-display text-lg font-extrabold">Top products</h2>
        {isLoading ? (
          <Skeleton className="mt-3 h-24 w-full" />
        ) : data && data.topProducts.length > 0 ? (
          <ol className="mt-3 divide-y divide-border">
            {data.topProducts.map((product, index) => (
              <li key={product.name} className="grid grid-cols-[minmax(0,1fr)_auto] gap-3 py-2 text-sm">
                <span className="truncate">
                  {index + 1}. {product.name}
                </span>
                <span className="tabular-nums text-muted-foreground">{product.pieces} sold</span>
              </li>
            ))}
          </ol>
        ) : (
          <p className="mt-3 text-sm text-muted-foreground">Your best sellers will show here after the first order.</p>
        )}
      </section>
    </div>
  );
}

function Figure({ label, value }: { label: string; value: string | null }) {
  return (
    <div className="border border-border p-4">
      <p className="text-sm text-muted-foreground">{label}</p>
      {value === null ? (
        <Skeleton className="mt-2 h-9 w-32" />
      ) : (
        <p className="mt-1 font-display text-3xl font-black tabular-nums">{value}</p>
      )}
    </div>
  );
}
