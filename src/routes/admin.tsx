import { createFileRoute, Link, Outlet } from "@tanstack/react-router";

import { AuthForm } from "@/components/admin/AuthForm";
import { Wordmark } from "@/components/admin/Wordmark";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { useAdmin } from "@/hooks/use-admin";
import { supabase } from "@/integrations/supabase/client";

export const Route = createFileRoute("/admin")({
  head: () => ({
    meta: [
      { title: "Owner panel · Aurevo" },
      { name: "description", content: "Manage Aurevo’s products, orders, reviews and store settings." },
      { name: "robots", content: "noindex" },
      { property: "og:title", content: "Owner panel · Aurevo" },
      { property: "og:description", content: "Manage Aurevo’s products, orders, reviews and store settings." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: AdminLayout,
});

const NAV = [
  { to: "/admin", label: "Dashboard", exact: true },
  { to: "/admin/orders", label: "Orders", exact: false },
  { to: "/admin/products", label: "Products", exact: false },
  { to: "/admin/reviews", label: "Reviews", exact: false },
  { to: "/admin/subscribers", label: "Subscribers", exact: false },
  { to: "/admin/settings", label: "Settings", exact: false },
] as const;

function AdminLayout() {
  const { loading, session, isAdmin } = useAdmin();

  if (loading) {
    return (
      <main className="mx-auto max-w-5xl space-y-4 p-4">
        <Skeleton className="h-10 w-40" />
        <Skeleton className="h-40 w-full" />
      </main>
    );
  }
  if (!session) return <AuthForm />;
  if (!isAdmin) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-secondary px-4">
        <div className="w-full max-w-sm space-y-4 border border-border bg-background p-6">
          <Wordmark />
          <h1 className="font-display text-xl font-extrabold">Owner access is not switched on yet</h1>
          <p className="text-sm text-muted-foreground">
            You’re signed in as {session.user.email}. This account still needs the admin role before it can open the
            panel.
          </p>
          <Button variant="outline" className="h-11 w-full" onClick={() => void supabase.auth.signOut()}>
            Sign out
          </Button>
        </div>
      </main>
    );
  }

  return (
    <div className="min-h-screen bg-background">
      <header className="sticky top-0 z-30 border-b border-border bg-background">
        <div className="mx-auto flex max-w-5xl items-center justify-between gap-3 px-4 py-3">
          <Link to="/admin" aria-label="Aurevo owner panel">
            <Wordmark />
          </Link>
          <Button variant="outline" size="sm" onClick={() => void supabase.auth.signOut()}>
            Sign out
          </Button>
        </div>
        <nav aria-label="Owner panel" className="mx-auto flex max-w-5xl gap-1 overflow-x-auto px-2 pb-2">
          {NAV.map((item) => (
            <Link
              key={item.to}
              to={item.to}
              activeOptions={{ exact: item.exact }}
              className="shrink-0 rounded-sm px-3 py-2 text-sm font-medium text-muted-foreground hover:bg-secondary focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-hidden"
              activeProps={{ className: "bg-primary text-primary-foreground hover:bg-primary" }}
            >
              {item.label}
            </Link>
          ))}
        </nav>
      </header>
      <main className="mx-auto max-w-5xl px-4 py-6">
        <Outlet />
      </main>
    </div>
  );
}
