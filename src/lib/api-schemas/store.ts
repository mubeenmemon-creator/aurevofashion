import { z } from "zod/v4";

export const SIZES = ["S", "M", "L", "XL"] as const;

export const Category = z.object({ id: z.uuid(), slug: z.string(), name: z.string() });

export const Product = z.object({
  id: z.uuid(),
  name: z.string(),
  description: z.string(),
  price: z.number(),
  compareAtPrice: z.number().nullable(),
  categoryId: z.uuid(),
  soldOut: z.boolean(),
  // Paths on this backend, such as /api/public/media/<file>; the phone adds its backend address.
  images: z.array(z.string()),
  sizes: z.array(z.object({ size: z.string(), stock: z.number() })),
  createdAt: z.iso.datetime({ offset: true }),
});

export const SizeChartRow = z.object({ size: z.string(), chest: z.number(), length: z.number() });

export const Settings = z.object({
  announcements: z.array(z.string()),
  heroHeadline: z.string(),
  heroSubtext: z.string(),
  heroImage: z.string().nullable(),
  deliveryCharge: z.number(),
  freeDeliveryThreshold: z.number().nullable(),
  sizeChart: z.array(SizeChartRow),
});

export const Review = z.object({
  id: z.uuid(),
  author: z.string(),
  rating: z.number(),
  body: z.string(),
  createdAt: z.iso.datetime({ offset: true }),
});

export const Storefront = z.object({
  settings: Settings,
  categories: z.array(Category),
  products: z.array(Product),
  reviews: z.array(Review),
  reviewSummary: z.object({ average: z.number(), count: z.number() }),
});

export const OrderLine = z.object({
  productName: z.string(),
  size: z.string(),
  quantity: z.number(),
  unitPrice: z.number(),
  lineTotal: z.number(),
});

export const OrderSummary = z.object({
  orderNumber: z.string(),
  status: z.string(),
  createdAt: z.iso.datetime({ offset: true }),
  subtotal: z.number(),
  discount: z.number(),
  delivery: z.number(),
  total: z.number(),
  items: z.array(OrderLine),
});

export const TrackedOrder = z.object({
  orderNumber: z.string(),
  status: z.string(),
  createdAt: z.iso.datetime({ offset: true }),
  total: z.number(),
  items: z.array(z.object({ productName: z.string(), size: z.string(), quantity: z.number() })),
});
