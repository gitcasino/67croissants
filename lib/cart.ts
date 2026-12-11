export const MAX_CART_QUANTITY = 99;

export type CartQuantityLine = {
  productId: string;
  quantity: number;
};

export function clampCartQuantity(
  quantity: number,
  max = MAX_CART_QUANTITY
): number {
  if (!Number.isFinite(quantity)) return 0;
  return Math.max(0, Math.min(Math.trunc(quantity), max));
}

export function mergeCartQuantities(
  ...groups: CartQuantityLine[][]
): CartQuantityLine[] {
  const quantities = new Map<string, number>();

  for (const group of groups) {
    for (const line of group) {
      if (!line.productId) continue;
      const quantity = clampCartQuantity(Number(line.quantity));
      if (quantity <= 0) continue;
      quantities.set(
        line.productId,
        Math.min(
          MAX_CART_QUANTITY,
          (quantities.get(line.productId) ?? 0) + quantity
        )
      );
    }
  }

  return Array.from(quantities, ([productId, quantity]) => ({
    productId,
    quantity,
  }));
}
