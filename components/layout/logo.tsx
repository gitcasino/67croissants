import Link from "next/link";
import { cn } from "@/lib/utils";
import { Sprout } from "lucide-react";

export function Logo({
  className,
  showTagline = true,
}: {
  className?: string;
  showTagline?: boolean;
}) {
  return (
    <Link href="/" className={cn("flex items-center gap-2", className)}>
      <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-primary text-primary-foreground shadow-sm">
        <Sprout className="h-5 w-5" />
      </span>
      <span className="flex flex-col leading-none">
        <span className="font-display text-xl font-extrabold tracking-tight text-foreground">
          67<span className="text-primary">Croissants</span>
        </span>
        {showTagline && (
          <span className="hidden text-[10px] font-medium uppercase tracking-widest text-muted-foreground sm:block">
            Fresh groceries. Delivered simply.
          </span>
        )}
      </span>
    </Link>
  );
}
