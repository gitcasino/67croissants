"use client";

import { Printer } from "lucide-react";
import { Button } from "@/components/ui/button";

/**
 * Window print for the order-detail page. Must be a client component:
 * a Server Component cannot pass an event handler through to Button/Slot
 * (that crashes production renders of `app/(customer)/orders/[id]`).
 */
export function PrintButton() {
  return (
    <Button
      variant="outline"
      size="sm"
      aria-label="Print order"
      className="print:hidden"
      onClick={() => window.print()}
    >
      <Printer className="h-4 w-4" />
    </Button>
  );
}
