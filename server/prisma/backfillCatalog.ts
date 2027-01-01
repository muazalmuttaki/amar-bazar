import 'dotenv/config';
import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

const DEFAULT_CATEGORIES: Record<
  string,
  { nameBn: string; nameEn: string; sortOrder: number }
> = {
  electronics: { nameBn: 'ইলেকট্রনিক্স', nameEn: 'Electronics', sortOrder: 1 },
  fashion: { nameBn: 'ফ্যাশন', nameEn: 'Fashion', sortOrder: 2 },
  home: { nameBn: 'হোম', nameEn: 'Home', sortOrder: 3 },
  grocery: { nameBn: 'গ্রোসারি', nameEn: 'Grocery', sortOrder: 4 },
  books: { nameBn: 'বই', nameEn: 'Books', sortOrder: 5 },
};

function normalizeCategorySlug(raw: string): string {
  const trimmed = raw.trim().toLowerCase();
  const cleaned = trimmed
    .replace(/[^a-z0-9\s-]/g, '')
    .replace(/\s+/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '');

  if (cleaned) {
    return cleaned;
  }

  const encoded = Buffer.from(trimmed, 'utf8').toString('hex').slice(0, 12);
  return `cat-${encoded || 'general'}`;
}

function toTitleCase(text: string): string {
  return text
    .split(/[\s-]+/)
    .filter(Boolean)
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(' ');
}

function generateProductSlug(name: string, id: number): string {
  const asciiBase = name
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9\s-]/g, '')
    .replace(/\s+/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '');

  if (!asciiBase) {
    return `product-${id}`;
  }

  return `${asciiBase.slice(0, 80)}-${id}`;
}

function detectImageProvider(url: string): string {
  if (url.includes('res.cloudinary.com')) {
    return 'cloudinary';
  }
  if (url.startsWith('/uploads/')) {
    return 'local';
  }
  return 'external';
}

async function main(): Promise<void> {
  let categoriesCreated = 0;
  let productsLinked = 0;
  let slugsCreated = 0;
  let imagesCreated = 0;

  const categoryIdBySlug = new Map<string, number>();

  // ১. ডিফল্ট ক্যাটাগরিগুলো নিশ্চিত করা (আগে থাকলে পরিবর্তন হবে না)
  for (const [slug, meta] of Object.entries(DEFAULT_CATEGORIES)) {
    const existing = await prisma.category.findUnique({
      where: { slug },
      select: { id: true },
    });

    if (existing) {
      categoryIdBySlug.set(slug, existing.id);
      continue;
    }

    const created = await prisma.category.create({
      data: {
        slug,
        nameBn: meta.nameBn,
        nameEn: meta.nameEn,
        sortOrder: meta.sortOrder,
        isActive: true,
      },
      select: { id: true },
    });

    categoryIdBySlug.set(slug, created.id);
    categoriesCreated += 1;
  }

  // ২. বিদ্যমান সব প্রোডাক্ট পড়া
  const products = await prisma.product.findMany({
    include: {
      _count: {
        select: { images: true },
      },
    },
    orderBy: { id: 'asc' },
  });

  const usedSlugs = new Set<string>(
    products
      .map((product) => product.slug)
      .filter((slug): slug is string => typeof slug === 'string' && slug.length > 0)
  );

  // ৩. প্রতিটি প্রোডাক্টকে Category, slug ও প্রাথমিক ProductImage-এর সাথে যুক্ত করা
  for (const product of products) {
    const rawCategory = product.category.trim();
    const categorySlug = normalizeCategorySlug(rawCategory || 'general');

    let categoryId = categoryIdBySlug.get(categorySlug);
    if (!categoryId) {
      const existingCategory = await prisma.category.findUnique({
        where: { slug: categorySlug },
        select: { id: true },
      });

      if (existingCategory) {
        categoryId = existingCategory.id;
      } else {
        const displayName = rawCategory || 'General';
        const meta = DEFAULT_CATEGORIES[categorySlug];
        const createdCategory = await prisma.category.create({
          data: {
            slug: categorySlug,
            nameBn: meta?.nameBn ?? displayName,
            nameEn: meta?.nameEn ?? toTitleCase(displayName),
            sortOrder: meta?.sortOrder ?? 99,
            isActive: true,
          },
          select: { id: true },
        });
        categoryId = createdCategory.id;
        categoriesCreated += 1;
      }

      categoryIdBySlug.set(categorySlug, categoryId);
    }

    const updateData: { categoryId?: number; slug?: string } = {};

    if (product.categoryId === null) {
      updateData.categoryId = categoryId;
    }

    if (!product.slug) {
      let candidateSlug = generateProductSlug(product.name, product.id);
      if (usedSlugs.has(candidateSlug)) {
        candidateSlug = `${candidateSlug}-${Date.now().toString(36)}`;
      }
      usedSlugs.add(candidateSlug);
      updateData.slug = candidateSlug;
    }

    if (Object.keys(updateData).length > 0) {
      await prisma.product.update({
        where: { id: product.id },
        data: updateData,
      });

      if (updateData.categoryId !== undefined) productsLinked += 1;
      if (updateData.slug !== undefined) slugsCreated += 1;
    }

    const trimmedImage = product.image.trim();
    if (product._count.images === 0 && trimmedImage) {
      await prisma.productImage.create({
        data: {
          productId: product.id,
          url: trimmedImage,
          provider: detectImageProvider(trimmedImage),
          alt: product.name,
          isPrimary: true,
          sortOrder: 0,
        },
      });
      imagesCreated += 1;
    }
  }

  console.log('ক্যাটালগ ব্যাকফিল সম্পন্ন হয়েছে:', {
    totalProductsChecked: products.length,
    categoriesCreated,
    productsLinkedToCategory: productsLinked,
    slugsCreated,
    primaryImagesCreated: imagesCreated,
  });
}

main()
  .catch((error) => {
    console.error('ক্যাটালগ ব্যাকফিল করতে সমস্যা:', error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
