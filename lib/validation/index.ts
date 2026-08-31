import { z } from "zod";

export const pincodeRegex = /^[1-9][0-9]{5}$/;
export const phoneRegex = /^[6-9][0-9]{9}$/;

// ============ AUTH ============

export const registerSchema = z.object({
  name: z.string().min(2, "Name must be at least 2 characters").max(80),
  email: z.string().email("Enter a valid email address"),
  phone: z.string().regex(phoneRegex, "Enter a valid 10-digit mobile number").optional().or(z.literal("")),
  password: z.string().min(6, "Password must be at least 6 characters").max(100),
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

export type AddressInput = z.infer<typeof addressSchema>;

// ============ CART / CHECKOUT ============

export const cartItemSchema = z.object({
  productId: z.string().min(1),
  quantity: z.number().int().min(1).max(100),
});

export const checkoutSchema = z.object({
  addressId: z.string().min(1, "Please select a delivery address"),
  deliveryOption: z.enum(["STANDARD", "EXPRESS", "SCHEDULED"]),
  deliverySlot: z.string().optional(),
  paymentMethod: z.enum(["UPI", "CARD", "COD"]),
  couponCode: z.string().optional(),
  notes: z.string().max(500).optional(),
});

export type CheckoutInput = z.infer<typeof checkoutSchema>;

// ============ PAYMENT ============

export const upiSchema = z.object({
  upiId: z.string().regex(/^[\w.\-]{2,}@[a-zA-Z]{2,}$/, "Enter a valid UPI ID (e.g. name@upi)"),
});

export const cardSchema = z.object({
  name: z.string().min(2, "Enter the name on card"),
  number: z.string().regex(/^\d{16}$/, "Enter a valid 16-digit card number"),
  expiry: z.string().regex(/^(0[1-9]|1[0-2])\/\d{2}$/, "Use MM/YY format"),
  cvv: z.string().regex(/^\d{3,4}$/, "Enter a valid CVV"),
});

// ============ PRODUCT ============

export const productSchema = z.object({
  name: z.string().min(2, "Name is required"),
  brand: z.string().min(1, "Brand is required"),
  categoryId: z.string().min(1, "Category is required"),
  description: z.string().min(10, "Description must be at least 10 characters"),
  image: z.string().url("Enter a valid image URL").optional().or(z.literal("")),
  unit: z.string().min(1, "Unit is required"),
  price: z.coerce.number().min(0, "Price must be 0 or more").positive("Price must be positive"),
  mrp: z.coerce.number().min(0).positive("MRP must be positive"),
  sku: z.string().min(1, "SKU is required"),
  stock: z.coerce.number().int().min(0, "Stock cannot be negative"),
  reorderPoint: z.coerce.number().int().min(0).optional(),
  isActive: z.boolean().optional(),
  isFeatured: z.boolean().optional(),
  isPopular: z.boolean().optional(),
  isNew: z.boolean().optional(),
  nutritionalInfo: z.string().optional(),
});

export type ProductInput = z.infer<typeof productSchema>;

// ============ CATEGORY ============

export const categorySchema = z.object({
  name: z.string().min(2, "Name is required"),
  description: z.string().optional(),
  image: z.string().url().optional().or(z.literal("")),
  sortOrder: z.coerce.number().int().optional(),
  isActive: z.boolean().optional(),
});

// ============ COUPON ============

export const couponSchema = z.object({
  code: z.string().min(3, "Code is required").max(20).regex(/^[A-Z0-9]+$/, "Use uppercase letters and numbers only"),
  description: z.string().optional(),
  discountType: z.enum(["PERCENT", "FIXED"]),
  discountValue: z.coerce.number().min(0.01, "Discount value is required"),
  minOrder: z.coerce.number().min(0).optional(),
  maxDiscount: z.coerce.number().min(0).optional().or(z.literal(undefined)),
  maxUsage: z.coerce.number().int().min(1).optional().or(z.literal(undefined)),
  expiresAt: z.string().optional().or(z.literal("")),
  isActive: z.boolean().optional(),
});

// ============ OFFER ============

export const offerSchema = z.object({
  title: z.string().min(2, "Title is required"),
  description: z.string().optional(),
  discountType: z.enum(["PERCENT", "FIXED"]),
  discountValue: z.coerce.number().min(0.01),
  minOrder: z.coerce.number().min(0).optional(),
  startDate: z.string().min(1, "Start date is required"),
  endDate: z.string().min(1, "End date is required"),
  isActive: z.boolean().optional(),
});

// ============ SETTINGS ============

export const profileSchema = z.object({
  name: z.string().min(2).max(80),
  phone: z.string().regex(phoneRegex, "Enter a valid mobile number").optional().or(z.literal("")),
});

export const changePasswordSchema = z.object({
  currentPassword: z.string().min(6),
  newPassword: z.string().min(6, "New password must be at least 6 characters"),
});
