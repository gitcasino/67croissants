import Link from "next/link";
import { SearchX } from "lucide-react";
import { Button } from "@/components/ui/button";

export default function NotFound() {
  return (
    <div className="container flex min-h-[60vh] flex-col items-center justify-center py-20 text-center">
      <span className="flex h-20 w-20 items-center justify-center rounded-full bg-muted">
        <SearchX className="h-10 w-10 text-muted-foreground" />
      </span>
      <h1 className="mt-6 font-display text-5xl font-bold">404</h1>
      <p className="mt-2 max-w-md text-muted-foreground">
        We couldn&apos;t find the page you&apos;re looking for. It may have been moved or no
        longer exists.
      </p>
      <div className="mt-6 flex gap-3">
        <Button asChild>
          <Link href="/">Back to home</Link>
        </Button>
        <Button asChild variant="outline">
          <Link href="/shop">Browse products</Link>
        </Button>
      </div>
    </div>
  );
}
