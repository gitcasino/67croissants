import Link from "next/link";
import { Tag, ArrowRight } from "lucide-react";

export function OfferCard({
  offer,
}: {
  offer: {
    id: string;
    title: string;
    description?: string | null;
    banner?: string | null;
    discountValue: number;
    discountType: string;
    categories: { category: { slug: string } }[];
    products: { productId: string }[];
  };
}) {
  const href =
    offer.categories[0]?.category
      ? `/category/${offer.categories[0].category.slug}`
      : "/shop";

  return (
    <Link
      href={href}
      className="group relative flex flex-col overflow-hidden rounded-2xl border bg-card shadow-sm transition-all hover:-translate-y-0.5 hover:shadow-md"
    >
      {offer.banner ? (
        <div className="relative h-32 w-full overflow-hidden">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={offer.banner}
            alt={offer.title}
            className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-black/50 to-transparent" />
          <div className="absolute bottom-3 left-3 right-3">
            <span className="inline-flex items-center gap-1 rounded-full bg-rose-500 px-2.5 py-0.5 text-xs font-bold text-white">
              <Tag className="h-3 w-3" />
              {offer.discountType === "PERCENT" ? `${offer.discountValue}% OFF` : `₹${offer.discountValue} OFF`}
            </span>
          </div>
        </div>
      ) : (
        <div className="flex h-32 items-center justify-center bg-primary/10">
          <Tag className="h-10 w-10 text-primary" />
        </div>
      )}
      <div className="flex flex-1 flex-col p-4">
        <h3 className="line-clamp-2 font-semibold">{offer.title}</h3>
        {offer.description && (
          <p className="mt-1 line-clamp-2 text-sm text-muted-foreground">
            {offer.description}
          </p>
        )}
        <span className="mt-3 flex items-center gap-1 text-sm font-semibold text-primary">
          Shop offer
          <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-1" />
        </span>
      </div>
    </Link>
  );
}
