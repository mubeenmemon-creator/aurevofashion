import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";
import { format } from "date-fns";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { supabase } from "@/integrations/supabase/client";
import { downloadCsv } from "@/lib/csv";

export const Route = createFileRoute("/admin/subscribers")({ component: Subscribers });

async function fetchAllSubscribers() {
  const rows: { id: string; email: string; created_at: string }[] = [];
  for (;;) {
    const { data, error } = await supabase
      .from("subscribers")
      .select("id, email, created_at")
      .order("created_at", { ascending: false })
      .order("id")
      .range(rows.length, rows.length + 999);
    if (error) throw error;
    rows.push(...data);
    if (data.length === 0) return rows;
  }
}

function Subscribers() {
  const queryClient = useQueryClient();
  const { data, isLoading, isError } = useQuery({ queryKey: ["admin", "subscribers"], queryFn: fetchAllSubscribers });
  const remove = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from("subscribers").delete().eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["admin", "subscribers"] }),
    onError: () => toast.error("That subscriber could not be removed."),
  });

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="font-display text-3xl font-black tracking-tight">Subscribers</h1>
        <Button
          variant="outline"
          disabled={!data || data.length === 0}
          onClick={() =>
            data &&
            downloadCsv(
              "aurevo-subscribers.csv",
              ["Email", "Subscribed"],
              data.map((row) => [row.email, format(new Date(row.created_at), "yyyy-MM-dd HH:mm")]),
            )
          }
        >
          Export CSV
        </Button>
      </div>
      {isError && <p role="alert" className="text-sm text-destructive">Subscribers didn’t load. Refresh to try again.</p>}
      {isLoading ? (
        <Skeleton className="h-32 w-full" />
      ) : data && data.length > 0 ? (
        <ul className="divide-y divide-border border border-border">
          {data.map((row) => (
            <li key={row.id} className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3 px-3 py-2">
              <div className="min-w-0">
                <p className="truncate text-sm font-medium">{row.email}</p>
                <p className="text-xs text-muted-foreground">{format(new Date(row.created_at), "d MMM yyyy")}</p>
              </div>
              <Button variant="ghost" size="sm" onClick={() => remove.mutate(row.id)} aria-label={`Remove ${row.email}`}>
                Remove
              </Button>
            </li>
          ))}
        </ul>
      ) : (
        <p className="border border-border p-6 text-sm text-muted-foreground">
          Emails from the app’s newsletter sign-up will show here.
        </p>
      )}
    </div>
  );
}
