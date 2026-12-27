// lovable-skill: expo-backend-api@14. Generated from src/routes/api/public/ by `bun run gen:api`; do not edit.
import { api, setTokenProvider } from "./lovable-api";
import { getAccessToken } from "./api-auth";

export { ApiError } from "./lovable-api";

setTokenProvider(getAccessToken);

export interface CreateOrderInput {
  name: string;
  phone: string;
  city: string;
  address: string;
  notes?: string;
  paymentMethod?: "cod";
  /**
   * @minItems 1
   * @maxItems 30
   */
  items: {
    productId: string;
    size: "S" | "M" | "L" | "XL";
    quantity: number;
  }[];
}
export interface CreateOrderOutput {
  orderNumber: string;
  status: string;
  createdAt: string;
  subtotal: number;
  discount: number;
  delivery: number;
  total: number;
  items: {
    productName: string;
    size: string;
    quantity: number;
    unitPrice: number;
    lineTotal: number;
  }[];
}
/** Guest checkout: saves the order, then tells the owner on WhatsApp. */
export function createOrder(input: CreateOrderInput): Promise<CreateOrderOutput> {
  return api.post<CreateOrderOutput>(`/api/public/orders`, input);
}

export interface GetStorefrontOutput {
  settings: {
    announcements: string[];
    heroHeadline: string;
    heroSubtext: string;
    heroImage: string | null;
    deliveryCharge: number;
    freeDeliveryThreshold: number | null;
    sizeChart: {
      size: string;
      chest: number;
      length: number;
    }[];
  };
  categories: {
    id: string;
    slug: string;
    name: string;
  }[];
  products: {
    id: string;
    name: string;
    description: string;
    price: number;
    compareAtPrice: number | null;
    categoryId: string;
    soldOut: boolean;
    images: string[];
    sizes: {
      size: string;
      stock: number;
    }[];
    createdAt: string;
  }[];
  reviews: {
    id: string;
    author: string;
    rating: number;
    body: string;
    createdAt: string;
  }[];
  reviewSummary: {
    average: number;
    count: number;
  };
}
/** Everything the shop shows: settings, categories, published products and reviews. */
export function getStorefront(): Promise<GetStorefrontOutput> {
  return api.get<GetStorefrontOutput>(`/api/public/storefront`);
}

export interface SubscribeInput {
  email: string;
}
export interface SubscribeOutput {
  ok: boolean;
}
/** Newsletter sign-up: stores the email, sends nothing. */
export function subscribe(input: SubscribeInput): Promise<SubscribeOutput> {
  return api.post<SubscribeOutput>(`/api/public/subscribers`, input);
}

export interface TrackOrderInput {
  orderNumber: string;
  phone: string;
}
export interface TrackOrderOutput {
  orderNumber: string;
  status: string;
  createdAt: string;
  total: number;
  items: {
    productName: string;
    size: string;
    quantity: number;
  }[];
}
/** Order status for a customer who knows both the order number and the phone number on it. */
export function trackOrder(input: TrackOrderInput): Promise<TrackOrderOutput> {
  return api.get<TrackOrderOutput>(`/api/public/orders/track` + "?input=" + encodeURIComponent(JSON.stringify(input)));
}
