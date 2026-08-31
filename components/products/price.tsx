import { cn, formatINR } from "@/lib/utils";

export function Price({
  price,
  mrp,
  size = "sm",
  className,
  showDiscount = true,
}: {
  price: number;
  mrp?: number | null;
  size?: "sm" | "md" | "lg";
  className?: string;
  showDiscount?: boolean;
}) {
  const discount =
    mrp && mrp > price ? Math.round(((mrp - price) / mrp) * 100) : 0;

  const priceClass =
    size === "lg"
      ? "text-2xl"
      : size === "md"
      ? "text-lg"
      : "text-base";

  return (
    <div className={cn("flex items-baseline gap-1.5", className)}>
      <span className={cn("font-bold text-foreground", priceClass)}>
        {formatINR(price)}
      </span>
      {mrp && mrp > price && (
        <>
          <span className="text-sm text-muted-foreground line-through">
            {formatINR(mrp)}
          </span>
          {showDiscount && (
            <span className={cn("font-semibold text-rose-600", size === "sm" ? "text-xs" : "text-sm")}>
              {discount}% off
            </span>
          )}
        </>
      )}
    </div>
  );
}
