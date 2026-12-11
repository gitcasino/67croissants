import { getCategoryBySlug } from "@/lib/services/products";
import { ShopClient } from "@/components/shop/shop-client";
import { notFound } from "next/navigation";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const category = await getCategoryBySlug(slug);
  if (!category) return { title: "Category" };
  return {
    title: `${category.name}`,
    description: category.description || `Shop ${category.name} at 67Croissants.`,
  };
}

export default async function CategoryPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const category = await getCategoryBySlug(slug);
  if (!category) notFound();

  return <ShopClient query={`category=${slug}`} />;
}
