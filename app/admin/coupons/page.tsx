"use client";

import { useEffect, useState, FormEvent } from "react";
import { Plus, Loader2, Pencil, Trash2, BadgePercent } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Badge } from "@/components/ui/badge";
import { EmptyState } from "@/components/ui/empty-state";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from "@/components/ui/dialog";
import { formatDate, formatINR } from "@/lib/utils";

type Coupon = {
  id: string;
  code: string;
  description?: string | null;
  discountType: "PERCENT" | "FIXED";
  discountValue: number;
  minOrder: number;
  maxDiscount?: number | null;
  maxUsage?: number | null;
  expiresAt?: string | null;
  isActive: boolean;
  _count?: { usages: number };
};

const now = new Date();
const tomorrow = new Date(now.getTime() + 30 * 86400000).toISOString().slice(0, 10);

export default function AdminCouponsPage() {
  const [coupons, setCoupons] = useState<Coupon[]>([]);
  const [loading, setLoading] = useState(true);
  const [open, setOpen] = useState(false);
  const [edit, setEdit] = useState<Coupon | null>(null);
  const [form, setForm] = useState({
    code: "", description: "", discountType: "PERCENT", discountValue: "",
    minOrder: "0", maxDiscount: "", maxUsage: "", expiresAt: tomorrow, isActive: true,
  });
  const [saving, setSaving] = useState(false);
  const [deleteId, setDeleteId] = useState<string | null>(null);
  const [deleting, setDeleting] = useState(false);

  const load = async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/admin/coupons", { cache: "no-store" });
      if (res.ok) setCoupons((await res.json()).coupons);
    } finally { setLoading(false); }
  };
  useEffect(() => { load(); }, []);

  const openAdd = () => {
    setEdit(null);
    setForm({ code: "", description: "", discountType: "PERCENT", discountValue: "", minOrder: "0", maxDiscount: "", maxUsage: "", expiresAt: tomorrow, isActive: true });
    setOpen(true);
  };
  const openEdit = (c: Coupon) => {
    setEdit(c);
    setForm({
      code: c.code,
      description: c.description ?? "",
      discountType: c.discountType,
      discountValue: String(c.discountValue),
      minOrder: String(c.minOrder),
      maxDiscount: c.maxDiscount != null ? String(c.maxDiscount) : "",
      maxUsage: c.maxUsage != null ? String(c.maxUsage) : "",
      expiresAt: c.expiresAt ? new Date(c.expiresAt).toISOString().slice(0, 10) : "",
      isActive: c.isActive,
    });
    setOpen(true);
  };

  const save = async (e: FormEvent) => {
    e.preventDefault();
    if (!form.code || !form.discountValue) { toast.error("Code and discount value are required"); return; }
    setSaving(true);
    try {
      const body = {
        code: form.code,
        description: form.description || undefined,
        discountType: form.discountType,
        discountValue: Number(form.discountValue),
        minOrder: Number(form.minOrder || 0),
        maxDiscount: form.maxDiscount ? Number(form.maxDiscount) : undefined,
        maxUsage: form.maxUsage ? Number(form.maxUsage) : undefined,
        expiresAt: form.expiresAt || "",
        isActive: form.isActive,
      };
      const res = await fetch(edit ? `/api/admin/coupons/${edit.id}` : "/api/admin/coupons", {
        method: edit ? "PATCH" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      const data = await res.json();
      if (!res.ok) { toast.error(data.error || "Could not save coupon"); return; }
      toast.success(edit ? "Coupon updated" : "Coupon created");
      setOpen(false);
      load();
    } catch { toast.error("Something went wrong"); }
    finally { setSaving(false); }
  };

  const confirmDelete = async () => {
    if (!deleteId) return;
    setDeleting(true);
    try {
      const res = await fetch(`/api/admin/coupons/${deleteId}`, { method: "DELETE" });
      if (res.ok) { toast.success("Coupon deleted"); setDeleteId(null); load(); }
      else { const d = await res.json(); toast.error(d.error || "Could not delete"); }
    } finally { setDeleting(false); }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl font-bold tracking-tight">Coupons</h1>
          <p className="mt-1 text-sm text-muted-foreground">Create discount codes for your customers</p>
        </div>
        <Button onClick={openAdd}><Plus className="h-4 w-4" />Add Coupon</Button>
      </div>

      {loading ? (
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {[0, 1, 2].map((i) => <div key={i} className="h-32 animate-pulse rounded-2xl border bg-muted/40" />)}
        </div>
      ) : coupons.length === 0 ? (
        <EmptyState icon={BadgePercent} title="No coupons" description="Create your first discount code." actionLabel="Add Coupon" onAction={openAdd} />
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {coupons.map((c) => {
            const expired = c.expiresAt && new Date(c.expiresAt).getTime() < Date.now();
            return (
              <div key={c.id} className="flex flex-col rounded-2xl border bg-card p-5 shadow-sm">
                <div className="flex items-center justify-between">
                  <span className="rounded-lg bg-primary/10 px-3 py-1 font-mono text-sm font-bold tracking-wider text-primary">{c.code}</span>
                  {expired ? <Badge variant="muted">Expired</Badge> : <Badge variant={c.isActive ? "success" : "muted"}>{c.isActive ? "Active" : "Inactive"}</Badge>}
                </div>
                <p className="mt-3 text-lg font-extrabold">
                  {c.discountType === "PERCENT" ? `${c.discountValue}% off` : `${formatINR(c.discountValue)} off`}
                </p>
                <p className="text-xs text-muted-foreground">
                  Min order {formatINR(c.minOrder)}
                  {c.maxDiscount ? ` · Cap ${formatINR(c.maxDiscount)}` : ""}
                </p>
                {c.description && <p className="mt-2 text-sm text-muted-foreground">{c.description}</p>}
                <p className="mt-2 text-xs text-muted-foreground">
                  {c.maxUsage ? `${c._count?.usages ?? 0}/${c.maxUsage} used` : `${c._count?.usages ?? 0} used total`}
                  {c.expiresAt ? ` · Expires ${formatDate(new Date(c.expiresAt))}` : ""}
                </p>
                <div className="mt-4 flex items-center gap-2 border-t pt-3">
                  <Button variant="outline" size="sm" onClick={() => openEdit(c)}><Pencil className="h-4 w-4" />Edit</Button>
                  <Button variant="ghost" size="sm" className="text-destructive hover:text-destructive" onClick={() => setDeleteId(c.id)}><Trash2 className="h-4 w-4" />Delete</Button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>{edit ? "Edit Coupon" : "Add Coupon"}</DialogTitle>
            <DialogDescription>Define the discount rule for this code.</DialogDescription>
          </DialogHeader>
          <form onSubmit={save} className="space-y-4">
            <div className="grid gap-3 sm:grid-cols-2">
              <Field label="Code (uppercase)">
                <Input value={form.code} onChange={(e) => setForm({ ...form, code: e.target.value.toUpperCase() })} placeholder="FRESH20" disabled={!!edit} />
              </Field>
              <Field label="Discount type">
                <select value={form.discountType} onChange={(e) => setForm({ ...form, discountType: e.target.value })} className="flex h-10 w-full rounded-lg border border-input bg-background px-3 py-2 text-sm">
                  <option value="PERCENT">Percentage (%)</option>
                  <option value="FIXED">Fixed (₹)</option>
                </select>
              </Field>
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              <Field label={`Discount value (${form.discountType === "PERCENT" ? "%" : "₹"})`}>
                <Input type="number" value={form.discountValue} onChange={(e) => setForm({ ...form, discountValue: e.target.value })} placeholder="20" />
              </Field>
              <Field label="Min order (₹)">
                <Input type="number" value={form.minOrder} onChange={(e) => setForm({ ...form, minOrder: e.target.value })} />
              </Field>
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              <Field label="Max discount cap (₹, optional)">
                <Input type="number" value={form.maxDiscount} onChange={(e) => setForm({ ...form, maxDiscount: e.target.value })} />
              </Field>
              <Field label="Max usage (optional)">
                <Input type="number" value={form.maxUsage} onChange={(e) => setForm({ ...form, maxUsage: e.target.value })} />
              </Field>
            </div>
            <Field label="Expiry date">
              <Input type="date" value={form.expiresAt} onChange={(e) => setForm({ ...form, expiresAt: e.target.value })} />
            </Field>
            <Field label="Description">
              <Input value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} placeholder="Flat 20% off on fruits" />
            </Field>
            <div className="flex items-center justify-between rounded-lg border px-3 py-2.5">
              <span className="text-sm font-medium">Active</span>
              <Switch checked={form.isActive} onCheckedChange={(v) => setForm({ ...form, isActive: v })} />
            </div>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setOpen(false)}>Cancel</Button>
              <Button type="submit" disabled={saving}>{saving && <Loader2 className="h-4 w-4 animate-spin" />}Save</Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      <Dialog open={!!deleteId} onOpenChange={(o) => !o && setDeleteId(null)}>
        <DialogContent>
          <DialogHeader><DialogTitle>Delete coupon?</DialogTitle><DialogDescription>This action cannot be undone.</DialogDescription></DialogHeader>
          <DialogFooter>
            <Button variant="outline" onClick={() => setDeleteId(null)}>Cancel</Button>
            <Button variant="destructive" onClick={confirmDelete} disabled={deleting}>{deleting && <Loader2 className="h-4 w-4 animate-spin" />}Delete</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return <div className="space-y-1.5"><Label>{label}</Label>{children}</div>;
}
