"use client";

import { useEffect, useState, FormEvent } from "react";
import { Loader2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Switch } from "@/components/ui/switch";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from "@/components/ui/dialog";

type Category = { id: string; name: string };

export function ProductForm({
  open,
  onOpenChange,
  product,
  onSaved,
}: {
  open: boolean;
  onOpenChange: (o: boolean) => void;
  product: any;
  onSaved: () => void;
}) {
  const [categories, setCategories] = useState<Category[]>([]);
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState({
    name: "",
    brand: "",
    categoryId: "",
    description: "",
    image: "",
    unit: "",
    price: "",
    mrp: "",
    sku: "",
    stock: "",
    reorderPoint: "10",
    isActive: true,
    isFeatured: false,
    isPopular: false,
    isNew: false,
  });

  useEffect(() => {
    (async () => {
      const res = await fetch("/api/admin/categories", { cache: "no-store" });
      if (res.ok) {
        const data = await res.json();
        setCategories(data.categories);
      }
    })();
  }, []);

  useEffect(() => {
    if (product) {
      setForm({
        name: product.name,
        brand: product.brand,
        categoryId: product.categoryId ?? "",
        description: product.description ?? "",
        image: product.image ?? "",
        unit: product.unit,
        price: String(product.price),
        mrp: String(product.mrp),
        sku: "",
        stock: String(product.inventory?.stock ?? 0),
        reorderPoint: String(product.inventory?.reorderPoint ?? 10),
        isActive: product.isActive,
        isFeatured: product.isFeatured,
        isPopular: product.isPopular,
        isNew: product.isNew,
      });
    } else {
      setForm({
        name: "", brand: "", categoryId: "", description: "", image: "",
        unit: "", price: "", mrp: "", sku: "", stock: "0", reorderPoint: "10",
        isActive: true, isFeatured: false, isPopular: false, isNew: false,
      });
    }
  }, [product, open]);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (!form.name || !form.brand || !form.categoryId || !form.unit || !form.price || !form.mrp || !form.sku) {
      toast.error("Please fill in all required fields");
      return;
    }
    setSaving(true);
    try {
      const body = {
        name: form.name,
        brand: form.brand,
        categoryId: form.categoryId,
        description: form.description || "Fresh and quality checked.",
        image: form.image || undefined,
        unit: form.unit,
        price: Number(form.price),
        mrp: Number(form.mrp),
        sku: form.sku,
        stock: Number(form.stock || 0),
        reorderPoint: Number(form.reorderPoint || 10),
        isActive: form.isActive,
        isFeatured: form.isFeatured,
        isPopular: form.isPopular,
        isNew: form.isNew,
      };
      const res = await fetch(
        product ? `/api/admin/products/${product.id}` : "/api/admin/products",
        {
          method: product ? "PATCH" : "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(body),
        }
      );
      const data = await res.json();
      if (!res.ok) {
        toast.error(data.error || "Could not save product");
        return;
      }
      toast.success(product ? "Product updated" : "Product created");
      onOpenChange(false);
      onSaved();
    } catch {
      toast.error("Something went wrong");
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle>{product ? "Edit Product" : "Add Product"}</DialogTitle>
          <DialogDescription>
            {product ? "Update the details for this product." : "Create a new product in your catalog."}
          </DialogDescription>
        </DialogHeader>
        <form onSubmit={submit} className="space-y-4">
          <div className="grid gap-3 sm:grid-cols-2">
            <Field label="Product name">
              <Input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} placeholder="Fresh Apples" />
            </Field>
            <Field label="Brand">
              <Input value={form.brand} onChange={(e) => setForm({ ...form, brand: e.target.value })} placeholder="FarmGo" />
            </Field>
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <Field label="Category">
              <select value={form.categoryId} onChange={(e) => setForm({ ...form, categoryId: e.target.value })} className="flex h-10 w-full rounded-lg border border-input bg-background px-3 py-2 text-sm">
                <option value="">Select category</option>
                {categories.map((c) => (
                  <option key={c.id} value={c.id}>{c.name}</option>
                ))}
              </select>
            </Field>
            <Field label="Unit (e.g. 1 kg, 500 g)">
              <Input value={form.unit} onChange={(e) => setForm({ ...form, unit: e.target.value })} placeholder="1 kg" />
            </Field>
          </div>
          <Field label="Description">
            <Textarea value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} rows={3} placeholder="Short product description..." />
          </Field>
          <Field label="Image URL">
            <Input value={form.image} onChange={(e) => setForm({ ...form, image: e.target.value })} placeholder="/images/products/your-product.svg" />
          </Field>
          <div className="grid gap-3 sm:grid-cols-3">
            <Field label="Selling price (₹)">
              <Input type="number" value={form.price} onChange={(e) => setForm({ ...form, price: e.target.value })} placeholder="120" />
            </Field>
            <Field label="MRP (₹)">
              <Input type="number" value={form.mrp} onChange={(e) => setForm({ ...form, mrp: e.target.value })} placeholder="150" />
            </Field>
            <Field label="SKU">
              <Input value={form.sku} onChange={(e) => setForm({ ...form, sku: e.target.value })} placeholder="FM-1001" />
            </Field>
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <Field label="Stock">
              <Input type="number" value={form.stock} onChange={(e) => setForm({ ...form, stock: e.target.value })} />
            </Field>
            <Field label="Reorder point">
              <Input type="number" value={form.reorderPoint} onChange={(e) => setForm({ ...form, reorderPoint: e.target.value })} />
            </Field>
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <Toggle label="Active" checked={form.isActive} onChange={(v) => setForm({ ...form, isActive: v })} />
            <Toggle label="Featured" checked={form.isFeatured} onChange={(v) => setForm({ ...form, isFeatured: v })} />
            <Toggle label="Popular" checked={form.isPopular} onChange={(v) => setForm({ ...form, isPopular: v })} />
            <Toggle label="New arrival" checked={form.isNew} onChange={(v) => setForm({ ...form, isNew: v })} />
          </div>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>Cancel</Button>
            <Button type="submit" disabled={saving}>
              {saving && <Loader2 className="h-4 w-4 animate-spin" />}
              {product ? "Save Changes" : "Create Product"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="space-y-1.5">
      <Label>{label}</Label>
      {children}
    </div>
  );
}

function Toggle({ label, checked, onChange }: { label: string; checked: boolean; onChange: (v: boolean) => void }) {
  return (
    <div className="flex items-center justify-between rounded-lg border px-3 py-2.5">
      <span className="text-sm font-medium">{label}</span>
      <Switch checked={checked} onCheckedChange={onChange} />
    </div>
  );
}
