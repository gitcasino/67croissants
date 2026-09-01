import Link from "next/link";
import { getCategories } from "@/lib/services/products";
import { CategoryCard } from "@/components/home/category-card";
import { SectionHeading } from "@/components/home/section-heading";

export const metadata = {
  title: "Categories",
  description:
    "Browse all 67Croissants categories — fruits, vegetables, dairy, bakery, meat & seafood, beverages, snacks and more.",
};

export default async function CategoriesPage() {
  const categories = await getCategories(true);

  return (
    <div className="container py-8 lg:py-12">
      <SectionHeading
        title="Shop by Category"
        subtitle="Explore our wide range of fresh and everyday essentials"
      />
      <div className="mt-8 grid grid-cols-2 gap-4 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6">
        {categories.map((cat) => (
          <CategoryCard key={cat.id} category={cat} />
        ))}
      </div>
    </div>
  );
}
