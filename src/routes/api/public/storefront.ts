import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod/v4";

import { apiGet, apiHandlers } from "@/lib/api-route";
import { SizeChartRow, Storefront } from "@/lib/api-schemas/store";

const iso = (value: string) => new Date(value).toISOString();

export const Route = createFileRoute("/api/public/storefront")({
  server: {
    handlers: apiHandlers(
      apiGet({
        name: "getStorefront",
        summary: "Everything the shop shows: settings, categories, published products and reviews.",
        public: true,
        output: Storefront,
        handler: async ({ supabase }) => {
          const [settings, categories, products, reviews] = await Promise.all([
            supabase.from("site_settings").select("*").eq("id", 1).single(),
            supabase.from("categories").select("id, slug, name").order("sort_order"),
            supabase
              .from("products")
              .select(
                "id, name, description, price, compare_at_price, category_id, sold_out, created_at, product_images(url, sort_order), product_sizes(size, stock)",
              )
              .eq("published", true)
              .order("created_at", { ascending: false })
              .order("id")
              .limit(500),
            supabase.from("reviews").select("id, author, rating, body, created_at").order("created_at", { ascending: false }).limit(500),
          ]);
          if (settings.error) throw settings.error;
          if (categories.error) throw categories.error;
          if (products.error) throw products.error;
          if (reviews.error) throw reviews.error;

          const order = ["S", "M", "L", "XL"];
          const ratings = reviews.data.map((r) => r.rating);
          const average = ratings.length ? ratings.reduce((a, b) => a + b, 0) / ratings.length : 0;
          return {
            settings: {
              announcements: settings.data.announcements,
              heroHeadline: settings.data.hero_headline,
              heroSubtext: settings.data.hero_subtext,
              heroImage: settings.data.hero_image_url,
              deliveryCharge: settings.data.delivery_charge,
              freeDeliveryThreshold: settings.data.free_delivery_threshold,
              sizeChart: z.array(SizeChartRow).catch([]).parse(settings.data.size_chart),
            },
            categories: categories.data,
            products: products.data.map((p) => ({
              id: p.id,
              name: p.name,
              description: p.description,
              price: p.price,
              compareAtPrice: p.compare_at_price,
              categoryId: p.category_id,
              soldOut: p.sold_out,
              images: [...p.product_images].sort((a, b) => a.sort_order - b.sort_order).map((i) => i.url),
              sizes: [...p.product_sizes]
                .sort((a, b) => order.indexOf(a.size) - order.indexOf(b.size))
                .map((s) => ({ size: s.size, stock: s.stock })),
              createdAt: iso(p.created_at),
            })),
            reviews: reviews.data.slice(0, 3).map((r) => ({
              id: r.id,
              author: r.author,
              rating: r.rating,
              body: r.body,
              createdAt: iso(r.created_at),
            })),
            reviewSummary: { average: Math.round(average * 10) / 10, count: ratings.length },
          };
        },
      }),
    ),
  },
});
