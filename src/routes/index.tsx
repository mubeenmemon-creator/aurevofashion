import { createFileRoute, Link } from "@tanstack/react-router";

import { Wordmark } from "@/components/admin/Wordmark";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "Aurevo: streetwear made in Pakistan" },
      { name: "description", content: "Aurevo is a Pakistani streetwear brand. Shop the latest pieces in the Aurevo app." },
      { property: "og:title", content: "Aurevo: streetwear made in Pakistan" },
      { property: "og:description", content: "Shop the latest Aurevo pieces in the app for iPhone and Android." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: Index,
});

function Index() {
  return (
    <main className="flex min-h-screen items-center justify-center bg-background px-4">
      <div className="max-w-md text-center">
        <Wordmark className="text-5xl" />
        <h1 className="mt-4 font-display text-2xl font-extrabold">Wear it first.</h1>
        <p className="mt-2 text-sm text-muted-foreground">
          New pieces, made in Pakistan. Shop Aurevo in the app for iPhone and Android.
        </p>
        <Link to="/admin" className="mt-8 inline-block text-sm underline underline-offset-4">
          Owner sign in
        </Link>
      </div>
    </main>
  );
}
