import { notFound } from "next/navigation";
import Link from "next/link";
import { ChevronRight, Truck, ShieldCheck, RefreshCcw, Star, Minus } from "lucide-react";
import { getProductBySlug, getRelatedProducts } from "@/lib/services/products";
import { ProductImage } from "@/components/products/product-image";
import { StarRating } from "@/components/products/star-rating";
import { ProductActions } from "@/components/products/product-actions";
import { SectionHeading } from "@/components/home/section-heading";
import { ProductCard } from "@/components/products/product-card";
import { Badge } from "@/components/ui/badge";
import { formatINR } from "@/lib/utils";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const product = await getProductBySlug(slug);
  if (!product) return { title: "Product" };
  return {
    title: product.name,
    description: product.description.slice(0, 160),
  };
}

export default async function ProductPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const product = await getProductBySlug(slug);
  if (!product || !product.isActive) notFound();

  const [related] = await Promise.all([
    getRelatedProducts(product.id, product.categoryId, 4),
  ]);

  const inStock = (product.inventory?.stock ?? 0) > 0;
  const stock = product.inventory?.stock ?? 0;

  return (
    <div className="container py-6 lg:py-10">
      <nav className="mb-6 flex items-center gap-1.5 text-sm text-muted-foreground" aria-label="Breadcrumb">
        <Link href="/" className="hover:text-primary">Home</Link>
        <ChevronRight className="h-3.5 w-3.5" />
        <Link href={`/category/${product.category.slug}`} className="hover:text-primary">
          {product.category.name}
        </Link>
        <ChevronRight className="h-3.5 w-3.5" />
        <span className="truncate text-foreground">{product.name}</span>
      </nav>

      <div className="grid gap-8 lg:grid-cols-2 lg:gap-12">
        {/* Image */}
        <div className="relative overflow-hidden rounded-2xl border bg-muted">
          <div className="relative aspect-square">
            <ProductImage
              src={product.image}
              alt={product.name}
              fill
              priority
              className="object-cover"
              sizes="(max-width: 1024px) 100vw, 50vw"
            />
          </div>
          {product.discountPct > 0 && (
            <Badge variant="discount" className="absolute left-4 top-4 text-sm">
              {product.discountPct}% OFF
            </Badge>
          )}
          {!inStock && (
            <div className="absolute inset-x-0 bottom-0 bg-background/90 p-3 text-center text-sm font-semibold text-destructive backdrop-blur">
              Currently out of stock
            </div>
          )}
        </div>

        {/* Info */}
        <div className="flex flex-col">
          <p className="text-sm font-medium text-muted-foreground">{product.brand}</p>
          <h1 className="mt-1 font-display text-2xl font-bold tracking-tight sm:text-3xl">
            {product.name}
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">{product.unit}</p>

          <div className="mt-3 flex items-center gap-2">
            <StarRating rating={product.rating} count={product.ratingCount} />
          </div>

          <div className="mt-5 flex items-baseline gap-3">
            <span className="font-display text-3xl font-extrabold text-foreground">
              {formatINR(product.price)}
            </span>
            {product.mrp > product.price && (
              <>
                <span className="text-lg text-muted-foreground line-through">
                  {formatINR(product.mrp)}
                </span>
                <span className="text-base font-semibold text-rose-600">
                  You save {formatINR(product.mrp - product.price)}
                </span>
              </>
            )}
          </div>

          <p className="mt-5 text-sm leading-relaxed text-muted-foreground">
            {product.description}
          </p>

          <div className="mt-6">
            {inStock ? (
              <ProductActions product={product} />
            ) : (
              <div className="rounded-xl bg-muted p-4 text-sm font-medium text-muted-foreground">
                This product is currently out of stock. Check back soon.
              </div>
            )}
          </div>

          <div className="mt-6 grid grid-cols-1 gap-3 rounded-xl border p-4 text-sm sm:grid-cols-3">
            <Feature icon={Truck} title="Delivery" desc={stock > 0 ? "Same-day, if ordered before 6 PM" : "Check availability"} />
            <Feature icon={ShieldCheck} title="Guaranteed" desc="Freshness assured" />
            <Feature icon={RefreshCcw} title="Returns" desc="Easy 7-day returns" />
          </div>

          {stock > 0 && (
            <div className="mt-4">
              {stock < 15 ? (
                <p className="text-sm font-semibold text-amber-600">
                  Hurry! Only {stock} left in stock
                </p>
              ) : (
                <p className="text-sm text-muted-foreground">In stock — ready to ship</p>
              )}
            </div>
          )}

          {product.nutritionalInfo && (
            <div className="mt-6">
              <h2 className="text-base font-semibold">Nutritional Information</h2>
              <p className="mt-1 text-sm text-muted-foreground">{product.nutritionalInfo}</p>
            </div>
          )}
        </div>
      </div>

      {/* Description / details */}
      <div className="mt-12 grid gap-8 lg:grid-cols-3">
        <div className="lg:col-span-2">
          <h2 className="font-display text-xl font-bold">Product Details</h2>
          <div className="mt-4 space-y-4 rounded-xl border p-6 text-sm leading-relaxed text-muted-foreground">
            <p>{product.description}</p>
            <div className="grid grid-cols-1 gap-x-8 gap-y-3 sm:grid-cols-2">
              <DetailRow label="Brand" value={product.brand} />
              <DetailRow label="Unit" value={product.unit} />
              <DetailRow label="Category" value={product.category.name} />
              <DetailRow label="Price" value={formatINR(product.price)} />
              {product.mrp > product.price && (
                <DetailRow label="MRP" value={formatINR(product.mrp)} />
              )}
              {product.rating > 0 && (
                <DetailRow label="Rating" value={`${product.rating} / 5`} />
              )}
              <DetailRow label="Stock" value={inStock ? "Available" : "Out of stock"} />
            </div>
          </div>
        </div>
      </div>

      {related.length > 0 && (
        <div className="mt-14">
          <SectionHeading
            title="You may also like"
            actionHref={`/category/${product.category.slug}`}
            actionLabel="View more"
          />
          <div className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4">
            {related.map((p, i) => (
              <ProductCard key={p.id} product={p} index={i} />
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

function Feature({ icon: Icon, title, desc }: { icon: any; title: string; desc: string }) {
  return (
    <div className="flex items-start gap-2.5">
      <Icon className="mt-0.5 h-5 w-5 shrink-0 text-primary" />
      <div>
        <p className="font-semibold text-foreground">{title}</p>
        <p className="text-xs text-muted-foreground">{desc}</p>
      </div>
    </div>
  );
}

function DetailRow({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex justify-between gap-4">
      <span className="text-muted-foreground">{label}</span>
      <span className="font-medium text-foreground">{value}</span>
    </div>
  );
}
