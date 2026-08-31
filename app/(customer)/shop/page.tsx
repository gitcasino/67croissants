import { getProducts, getCategories } from "@/lib/services/products";
import { ShopClient } from "@/components/shop/shop-client";
import { Suspense } from "react";

export const metadata = {
  title: "Shop All",
  description:
    "Browse our full range of fresh groceries, fruits, vegetables, dairy, bakery and household essentials.",
};

export default async function ShopPage({
  searchParams,
}: {
  searchParams: { [key: string]: string | string[] | undefined };
}) {
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(searchParams)) {
    if (Array.isArray(value)) value.forEach((v) => params.append(key, v));
    else if (value) params.set(key, value);
  }

  const q = params.toString();

  return (
    <Suspense>
      <ShopClient query={q} />
    </Suspense>
  );
}
