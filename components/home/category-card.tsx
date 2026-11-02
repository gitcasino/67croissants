import Link from "next/link";
import { ProductImage } from "@/components/products/product-image";

export function CategoryCard({
  category,
}: {
  category: {
    id: string;
    slug: string;
    name: string;
    image?: string | null;
    _count?: { products: number };
    products?: { image?: string | null }[];
  };
}) {
  const image = category.image || category.products?.[0]?.image || null;
  const count = category._count?.products;

  return (
    <Link
      href={`/category/${category.slug}`}
      className="group flex flex-col items-center rounded-2xl border bg-card p-3 text-center shadow-sm transition-all hover:-translate-y-0.5 hover:shadow-md"
    >
      <div className="flex h-20 w-20 items-center justify-center overflow-hidden rounded-full bg-muted sm:h-24 sm:w-24">
        <ProductImage
          src={image}
          alt={category.name}
          width={96}
          height={96}
          sizes="96px"
          className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-110"
        />
      </div>
      <h3 className="mt-3 text-sm font-semibold">{category.name}</h3>
      {count !== undefined && (
        <p className="mt-0.5 text-xs text-muted-foreground">
          {count} {count === 1 ? "item" : "items"}
        </p>
      )}
    </Link>
  );
}
