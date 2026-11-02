import { redirect } from "next/navigation";
import Link from "next/link";
import { Boxes, AlertTriangle, Pencil } from "lucide-react";
import { prisma } from "@/lib/db";
import { requireAdmin } from "@/lib/auth";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { ProductImage } from "@/components/products/product-image";

export const metadata = { title: "Inventory | Admin" };

export default async function AdminInventoryPage() {
  await requireAdmin();

  const inventory = await prisma.inventory.findMany({
    include: { product: { include: { category: true } } },
    orderBy: [{ stock: "asc" }],
  });

  const lowStock = inventory.filter((i) => i.stock <= i.reorderPoint);
  const outOfStock = inventory.filter((i) => i.stock === 0);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-2xl font-bold tracking-tight">Inventory</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          {inventory.length} stock entries · {lowStock.length} low · {outOfStock.length} out of stock
        </p>
      </div>

      {lowStock.length > 0 && (
        <div className="rounded-2xl border border-warning/40 bg-warning/5 p-5">
          <h2 className="flex items-center gap-2 font-semibold text-warning">
            <AlertTriangle className="h-5 w-5" />
            Needs attention
          </h2>
          <p className="mt-1 text-sm text-muted-foreground">
            {lowStock.length} product(s) are at or below their reorder point.
          </p>
        </div>
      )}

      <div className="overflow-hidden rounded-2xl border bg-card shadow-sm">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b text-left text-xs text-muted-foreground">
                <th className="px-5 py-3 font-medium">Product</th>
                <th className="px-5 py-3 font-medium">Category</th>
                <th className="px-5 py-3 font-medium">SKU</th>
                <th className="px-5 py-3 font-medium">Stock</th>
                <th className="px-5 py-3 font-medium">Reorder point</th>
                <th className="px-5 py-3 font-medium">Status</th>
                <th className="px-5 py-3 font-medium text-right">Actions</th>
              </tr>
            </thead>
            <tbody>
              {inventory.map((inv) => {
                const status = inv.stock === 0 ? "out" : inv.stock <= inv.reorderPoint ? "low" : "ok";
                return (
                  <tr key={inv.id} className="border-b last:border-0 hover:bg-muted/40">
                    <td className="px-5 py-3">
                      <div className="flex items-center gap-3">
                        <div className="relative h-10 w-10 shrink-0 overflow-hidden rounded-lg bg-muted">
                          <ProductImage src={inv.product.image} alt={inv.product.name} fill sizes="40px" className="object-cover" />
                        </div>
                        <span className="font-medium">{inv.product.name}</span>
                      </div>
                    </td>
                    <td className="px-5 py-3 text-muted-foreground">{inv.product.category?.name ?? "—"}</td>
                    <td className="px-5 py-3">{inv.sku}</td>
                    <td className="px-5 py-3 font-semibold">{inv.stock}</td>
                    <td className="px-5 py-3 text-muted-foreground">{inv.reorderPoint}</td>
                    <td className="px-5 py-3">
                      {status === "out" && <Badge variant="destructive">Out of stock</Badge>}
                      {status === "low" && <Badge variant="warning">Low stock</Badge>}
                      {status === "ok" && <Badge variant="success">In stock</Badge>}
                    </td>
                    <td className="px-5 py-3">
                      <Button asChild variant="ghost" size="iconSm">
                        <Link href={`/admin/products?edit=${inv.productId}`}><Pencil className="h-4 w-4" /></Link>
                      </Button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
