import { getProducts, getCategoryBySlug } from "@/lib/services/products";
import { ShopClient } from "@/components/shop/shop-client";
import { notFound } from "next/navigation";

export async function generateMetadata({
  params,
}: {
  params: { slug: string };
}) {
  const category = await getCategoryBySlug(params.slug);
  if (!category) return { title: "Category" };
  return {
    title: `${category.name}`,
    description: category.description || `Shop ${category.name} at 67Croissants.`,
  };
}

export default async function CategoryPage({
  params,
}: {
  params: { slug: string };
}) {
  const category = await getCategoryBySlug(params.slug);
  if (!category) notFound();

  const products = await getProducts({
    categorySlug: params.slug,
    activeOnly: true,
  });

  return <ShopClient query={`category=${params.slug}`} />;
}
