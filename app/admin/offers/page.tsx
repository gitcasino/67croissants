"use client";

import { useEffect, useState, FormEvent } from "react";
import { Plus, Loader2, Pencil, Trash2, Gift } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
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

type Offer = {
  id: string;
  title: string;
  description?: string | null;
  discountType: "PERCENT" | "FIXED";
  discountValue: number;
  minOrder: number;
  startDate: string;
  endDate: string;
  isActive: boolean;
};

const today = () => new Date().toISOString().slice(0, 10);
const weekFromNow = () => new Date(Date.now() + 7 * 86400000).toISOString().slice(0, 10);

export default function AdminOffersPage() {
  const [offers, setOffers] = useState<Offer[]>([]);
  const [loading, setLoading] = useState(true);
  const [open, setOpen] = useState(false);
  const [edit, setEdit] = useState<Offer | null>(null);
  const [form, setForm] = useState({
    title: "", description: "", discountType: "PERCENT", discountValue: "",
    minOrder: "0", startDate: today(), endDate: weekFromNow(), isActive: true,
  });
  const [saving, setSaving] = useState(false);
  const [deleteId, setDeleteId] = useState<string | null>(null);
  const [deleting, setDeleting] = useState(false);

  const load = async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/admin/offers", { cache: "no-store" });
      if (res.ok) setOffers((await res.json()).offers);
    } finally { setLoading(false); }
  };
  useEffect(() => { load(); }, []);

  const openAdd = () => {
    setEdit(null);
    setForm({ title: "", description: "", discountType: "PERCENT", discountValue: "", minOrder: "0", startDate: today(), endDate: weekFromNow(), isActive: true });
    setOpen(true);
  };
  const openEdit = (o: Offer) => {
    setEdit(o);
    setForm({
      title: o.title,
      description: o.description ?? "",
      discountType: o.discountType,
      discountValue: String(o.discountValue),
      minOrder: String(o.minOrder),
      startDate: new Date(o.startDate).toISOString().slice(0, 10),
      endDate: new Date(o.endDate).toISOString().slice(0, 10),
      isActive: o.isActive,
    });
    setOpen(true);
  };

  const save = async (e: FormEvent) => {
    e.preventDefault();
    if (!form.title || !form.discountValue) { toast.error("Title and discount value are required"); return; }
    setSaving(true);
    try {
      const body = {
        title: form.title,
        description: form.description || undefined,
        discountType: form.discountType,
        discountValue: Number(form.discountValue),
        minOrder: Number(form.minOrder || 0),
        startDate: form.startDate,
        endDate: form.endDate,
        isActive: form.isActive,
      };
      const res = await fetch(edit ? `/api/admin/offers/${edit.id}` : "/api/admin/offers", {
        method: edit ? "PATCH" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      const data = await res.json();
      if (!res.ok) { toast.error(data.error || "Could not save offer"); return; }
      toast.success(edit ? "Offer updated" : "Offer created");
      setOpen(false);
      load();
    } catch { toast.error("Something went wrong"); }
    finally { setSaving(false); }
  };

  const confirmDelete = async () => {
    if (!deleteId) return;
    setDeleting(true);
    try {
      const res = await fetch(`/api/admin/offers/${deleteId}`, { method: "DELETE" });
      if (res.ok) { toast.success("Offer deleted"); setDeleteId(null); load(); }
      else { const d = await res.json(); toast.error(d.error || "Could not delete"); }
    } finally { setDeleting(false); }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl font-bold tracking-tight">Offers & Promotions</h1>
          <p className="mt-1 text-sm text-muted-foreground">Showcase seasonal deals on the storefront</p>
        </div>
        <Button onClick={openAdd}><Plus className="h-4 w-4" />Add Offer</Button>
      </div>

      {loading ? (
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {[0, 1, 2].map((i) => <div key={i} className="h-36 animate-pulse rounded-2xl border bg-muted/40" />)}
        </div>
      ) : offers.length === 0 ? (
        <EmptyState icon={Gift} title="No offers" description="Create a promotion to showcase on the storefront." actionLabel="Add Offer" onAction={openAdd} />
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {offers.map((o) => {
            const live = new Date(o.endDate).getTime() >= Date.now() && o.isActive;
            return (
              <div key={o.id} className="flex flex-col rounded-2xl border bg-card p-5 shadow-sm">
                <div className="flex items-start justify-between">
                  <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-primary/10 text-primary"><Gift className="h-5 w-5" /></span>
                  <Badge variant={live ? "success" : "muted"}>{live ? "Live" : "Ended"}</Badge>
                </div>
                <h3 className="mt-3 font-semibold">{o.title}</h3>
                <p className="mt-1 text-lg font-extrabold text-primary">
                  {o.discountType === "PERCENT" ? `${o.discountValue}% OFF` : `${formatINR(o.discountValue)} OFF`}
                </p>
                <p className="text-xs text-muted-foreground">Min order {formatINR(o.minOrder)}</p>
                {o.description && <p className="mt-2 text-sm text-muted-foreground">{o.description}</p>}
                <p className="mt-auto pt-3 text-xs text-muted-foreground">
                  {formatDate(new Date(o.startDate))} → {formatDate(new Date(o.endDate))}
                </p>
                <div className="mt-3 flex items-center gap-2 border-t pt-3">
                  <Button variant="outline" size="sm" onClick={() => openEdit(o)}><Pencil className="h-4 w-4" />Edit</Button>
                  <Button variant="ghost" size="sm" className="text-destructive hover:text-destructive" onClick={() => setDeleteId(o.id)}><Trash2 className="h-4 w-4" />Delete</Button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>{edit ? "Edit Offer" : "Add Offer"}</DialogTitle>
            <DialogDescription>Define the promotional banner details.</DialogDescription>
          </DialogHeader>
          <form onSubmit={save} className="space-y-4">
            <Field label="Title">
              <Input value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} placeholder="Fruit Fest" />
            </Field>
            <div className="grid gap-3 sm:grid-cols-2">
              <Field label="Discount type">
                <select value={form.discountType} onChange={(e) => setForm({ ...form, discountType: e.target.value })} className="flex h-10 w-full rounded-lg border border-input bg-background px-3 py-2 text-sm">
                  <option value="PERCENT">Percentage (%)</option>
                  <option value="FIXED">Fixed (₹)</option>
                </select>
              </Field>
              <Field label={`Discount value (${form.discountType === "PERCENT" ? "%" : "₹"})`}>
                <Input type="number" value={form.discountValue} onChange={(e) => setForm({ ...form, discountValue: e.target.value })} placeholder="30" />
              </Field>
            </div>
            <Field label="Min order (₹)">
              <Input type="number" value={form.minOrder} onChange={(e) => setForm({ ...form, minOrder: e.target.value })} />
            </Field>
            <div className="grid gap-3 sm:grid-cols-2">
              <Field label="Start date">
                <Input type="date" value={form.startDate} onChange={(e) => setForm({ ...form, startDate: e.target.value })} />
              </Field>
              <Field label="End date">
                <Input type="date" value={form.endDate} onChange={(e) => setForm({ ...form, endDate: e.target.value })} />
              </Field>
            </div>
            <Field label="Description">
              <Textarea value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} rows={2} />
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
          <DialogHeader><DialogTitle>Delete offer?</DialogTitle><DialogDescription>This action cannot be undone.</DialogDescription></DialogHeader>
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
