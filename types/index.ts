export type Role = "CUSTOMER" | "ADMIN";

export type OrderStatus =
  | "PLACED"
  | "CONFIRMED"
  | "PACKED"
  | "OUT_FOR_DELIVERY"
  | "DELIVERED"
  | "CANCELLED";

export type PaymentStatus = "PENDING" | "SUCCESS" | "FAILED" | "REFUNDED";

export type PaymentMethod = "UPI" | "CARD" | "COD";

export interface CartProduct {
  id: string;
  slug: string;
  name: string;
  brand: string;
  image?: string | null;
  unit: string;
  price: number;
  mrp: number;
  stock?: number;
}

export interface CartLine {
  product: CartProduct;
  quantity: number;
}

export interface WishlistProduct {
  id: string;
  slug: string;
  name: string;
  brand: string;
  image?: string | null;
  unit: string;
  price: number;
  mrp: number;
  categorySlug?: string;
}
