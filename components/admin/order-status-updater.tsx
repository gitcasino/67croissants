"use client";

import { useState } from "react";
import { Loader2, Truck } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from "@/components/ui/dialog";
import { ORDER_STATUS_FLOW, STATUS_LABELS } from "@/lib/order-status";
import type { OrderStatus } from "@prisma/client";

export function OrderStatusUpdater({
  orderId,
  currentStatus,
  onUpdated,
}: {
  orderId: string;
  currentStatus: OrderStatus;
  onUpdated: () => void;
}) {
  const [open, setOpen] = useState(false);
  const [status, setStatus] = useState<OrderStatus>(currentStatus);
  const [deliveryAgent, setDeliveryAgent] = useState("");
  const [saving, setSaving] = useState(false);

  const openDialog = () => {
    setStatus(currentStatus);
    setDeliveryAgent("");
    setOpen(true);
  };

  const save = async () => {
    setSaving(true);
    try {
      const body: any = { status };
      if (status === "OUT_FOR_DELIVERY" && deliveryAgent) body.deliveryAgent = deliveryAgent;
      const res = await fetch(`/api/admin/orders/${orderId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      const data = await res.json();
      if (!res.ok) { toast.error(data.error || "Could not update status"); return; }
      toast.success("Order status updated");
      setOpen(false);
      onUpdated();
    } catch {
      toast.error("Something went wrong");
    } finally {
      setSaving(false);
    }
  };

  return (
    <>
      <Button variant="outline" size="sm" onClick={openDialog}>Update Status</Button>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Update Order Status</DialogTitle>
            <DialogDescription>Advance this order through the fulfilment flow.</DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            <div className="space-y-1.5">
              <Label>Status</Label>
              <select value={status} onChange={(e) => setStatus(e.target.value as OrderStatus)} className="flex h-10 w-full rounded-lg border border-input bg-background px-3 py-2 text-sm">
                {ORDER_STATUS_FLOW.map((s) => (
                  <option key={s} value={s}>{STATUS_LABELS[s]}</option>
                ))}
                <option value="CANCELLED">Cancelled</option>
              </select>
            </div>
            {status === "OUT_FOR_DELIVERY" && (
              <div className="space-y-1.5">
                <Label className="flex items-center gap-1.5"><Truck className="h-4 w-4" />Delivery agent (optional)</Label>
                <Input value={deliveryAgent} onChange={(e) => setDeliveryAgent(e.target.value)} placeholder="Agent name" />
              </div>
            )}
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setOpen(false)}>Cancel</Button>
            <Button onClick={save} disabled={saving}>{saving && <Loader2 className="h-4 w-4 animate-spin" />}Save</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
