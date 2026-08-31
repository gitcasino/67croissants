import { prisma } from "@/lib/db";
import type { Prisma } from "@prisma/client";

export type ProductWithInventory = Prisma.ProductGetPayload<{
  include: { inventory: true; category: { select: { name: true; slug: true } } };
}>;

export const productInclude = {
  inventory: true,
  category: { select: { name: true, slug: true } },
} satisfies Prisma.ProductInclude;

export async function getProducts(opts?: {
  categorySlug?: string;
  search?: string;
  sort?: string;
  priceMin?: number;
  priceMax?: number;
  minRating?: number;
  discountedOnly?: boolean;
  inStockOnly?: boolean;
  activeOnly?: boolean;
  ids?: string[];
  isPopular?: boolean;
  isFeatured?: boolean;
  isNew?: boolean;
  limit?: number;
}) {
  const where: Prisma.ProductWhereInput = {};

  if (opts?.activeOnly) where.isActive = true;
  if (opts?.isPopular) where.isPopular = true;
  if (opts?.isFeatured) where.isFeatured = true;
  if (opts?.isNew) where.isNew = true;

  if (opts?.categorySlug) {
    where.category = { slug: opts.categorySlug };
  }

  if (opts?.search) {
    where.OR = [
      { name: { contains: opts.search, mode: "insensitive" } },
      { brand: { contains: opts.search, mode: "insensitive" } },
      { category: { name: { contains: opts.search, mode: "insensitive" } } },
    ];
  }

  if (opts?.discountedOnly) {
    where.discountPct = { gt: 0 };
  }

  if (opts?.inStockOnly) {
    where.inventory = { stock: { gt: 0 } };
  }

  if (opts?.minRating) {
    where.rating = { gte: opts.minRating };
  }

  if (opts?.priceMin !== undefined || opts?.priceMax !== undefined) {
    where.price = {
      gte: opts?.priceMin ?? undefined,
      lte: opts?.priceMax ?? undefined,
    };
  }

  if (opts?.ids && opts.ids.length > 0) {
    where.id = { in: opts.ids };
  }

  let orderBy: Prisma.ProductOrderByWithRelationInput[] = [{ isFeatured: "desc" }];
  switch (opts?.sort) {
    case "price-asc":
      orderBy = [{ price: "asc" }];
      break;
    case "price-desc":
      orderBy = [{ price: "desc" }];
      break;
    case "rating":
      orderBy = [{ rating: "desc" }];
      break;
    case "newest":
      orderBy = [{ createdAt: "desc" }];
      break;
    case "name":
      orderBy = [{ name: "asc" }];
      break;
    default:
      orderBy = [{ isFeatured: "desc" }, { rating: "desc" }];
  }

  const products = await prisma.product.findMany({
    where,
    include: productInclude,
    orderBy,
    take: opts?.limit,
  });

  return products;
}

export async function getProductBySlug(slug: string) {
  return prisma.product.findUnique({
    where: { slug },
    include: productInclude,
  });
}

export async function getProductById(id: string) {
  return prisma.product.findUnique({
    where: { id },
    include: productInclude,
  });
}

export async function getRelatedProducts(productId: string, categoryId: string, limit = 4) {
  return prisma.product.findMany({
    where: {
      categoryId,
      id: { not: productId },
      isActive: true,
    },
    include: productInclude,
    take: limit,
  });
}

export async function getCategories(activeOnly = true) {
  return prisma.category.findMany({
    where: activeOnly ? { isActive: true } : undefined,
    orderBy: { sortOrder: "asc" },
    include: {
      _count: { select: { products: { where: { isActive: true } } } },
      products: {
        where: { isActive: true },
        select: { image: true },
      },
    },
  });
}

export async function getCategoryBySlug(slug: string) {
  return prisma.category.findUnique({
    where: { slug },
    include: { _count: { select: { products: { where: { isActive: true } } } } },
  });
}

export async function getOffers(activeOnly = true) {
  const now = new Date();
  return prisma.offer.findMany({
    where: activeOnly
      ? { isActive: true, startDate: { lte: now }, endDate: { gte: now } }
      : undefined,
    orderBy: { sortOrder: "asc" },
    include: {
      categories: { include: { category: true } },
      products: { include: { product: true } },
    },
  });
}
