import { ShopClient } from "@/components/shop/shop-client";

export const metadata = {
  title: "Search",
  description: "Search for the freshest groceries on 67Croissants.",
};

export default async function SearchPage({
  searchParams,
}: {
  searchParams: Promise<{ [key: string]: string | string[] | undefined }>;
}) {
  const resolvedSearchParams = await searchParams;
  const q =
    typeof resolvedSearchParams.q === "string"
      ? resolvedSearchParams.q
      : Array.isArray(resolvedSearchParams.q)
      ? resolvedSearchParams.q[0]
      : "";

  const query = new URLSearchParams();
  if (q) query.set("q", q);
  if (typeof resolvedSearchParams.sort === "string") {
    query.set("sort", resolvedSearchParams.sort);
  }

  return <ShopClient query={query.toString()} />;
}
