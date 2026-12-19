import { z } from "zod";

export const pincodeRegex = /^[1-9][0-9]{5}$/;
export const phoneRegex = /^[6-9][0-9]{9}$/;

// ============ AUTH ============

export const registerSchema = z.object({
  name: z.string().min(2, "Name must be at least 2 characters").max(80),
  email: z.string().email("Enter a valid email address"),
  phone: z.string().regex(phoneRegex, "Enter a valid 10-digit mobile number").optional().or(z.literal("")),
  password: z.string().min(8, "Password must be at least 8 characters").max(100),
});

export const loginSchema = z.object({
  email: z.string().email("Enter a valid email address"),
  password: z.string().min(6, "Password must be at least 6 characters"),
});

// ============ ADDRESS ============

export const addressSchema = z.object({
  label: z.string().min(1, "Label is required"),
  fullName: z.string().min(2, "Full name is required"),
  phone: z.string().regex(phoneRegex, "Enter a valid 10-digit mobile number"),
  line1: z.string().min(3, "Address line is required"),
  line2: z.string().optional(),
  city: z.string().min(2, "City is required"),
  state: z.string().min(2, "State is required"),
  pincode: z.string().regex(pincodeRegex, "Enter a valid 6-digit pincode"),
  isDefault: z.boolean().optional(),
});

export const addressUpdateSchema = addressSchema.partial();

// ============ CART / CHECKOUT ============

export const cartLineInputSchema = z.object({
  productId: z.string().trim().min(1).max(100),
  quantity: z.coerce.number().int().min(1).max(10_000),
});

export const cartReplaceSchema = z.object({
  items: z.array(cartLineInputSchema).max(100),
});

export const cartMergeSchema = cartReplaceSchema;

export const cartUpdateSchema = z.object({
  productId: z.string().trim().min(1).max(100),
  quantity: z.coerce.number().int().min(0).max(10_000),
});

export const checkoutSchema = z.object({
  addressId: z.string().min(1, "Please select a delivery address"),
  deliveryOption: z.enum(["STANDARD", "EXPRESS", "SCHEDULED"]),
  deliverySlot: z.string().optional(),
  paymentMethod: z.enum(["UPI", "CARD", "COD"]),
  couponCode: z.string().optional(),
  notes: z.string().max(500).optional(),
  idempotencyKey: z.string().min(16).max(128).optional(),
});

export type CheckoutInput = z.infer<typeof checkoutSchema>;

// ============ PAYMENT ============

export const upiSchema = z.object({
  upiId: z.string().regex(/^[\w.\-]{2,}@[a-zA-Z]{2,}$/, "Enter a valid UPI ID (e.g. name@upi)"),
});

const luhnCheck = (num: string): boolean => {
  let sum = 0;
  for (let i = 0; i < num.length; i++) {
    let digit = Number(num[num.length - 1 - i]);
    if (i > 0) {
      digit *= i % 2 === 1 ? 2 : 1;
      if (digit > 9) digit -= 9;
    }
    sum += digit;
  }
  return sum % 10 === 0;
};

const isFutureExpiry = (expiry: string): boolean => {
  const match = expiry.match(/^(0[1-9]|1[0-2])\/(\d{2})$/);
  if (!match) return false;
  const month = Number(match[1]);
  const year = 2000 + Number(match[2]);
  const now = new Date();
  const endOfMonth = new Date(year, month, 0, 23, 59, 59);
  return endOfMonth >= now;
};

export const cardSchema = z.object({
  name: z.string().min(2, "Enter the name on card"),
  number: z.string().regex(/^\d{16}$/, "Enter a valid 16-digit card number").refine((v) => luhnCheck(v), "Card number failed Luhn check"),
  expiry: z.string().regex(/^(0[1-9]|1[0-2])\/\d{2}$/, "Use MM/YY format").refine((v) => isFutureExpiry(v), "Card expiry must be in the future"),
  cvv: z.string().regex(/^\d{3,4}$/, "Enter a valid CVV"),
});

// ============ SETTINGS ============

export const profileSchema = z.object({
  name: z.string().min(2).max(80),
  phone: z.string().regex(phoneRegex, "Enter a valid mobile number").optional().or(z.literal("")),
});

export const changePasswordSchema = z.object({
  currentPassword: z.string().min(6),
  newPassword: z.string().min(8, "New password must be at least 8 characters"),
});
