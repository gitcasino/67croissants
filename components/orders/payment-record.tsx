import { Badge } from "@/components/ui/badge";
import { paymentBadge } from "@/lib/order-status";
import { formatINR, formatDateTime } from "@/lib/utils";
import type { Payment } from "@prisma/client";

const FAILURE_REASONS: Record<string, string> = {
  upi_declined_demo: "UPI request declined (demo simulation)",
  card_declined_demo: "Card declined (demo simulation)",
};

/**
 * Renders a single Payment row: status, method, simulated provider
 * reference, amount and timestamp. Payments in this app are always
 * simulated — the badge makes that explicit.
 */
export function PaymentRecord({
  payment,
  orderTotal,
}: {
  payment: Payment;
  orderTotal: number;
}) {
  const meta = (payment.metadata ?? {}) as Record<string, unknown>;
  const isDemo = meta.demo === true || payment.provider.includes("demo");
  const failureKey =
    typeof meta.failureReason === "string" ? meta.failureReason : null;
  const failureLabel = failureKey ? FAILURE_REASONS[failureKey] ?? failureKey : null;
  const amountMatches = Math.abs(payment.amount - orderTotal) < 0.01;

  return (
    <div className="mt-3 space-y-2 text-sm">
      <Row
        label="Method"
        value={
          <span className="flex items-center justify-end gap-1.5">
            {payment.method}
            {isDemo && (
              <Badge variant="muted" className="text-[10px] uppercase">
                Demo
              </Badge>
            )}
          </span>
        }
      />
      <Row
        label="Status"
        value={<span>{paymentBadge(payment.status)}</span>}
      />
      <Row
        label="Reference"
        value={
          <span className="font-mono text-xs">
            {payment.transactionId ?? "—"}
          </span>
        }
      />
      <Row label="Amount" value={formatINR(payment.amount)} warn={!amountMatches} />
      <Row
        label="Processed"
        value={<span className="font-normal">{formatDateTime(payment.createdAt)}</span>}
      />
      {failureLabel && (
        <p className="rounded-lg bg-destructive/10 px-3 py-2 text-xs text-destructive">
          {failureLabel}
        </p>
      )}
      {isDemo && (
        <p className="text-xs text-muted-foreground">
          Simulated payment — no real funds were captured.
        </p>
      )}
    </div>
  );
}

export function NoPaymentRecord() {
  return (
    <p className="mt-3 text-sm text-muted-foreground">
      No payment record for this order.
    </p>
  );
}

function Row({
  label,
  value,
  warn = false,
}: {
  label: string;
  value: React.ReactNode;
  warn?: boolean;
}) {
  return (
    <div className="flex justify-between gap-3">
      <span className="text-muted-foreground">{label}</span>
      <span className={`font-semibold ${warn ? "text-destructive" : ""}`}>
        {value}
      </span>
    </div>
  );
}
