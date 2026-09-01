import { ShopClient } from "@/components/shop/shop-client";

export const metadata = {
  title: "Search",
  description: "Search for the freshest groceries on 67Croissants.",
};

export default async function SearchPage({
  searchParams,
}: {
  searchParams: { [key: string]: string | string[] | undefined };
}) {
  const q =
    typeof searchParams.q === "string"
      ? searchParams.q
      : Array.isArray(searchParams.q)
      ? searchParams.q[0]
      : "";

  const query = new URLSearchParams();
  if (q) query.set("q", q);
  if (typeof searchParams.sort === "string") query.set("sort", searchParams.sort);

  return <ShopClient query={query.toString()} />;
}
