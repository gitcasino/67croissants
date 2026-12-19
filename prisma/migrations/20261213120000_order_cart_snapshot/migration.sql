-- Durable cart-reconciliation marker and link from order items to the
-- originating cart line.
ALTER TABLE "Order" ADD COLUMN "cartReconciled" BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE "OrderItem" ADD COLUMN "cartItemId" TEXT;
