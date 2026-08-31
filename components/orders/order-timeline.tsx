"use client";

import { motion } from "framer-motion";
import { Check, PackageCheck, Truck, Home, Package, XCircle } from "lucide-react";
import { cn } from "@/lib/utils";
import type { OrderStatus } from "@prisma/client";
import { ORDER_STATUS_FLOW, STATUS_LABELS, STATUS_DESCRIPTIONS } from "@/lib/order-status";

const statusIcons: Record<OrderStatus, typeof Package> = {
  PLACED: Package,
  CONFIRMED: PackageCheck,
  PACKED: PackageCheck,
  OUT_FOR_DELIVERY: Truck,
  DELIVERED: Home,
  CANCELLED: XCircle,
};

export function OrderTimeline({ status }: { status: OrderStatus }) {
  if (status === "CANCELLED") {
    return (
      <div className="flex items-start gap-3 rounded-xl bg-destructive/10 p-4 text-destructive">
        <XCircle className="mt-0.5 h-5 w-5 shrink-0" />
        <div>
          <p className="font-semibold">This order was cancelled</p>
          <p className="text-sm">Any applicable payment will be refunded.</p>
        </div>
      </div>
    );
  }

  const currentIndex = ORDER_STATUS_FLOW.indexOf(status);
  const current = ORDER_STATUS_FLOW[currentIndex];

  return (
    <ol className="relative">
      {ORDER_STATUS_FLOW.map((step, i) => {
        const Icon = statusIcons[step];
        const isDone = i < currentIndex;
        const isActive = i === currentIndex;
        const isLast = i === ORDER_STATUS_FLOW.length - 1;

        return (
          <li key={step} className="relative flex gap-4 pb-8 last:pb-0">
            {!isLast && (
              <span
                className={cn(
                  "absolute left-[19px] top-10 h-[calc(100%-24px)] w-0.5",
                  isDone ? "bg-primary" : "bg-border"
                )}
              />
            )}
            <div className="relative z-10 flex h-10 w-10 shrink-0 items-center justify-center rounded-full border-2 bg-background"
              style={{
                borderColor: isDone ? "hsl(var(--primary))" : isActive ? "hsl(var(--primary))" : "hsl(var(--border))",
              }}
            >
              {isActive ? (
                <motion.div
                  initial={{ scale: 0, opacity: 0 }}
                  animate={{ scale: 1, opacity: 1 }}
                  transition={{ type: "spring", stiffness: 300, damping: 20 }}
                  className="flex h-full w-full items-center justify-center rounded-full bg-primary text-primary-foreground"
                >
                  <Icon className="h-4 w-4" />
                </motion.div>
              ) : (
                <span
                  className={cn(
                    "flex h-full w-full items-center justify-center rounded-full",
                    isDone ? "bg-primary text-primary-foreground" : "text-muted-foreground"
                  )}
                >
                  {isDone ? <Check className="h-4 w-4" /> : <Icon className="h-4 w-4" />}
                </span>
              )}
            </div>
            <div className="flex-1 pt-1.5">
              <p className={cn("font-semibold", isActive ? "text-primary" : isDone ? "text-foreground" : "text-muted-foreground")}>
                {STATUS_LABELS[step]}
              </p>
              <p className="text-sm text-muted-foreground">{STATUS_DESCRIPTIONS[step]}</p>
              {isActive && (
                <motion.span
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  className="mt-1 inline-flex items-center gap-1.5 text-xs font-semibold text-primary"
                >
                  <span className="relative flex h-2 w-2">
                    <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-primary opacity-75" />
                    <span className="relative inline-flex h-2 w-2 rounded-full bg-primary" />
                  </span>
                  Current status
                </motion.span>
              )}
            </div>
          </li>
        );
      })}
    </ol>
  );
}
