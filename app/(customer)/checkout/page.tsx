"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  MapPin,
  Truck,
  PackageCheck,
  CreditCard,
  Check,
  Loader2,
  Plus,
  ChevronRight,
  ShoppingBag,
  Home as HomeIcon,
  Briefcase,
} from "lucide-react";
import { toast } from "sonner";
import { syncCartNow, useCartStore } from "@/store/cart-store";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Separator } from "@/components/ui/separator";
import { Checkbox } from "@/components/ui/checkbox";
import { Card, CardContent } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { ProductImage } from "@/components/products/product-image";
import { RadioItem } from "@/components/checkout/radio-item";
import { formatINR } from "@/lib/utils";
import { FREE_DELIVERY_THRESHOLD, DELIVERY_FEES, calculateTax } from "@/lib/services/orders";
import type { CheckoutInput } from "@/lib/validation";

type Address = {
  id: string;
  label: string;
  fullName: string;
  phone: string;
  line1: string;
  line2?: string | null;
  city: string;
  state: string;
  pincode: string;
  isDefault?: boolean;
};

type CouponResult = { code: string; discount: number; description?: string | null };

function createIdempotencyKey() {
  if (typeof crypto !== "undefined" && "randomUUID" in crypto) {
    return crypto.randomUUID();
  }
  return `${Date.now()}-${Math.random().toString(36).slice(2)}-${Math.random()
    .toString(36)
    .slice(2)}`;
}

const STEPS = [
  { key: "address", label: "Address", icon: MapPin },
  { key: "delivery", label: "Delivery", icon: Truck },
  { key: "review", label: "Review", icon: PackageCheck },
  { key: "payment", label: "Payment", icon: CreditCard },
];

const DELIVERY_OPTIONS = [
  { key: "STANDARD", label: "Standard Delivery", desc: "Delivered in 2-3 hours", fee: DELIVERY_FEES.STANDARD },
  { key: "EXPRESS", label: "Express Delivery", desc: "Delivered in 60 minutes", fee: DELIVERY_FEES.EXPRESS },
  { key: "SCHEDULED", label: "Scheduled", desc: "Pick your slot", fee: DELIVERY_FEES.SCHEDULED },
] as const;

const SLOTS = ["9:00 AM - 11:00 AM", "11:00 AM - 1:00 PM", "1:00 PM - 3:00 PM", "3:00 PM - 5:00 PM", "5:00 PM - 7:00 PM", "7:00 PM - 9:00 PM"];

export default function CheckoutPage() {
  const router = useRouter();
  const { items, subtotal, ready } = useCartStore();
  const [step, setStep] = useState(0);
  const [placing, setPlacing] = useState(false);
  const idempotencyKeyRef = useRef(createIdempotencyKey());

  const [addresses, setAddresses] = useState<Address[]>([]);
  const [selectedAddress, setSelectedAddress] = useState<string | null>(null);
  const [showAddressForm, setShowAddressForm] = useState(false);
  const [newAddress, setNewAddress] = useState({ label: "Home", fullName: "", phone: "", line1: "", line2: "", city: "", state: "", pincode: "" });

  const [deliveryOption, setDeliveryOption] = useState<string>("STANDARD");
  const [slot, setSlot] = useState(SLOTS[1]);
  const [notes, setNotes] = useState("");

  const [paymentMethod, setPaymentMethod] = useState<string>("UPI");
  const [upiId, setUpiId] = useState("");
  const [card, setCard] = useState({ name: "", number: "", expiry: "", cvv: "" });

  const [couponCode, setCouponCode] = useState("");
  const [coupon, setCoupon] = useState<CouponResult | null>(null);
  const [couponError, setCouponError] = useState<string | null>(null);
  const [couponLoading, setCouponLoading] = useState(false);
  const [addressLoading, setAddressLoading] = useState(false);

  const subTotal = subtotal();
  const effectiveSubtotal = subTotal - (coupon?.discount ?? 0);
  const deliveryFee = effectiveSubtotal >= FREE_DELIVERY_THRESHOLD ? 0 : DELIVERY_FEES[deliveryOption as keyof typeof DELIVERY_FEES];
  const tax = calculateTax(effectiveSubtotal);
  const total = effectiveSubtotal + deliveryFee + tax;

  const loadAddresses = useCallback(async () => {
    try {
      const res = await fetch("/api/addresses", { cache: "no-store" });
      if (res.ok) {
        const data = await res.json();
        setAddresses(data.addresses);
        if (data.addresses.length > 0) {
          const def = data.addresses.find((a: Address) => a.isDefault) || data.addresses[0];
          setSelectedAddress((current) => current ?? def.id);
        }
      }
    } catch {}
  }, []);

  useEffect(() => {
    if (!ready || items.length === 0) return;
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void loadAddresses();
  }, [ready, items.length, loadAddresses]);

  const handleAddAddress = async () => {
    setAddressLoading(true);
    try {
      const res = await fetch("/api/addresses", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(newAddress),
      });
      const data = await res.json();
      if (!res.ok) {
        toast.error(data.error || "Could not add address");
        return;
      }
      toast.success("Address added");
      setShowAddressForm(false);
      setNewAddress({ label: "Home", fullName: "", phone: "", line1: "", line2: "", city: "", state: "", pincode: "" });
      await loadAddresses();
      setSelectedAddress(data.address.id);
    } catch {
      toast.error("Something went wrong");
    } finally {
      setAddressLoading(false);
    }
  };

  const applyCoupon = async () => {
    if (!couponCode.trim()) return;
    setCouponLoading(true);
    setCouponError(null);
    try {
      const res = await fetch("/api/coupons/validate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ code: couponCode, subtotal: subTotal }),
      });
      const data = await res.json();
      if (!res.ok) {
        setCoupon(null);
        setCouponError(data.error || "Invalid coupon");
        return;
      }
      setCoupon(data);
      setCouponError(null);
      toast.success("Coupon applied", { description: `You saved ${formatINR(data.discount)}` });
    } catch {
      setCouponError("Something went wrong");
    } finally {
      setCouponLoading(false);
    }
  };

  const placeOrder = async () => {
    if (placing) return;
    if (!selectedAddress) {
      toast.error("Please select a delivery address");
      return;
    }
    setPlacing(true);
    try {
      const body: CheckoutInput & {
        upiId?: string;
        card?: { name: string; number: string; expiry: string; cvv: string };
      } = {
        addressId: selectedAddress,
        deliveryOption: deliveryOption as CheckoutInput["deliveryOption"],
        deliverySlot: deliveryOption === "SCHEDULED" ? slot : undefined,
        paymentMethod: paymentMethod as CheckoutInput["paymentMethod"],
        couponCode: coupon?.code,
        notes: notes || undefined,
        idempotencyKey: idempotencyKeyRef.current,
      };
      if (paymentMethod === "UPI") body.upiId = upiId;
      if (paymentMethod === "CARD") {
        body.card = {
          name: card.name.trim(),
          number: card.number.replace(/\s/g, ""),
          expiry: card.expiry.trim(),
          cvv: card.cvv.trim(),
        };
      }

      const synced = await syncCartNow();
      if (!synced) {
        toast.error("Could not save your cart. Please try again.");
        setPlacing(false);
        return;
      }

      const res = await fetch("/api/checkout", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      const data = await res.json();
      if (!res.ok) {
        const keepKey =
          res.status === 409 &&
          (data.code === "CHECKOUT_IN_PROGRESS" ||
            data.code === "CHECKOUT_NEEDS_REVIEW");
        if (res.status >= 400 && res.status < 500 && !keepKey) {
          idempotencyKeyRef.current = createIdempotencyKey();
        }
        toast.error(data.error || "Could not place order");
        setPlacing(false);
        return;
      }
      useCartStore.getState().clearCart();
      toast.success("Order placed successfully!");
      router.push(`/checkout/success?order=${data.orderId}&num=${data.orderNumber}`);
    } catch {
      toast.error("Something went wrong");
      setPlacing(false);
    }
  };

  if (!ready) {
    return (
      <div className="container flex min-h-[40vh] items-center justify-center py-10">
        <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
      </div>
    );
  }

  if (items.length === 0) {
    return (
      <div className="container py-10">
        <EmptyState
          icon={ShoppingBag}
          title="Your cart is empty"
          description="You need items in your cart to checkout."
          actionLabel="Shop now"
          actionHref="/shop"
        />
      </div>
    );
  }

  const addressValid = !!selectedAddress;

  const canProceed = (key: string) => {
    if (key === "address") return addressValid;
    if (key === "delivery") return true;
    if (key === "review") return true;
    if (key === "payment") return true;
    return false;
  };

  return (
    <div className="container py-6 lg:py-10">
      <h1 className="font-display text-2xl font-bold tracking-tight sm:text-3xl">Checkout</h1>

      {/* Progress */}
      <ol className="mt-6 flex items-center gap-0 overflow-x-auto no-scrollbar">
        {STEPS.map((s, i) => {
          const Icon = s.icon;
          const active = i === step;
          const done = i < step;
          return (
            <li key={s.key} className="flex items-center">
              <button
                type="button"
                onClick={() => i < step && setStep(i)}
                className={`flex items-center gap-2 rounded-full px-3 py-1.5 text-sm font-medium ${active ? "bg-primary text-primary-foreground" : done ? "text-primary" : "text-muted-foreground"}`}
              >
                {done ? <Check className="h-4 w-4" /> : <Icon className="h-4 w-4" />}
                <span className="whitespace-nowrap hidden sm:inline">{s.label}</span>
              </button>
              {i < STEPS.length - 1 && (
                <div className={`mx-1 h-px w-6 sm:w-10 ${done ? "bg-primary" : "bg-border"}`} />
              )}
            </li>
          );
        })}
      </ol>

      <div className="mt-8 grid gap-6 lg:grid-cols-[1fr_360px]">
        <div className="space-y-6">
          {/* STEP 0: Address */}
          {step === 0 && (
            <Card>
              <CardContent className="p-5 sm:p-6">
                <div className="flex items-center gap-2">
                  <MapPin className="h-5 w-5 text-primary" />
                  <h2 className="font-display text-lg font-bold">Delivery Address</h2>
                </div>

                {addresses.length === 0 && !showAddressForm ? (
                  <button
                    type="button"
                    onClick={() => setShowAddressForm(true)}
                    className="mt-4 flex w-full items-center justify-center gap-2 rounded-xl border-2 border-dashed p-6 text-sm font-medium text-muted-foreground hover:border-primary hover:text-primary"
                  >
                    <Plus className="h-4 w-4" />
                    Add a new delivery address
                  </button>
                ) : (
                  <div className="mt-4 space-y-3">
                    {addresses.map((addr) => (
                      <button
                        key={addr.id}
                        type="button"
                        onClick={() => setSelectedAddress(addr.id)}
                        className={`flex w-full items-start gap-3 rounded-xl border p-4 text-left transition-colors ${selectedAddress === addr.id ? "border-primary bg-primary/5" : "hover:bg-muted"}`}
                      >
                        <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-secondary text-secondary-foreground">
                          {addr.label === "Office" || addr.label === "Work" ? <Briefcase className="h-4 w-4" /> : <HomeIcon className="h-4 w-4" />}
                        </span>
                        <div className="flex-1">
                          <div className="flex items-center gap-2">
                            <p className="font-semibold">{addr.fullName}</p>
                            <span className="rounded-full bg-muted px-2 py-0.5 text-xs">{addr.label}</span>
                          </div>
                          <p className="mt-0.5 text-sm text-muted-foreground">
                            {addr.line1}, {addr.line2 ? addr.line2 + ", " : ""}{addr.city}, {addr.state} - {addr.pincode}
                          </p>
                          <p className="text-xs text-muted-foreground">📞 {addr.phone}</p>
                        </div>
                        {selectedAddress === addr.id && (
                          <span className="flex h-5 w-5 items-center justify-center rounded-full bg-primary text-primary-foreground">
                            <Check className="h-3 w-3" />
                          </span>
                        )}
                      </button>
                    ))}
                    <button
                      type="button"
                      onClick={() => setShowAddressForm((s) => !s)}
                      className="flex items-center gap-2 text-sm font-medium text-primary hover:underline"
                    >
                      <Plus className="h-4 w-4" />
                      {showAddressForm ? "Cancel" : "Add new address"}
                    </button>
                  </div>
                )}

                {showAddressForm && (
                  <div className="mt-4 grid grid-cols-1 gap-4 rounded-xl border p-4 sm:grid-cols-2">
                    <div className="space-y-1.5">
                      <Label htmlFor="addr-fullname">Full name</Label>
                      <Input id="addr-fullname" value={newAddress.fullName} onChange={(e) => setNewAddress({ ...newAddress, fullName: e.target.value })} placeholder="Receiver name" />
                    </div>
                    <div className="space-y-1.5">
                      <Label htmlFor="addr-phone">Mobile number</Label>
                      <Input id="addr-phone" value={newAddress.phone} onChange={(e) => setNewAddress({ ...newAddress, phone: e.target.value })} placeholder="10-digit mobile" inputMode="numeric" />
                    </div>
                    <div className="space-y-1.5 sm:col-span-2">
                      <Label htmlFor="addr-line1">Address</Label>
                      <Input id="addr-line1" value={newAddress.line1} onChange={(e) => setNewAddress({ ...newAddress, line1: e.target.value })} placeholder="House no, street, area" />
                    </div>
                    <div className="space-y-1.5">
                      <Label htmlFor="addr-line2">Line 2 (optional)</Label>
                      <Input id="addr-line2" value={newAddress.line2} onChange={(e) => setNewAddress({ ...newAddress, line2: e.target.value })} placeholder="Landmark" />
                    </div>
                    <div className="space-y-1.5">
                      <Label htmlFor="addr-city">City</Label>
                      <Input id="addr-city" value={newAddress.city} onChange={(e) => setNewAddress({ ...newAddress, city: e.target.value })} />
                    </div>
                    <div className="space-y-1.5">
                      <Label htmlFor="addr-state">State</Label>
                      <Input id="addr-state" value={newAddress.state} onChange={(e) => setNewAddress({ ...newAddress, state: e.target.value })} />
                    </div>
                    <div className="space-y-1.5">
                      <Label htmlFor="addr-pin">Pincode</Label>
                      <Input id="addr-pin" value={newAddress.pincode} onChange={(e) => setNewAddress({ ...newAddress, pincode: e.target.value })} inputMode="numeric" maxLength={6} />
                    </div>
                    <div className="space-y-1.5 sm:col-span-2">
                      <Label htmlFor="addr-label">Label</Label>
                      <select
                        id="addr-label"
                        value={newAddress.label}
                        onChange={(e) => setNewAddress({ ...newAddress, label: e.target.value })}
                        className="flex h-10 w-full rounded-lg border border-input bg-background px-3 py-2 text-sm"
                      >
                        <option value="Home">Home</option>
                        <option value="Office">Office</option>
                        <option value="Other">Other</option>
                      </select>
                    </div>
                    <div className="sm:col-span-2">
                      <Button onClick={handleAddAddress} disabled={addressLoading}>
                        {addressLoading && <Loader2 className="h-4 w-4 animate-spin" />}
                        Save Address
                      </Button>
                    </div>
                  </div>
                )}

                <div className="mt-6 flex justify-end">
                  <Button onClick={() => canProceed("address") && setStep(1)} disabled={!addressValid}>
                    Continue to Delivery
                    <ChevronRight className="h-4 w-4" />
                  </Button>
                </div>
              </CardContent>
            </Card>
          )}

          {/* STEP 1: Delivery */}
          {step === 1 && (
            <Card>
              <CardContent className="p-5 sm:p-6">
                <div className="flex items-center gap-2">
                  <Truck className="h-5 w-5 text-primary" />
                  <h2 className="font-display text-lg font-bold">Delivery Option</h2>
                </div>
                <div className="mt-4 space-y-3">
                  {DELIVERY_OPTIONS.map((opt) => (
                    <RadioItem
                      key={opt.key}
                      title={opt.label}
                      subtitle={opt.desc}
                      price={effectiveSubtotal >= FREE_DELIVERY_THRESHOLD ? "FREE" : formatINR(opt.fee)}
                      checked={deliveryOption === opt.key}
                      onSelect={() => setDeliveryOption(opt.key)}
                    />
                  ))}
                </div>

                {deliveryOption === "SCHEDULED" && (
                  <div className="mt-4">
                    <Label>Select delivery slot</Label>
                    <div className="mt-2 grid grid-cols-2 gap-2 sm:grid-cols-3">
                      {SLOTS.map((s) => (
                        <button
                          key={s}
                          type="button"
                          onClick={() => setSlot(s)}
                          className={`rounded-lg border px-3 py-2 text-xs font-medium transition-colors ${slot === s ? "border-primary bg-primary text-primary-foreground" : "hover:bg-muted"}`}
                        >
                          {s}
                        </button>
                      ))}
                    </div>
                  </div>
                )}

                {deliveryOption === "SCHEDULED" && (
                  <div className="mt-4 space-y-1.5">
                    <Label htmlFor="notes">Delivery notes (optional)</Label>
                    <Textarea id="notes" value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Instructions for the delivery agent" />
                  </div>
                )}

                <div className="mt-6 flex justify-between">
                  <Button variant="outline" onClick={() => setStep(0)}>Back</Button>
                  <Button onClick={() => setStep(2)}>
                    Continue to Review
                    <ChevronRight className="h-4 w-4" />
                  </Button>
                </div>
              </CardContent>
            </Card>
          )}

          {/* STEP 2: Review */}
          {step === 2 && (
            <Card>
              <CardContent className="p-5 sm:p-6">
                <div className="flex items-center gap-2">
                  <PackageCheck className="h-5 w-5 text-primary" />
                  <h2 className="font-display text-lg font-bold">Order Review</h2>
                </div>

                <div className="mt-4 space-y-3">
                  {items.map((item) => (
                    <div key={item.product.id} className="flex items-center gap-3">
                      <div className="relative h-14 w-14 shrink-0 overflow-hidden rounded-lg bg-muted">
                        <ProductImage src={item.product.image} alt={item.product.name} fill sizes="56px" className="object-cover" />
                      </div>
                      <div className="flex-1">
                        <p className="text-sm font-semibold">{item.product.name}</p>
                        <p className="text-xs text-muted-foreground">Qty: {item.quantity}</p>
                      </div>
                      <span className="text-sm font-semibold">
                        {formatINR(item.product.price * item.quantity)}
                      </span>
                    </div>
                  ))}
                </div>

                <Separator className="my-4" />
                <p className="text-sm text-muted-foreground">
                  Delivery to:{" "}
                  <span className="font-medium text-foreground">
                    {addresses.find((a) => a.id === selectedAddress)?.fullName} —{" "}
                    {addresses.find((a) => a.id === selectedAddress)?.line1},{" "}
                    {addresses.find((a) => a.id === selectedAddress)?.city}
                  </span>
                </p>

                <div className="mt-6 flex justify-between">
                  <Button variant="outline" onClick={() => setStep(1)}>Back</Button>
                  <Button onClick={() => setStep(3)}>
                    Continue to Payment
                    <ChevronRight className="h-4 w-4" />
                  </Button>
                </div>
              </CardContent>
            </Card>
          )}

          {/* STEP 3: Payment */}
          {step === 3 && (
            <Card>
              <CardContent className="p-5 sm:p-6">
                <div className="flex items-center gap-2">
                  <CreditCard className="h-5 w-5 text-primary" />
                  <h2 className="font-display text-lg font-bold">Payment</h2>
                </div>

                <div className="mt-4 space-y-3">
                  <PaymentMethodOption
                    title="UPI"
                    desc="Pay using any UPI app (GPay, PhonePe, Paytm)"
                    checked={paymentMethod === "UPI"}
                    onSelect={() => setPaymentMethod("UPI")}
                  />
                  {paymentMethod === "UPI" && (
                    <div className="rounded-xl bg-muted/40 p-3">
                      <Label htmlFor="upi">UPI ID</Label>
                      <Input id="upi" value={upiId} onChange={(e) => setUpiId(e.target.value)} placeholder="yourname@upi" className="mt-1.5" />
                      <p className="mt-1.5 text-xs text-muted-foreground">Demo: enter any valid UPI ID. A valid one ends with a bank/UPI handle (e.g. name@okhdfcbank). Payment is simulated.</p>
                    </div>
                  )}

                  <PaymentMethodOption
                    title="Credit / Debit Card"
                    desc="Visa, Mastercard, RuPay"
                    checked={paymentMethod === "CARD"}
                    onSelect={() => setPaymentMethod("CARD")}
                  />
                  {paymentMethod === "CARD" && (
                    <div className="grid grid-cols-1 gap-3 rounded-xl bg-muted/40 p-3 sm:grid-cols-2">
                      <div className="space-y-1.5 sm:col-span-2">
                        <Label htmlFor="card-name">Name on card</Label>
                        <Input id="card-name" value={card.name} onChange={(e) => setCard({ ...card, name: e.target.value })} />
                      </div>
                      <div className="space-y-1.5 sm:col-span-2">
                        <Label htmlFor="card-number">Card number</Label>
                        <Input id="card-number" value={card.number} onChange={(e) => setCard({ ...card, number: e.target.value })} inputMode="numeric" placeholder="1234 5678 9012 3456" maxLength={19} />
                      </div>
                      <div className="space-y-1.5">
                        <Label htmlFor="card-expiry">Expiry (MM/YY)</Label>
                        <Input id="card-expiry" value={card.expiry} onChange={(e) => setCard({ ...card, expiry: e.target.value })} placeholder="MM/YY" maxLength={5} />
                      </div>
                      <div className="space-y-1.5">
                        <Label htmlFor="card-cvv">CVV</Label>
                        <Input id="card-cvv" value={card.cvv} onChange={(e) => setCard({ ...card, cvv: e.target.value })} type="password" inputMode="numeric" placeholder="•••" maxLength={4} />
                      </div>
                      <p className="text-xs text-muted-foreground sm:col-span-2">
                        Demo: enter any 16-digit card number. Payment is simulated — no real charge is made.
                      </p>
                    </div>
                  )}

                  <PaymentMethodOption
                    title="Cash on Delivery"
                    desc="Pay when your order arrives"
                    checked={paymentMethod === "COD"}
                    onSelect={() => setPaymentMethod("COD")}
                  />
                </div>

                <div className="mt-6 flex justify-between">
                  <Button variant="outline" onClick={() => setStep(2)}>Back</Button>
                  <Button onClick={placeOrder} disabled={placing}>
                    {placing && <Loader2 className="h-4 w-4 animate-spin" />}
                    {placing ? "Placing Order..." : `Place Order · ${formatINR(total)}`}
                  </Button>
                </div>
              </CardContent>
            </Card>
          )}
        </div>

        {/* Summary sidebar */}
        <div className="lg:sticky lg:top-28 lg:self-start">
          <Card>
            <CardContent className="p-5">
              <h3 className="font-display text-lg font-bold">Order Summary</h3>
              <div className="mt-3 space-y-2 text-sm">
                {items.map((item) => (
                  <div key={item.product.id} className="flex justify-between gap-2">
                    <span className="line-clamp-1 text-muted-foreground">
                      {item.product.name} × {item.quantity}
                    </span>
                    <span className="shrink-0 font-medium">
                      {formatINR(item.product.price * item.quantity)}
                    </span>
                  </div>
                ))}
              </div>

              <Separator className="my-4" />

              {/* Coupon */}
              <div className="mb-4">
                {!coupon ? (
                  <div className="space-y-2">
                    <Label htmlFor="coupon">Apply coupon</Label>
                    <div className="flex gap-2">
                      <Input id="coupon" value={couponCode} onChange={(e) => setCouponCode(e.target.value.toUpperCase())} placeholder="FRESH10" className="uppercase" />
                      <Button variant="secondary" onClick={applyCoupon} disabled={couponLoading} className="shrink-0">
                        {couponLoading ? <Loader2 className="h-4 w-4 animate-spin" /> : "Apply"}
                      </Button>
                    </div>
                    {couponError && <p className="text-xs font-medium text-destructive">{couponError}</p>}
                    <p className="text-xs text-muted-foreground">
                      Try <span className="font-semibold">FRESH10</span> for 10% off.
                    </p>
                  </div>
                ) : (
                  <div className="flex items-center justify-between rounded-lg border border-success/30 bg-success/10 p-3">
                    <div>
                      <p className="text-sm font-bold text-success">{coupon.code}</p>
                      <p className="text-xs text-muted-foreground">
                        {coupon.description} — You save {formatINR(coupon.discount)}
                      </p>
                    </div>
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => { setCoupon(null); setCouponCode(""); }}
                    >
                      Remove
                    </Button>
                  </div>
                )}
              </div>

              <div className="space-y-2 text-sm">
                <SummaryLine label="Subtotal" value={formatINR(subTotal)} />
                {coupon && <SummaryLine label={`Coupon (${coupon.code})`} value={`- ${formatINR(coupon.discount)}`} valueClass="text-success" />}
                <SummaryLine label="Delivery fee" value={deliveryFee === 0 ? "FREE" : formatINR(deliveryFee)} valueClass={deliveryFee === 0 ? "text-success" : undefined} />
                <SummaryLine label="Taxes (est. 5%)" value={formatINR(tax)} />
              </div>

              <Separator className="my-4" />
              <div className="flex justify-between">
                <span className="text-base font-bold">Total</span>
                <span className="text-base font-extrabold">{formatINR(total)}</span>
              </div>
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}

function SummaryLine({ label, value, valueClass }: { label: string; value: string; valueClass?: string }) {
  return (
    <div className="flex justify-between">
      <span className="text-muted-foreground">{label}</span>
      <span className={`font-semibold ${valueClass ?? ""}`}>{value}</span>
    </div>
  );
}

function PaymentMethodOption({ title, desc, checked, onSelect }: { title: string; desc: string; checked: boolean; onSelect: () => void }) {
  return (
    <button
      type="button"
      onClick={onSelect}
      className={`flex w-full items-center gap-3 rounded-xl border p-4 text-left transition-colors ${checked ? "border-primary bg-primary/5" : "hover:bg-muted"}`}
    >
      <span className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-full border-2 ${checked ? "border-primary" : "border-muted-foreground/30"}`}>
        {checked && <span className="h-2.5 w-2.5 rounded-full bg-primary" />}
      </span>
      <span>
        <span className="block font-semibold">{title}</span>
        <span className="block text-xs text-muted-foreground">{desc}</span>
      </span>
    </button>
  );
}
