import { Router, Request, Response } from 'express';
import { Prisma } from '@prisma/client';
import { prisma } from '../lib/prisma';
import { writeAuditLog } from '../lib/auditLog';
import {
  deleteImageFromCloudinary,
  isAllowedPublicId,
  isCloudinaryConfigured,
} from '../lib/cloudinary';
import {
  AuthenticatedRequest,
  PRODUCT_DELETE_ROLES,
  PRODUCT_EDIT_ROLES,
  requireRoles,
} from '../middleware/auth';

const router = Router();

const DEFAULT_IMAGE = 'https://placehold.co/600x400/e2e8f0/1e293b?text=Product';
const MAX_PRODUCT_IMAGES = 10;
const SKU_REGEX = /^[A-Z0-9._-]+$/;
const HEX_COLOR_REGEX = /^#[0-9a-fA-F]{6}$/;

type ImageProvider = 'cloudinary' | 'local' | 'external';

const ALLOWED_IMAGE_PROVIDERS = new Set<string>([
  'cloudinary',
  'local',
  'external',
]);

const PUBLIC_PRODUCT_INCLUDE = {
  categoryRef: {
    select: {
      id: true,
      slug: true,
      nameBn: true,
      nameEn: true,
      isActive: true,
    },
  },
  brandRef: {
    select: {
      id: true,
      slug: true,
      name: true,
      logo: true,
      isActive: true,
    },
  },
  images: {
    orderBy: [
      { isPrimary: 'desc' as const },
      { sortOrder: 'asc' as const },
      { id: 'asc' as const },
    ],
  },
  variants: {
    where: { isActive: true },
    orderBy: { id: 'asc' as const },
  },
} satisfies Prisma.ProductInclude;

const ADMIN_PRODUCT_INCLUDE = {
  categoryRef: {
    select: {
      id: true,
      slug: true,
      nameBn: true,
      nameEn: true,
      isActive: true,
    },
  },
  brandRef: {
    select: {
      id: true,
      slug: true,
      name: true,
      logo: true,
      isActive: true,
    },
  },
  images: {
    orderBy: [
      { isPrimary: 'desc' as const },
      { sortOrder: 'asc' as const },
      { id: 'asc' as const },
    ],
  },
  variants: {
    orderBy: { id: 'asc' as const },
  },
} satisfies Prisma.ProductInclude;

interface ParsedImageInput {
  url: string;
  publicId: string | null;
  provider: ImageProvider;
  alt: string;
  isPrimary: boolean;
}

interface ParsedVariantInput {
  sku: string;
  size: string;
  color: string;
  colorHex: string | null;
  priceOverride: number | null;
  stock: number;
  imageUrl: string | null;
  isActive: boolean;
}

class HttpError extends Error {
  statusCode: number;

  constructor(statusCode: number, message: string) {
    super(message);
    this.statusCode = statusCode;
  }
}

function parsePositiveInt(value: unknown): number | null {
  if (typeof value === 'string') {
    const trimmed = value.trim();
    if (!/^\d+$/.test(trimmed)) return null;
    const parsed = Number(trimmed);
    return Number.isSafeInteger(parsed) && parsed > 0 ? parsed : null;
  }

  if (typeof value === 'number') {
    return Number.isSafeInteger(value) && value > 0 ? value : null;
  }

  return null;
}

function parseNonNegativeInt(value: unknown): number | null {
  if (typeof value === 'number') {
    return Number.isSafeInteger(value) && value >= 0 ? value : null;
  }

  if (typeof value === 'string') {
    const trimmed = value.trim();
    if (!/^\d+$/.test(trimmed)) return null;
    const parsed = Number(trimmed);
    return Number.isSafeInteger(parsed) && parsed >= 0 ? parsed : null;
  }

  return null;
}

function normalizeSlug(raw: string): string {
  return raw
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9\s-]/g, '')
    .replace(/\s+/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 80);
}

function generateProductSlug(name: string, id: number): string {
  const asciiBase = normalizeSlug(name);
  if (!asciiBase) {
    return `product-${id}`;
  }
  return `${asciiBase.slice(0, 80)}-${id}`;
}

function isValidImageUrl(url: string): boolean {
  if (url.startsWith('//')) return false;
  return (
    url.startsWith('https://') ||
    url.startsWith('http://') ||
    url.startsWith('/')
  );
}

function detectImageProvider(url: string): ImageProvider {
  if (url.includes('res.cloudinary.com')) {
    return 'cloudinary';
  }
  if (url.startsWith('/uploads/')) {
    return 'local';
  }
  return 'external';
}

function parseOptionalNullableUrl(
  value: unknown
): { ok: true; value: string | null } | { ok: false } {
  if (value === null || value === '') return { ok: true, value: null };
  if (typeof value !== 'string') return { ok: false };

  const trimmed = value.trim();
  if (!trimmed) return { ok: true, value: null };
  if (!isValidImageUrl(trimmed)) return { ok: false };
  return { ok: true, value: trimmed };
}

function parseOptionalHexColor(
  value: unknown
): { ok: true; value: string | null } | { ok: false } {
  if (value === null || value === '') return { ok: true, value: null };
  if (typeof value !== 'string') return { ok: false };

  const trimmed = value.trim();
  if (!trimmed) return { ok: true, value: null };
  if (!HEX_COLOR_REGEX.test(trimmed)) return { ok: false };
  return { ok: true, value: trimmed.toUpperCase() };
}

function parseOptionalPriceOverride(
  value: unknown
): { ok: true; value: number | null } | { ok: false } {
  if (value === null || value === '') return { ok: true, value: null };
  const parsed = parseNonNegativeInt(value);
  if (parsed === null) return { ok: false };
  return { ok: true, value: parsed };
}

function getUniqueTarget(error: Prisma.PrismaClientKnownRequestError): string {
  const target = error.meta?.target;
  if (Array.isArray(target)) return target.join(',').toLowerCase();
  if (typeof target === 'string') return target.toLowerCase();
  return '';
}

function resolveSortOrder(
  raw: unknown
): Prisma.ProductOrderByWithRelationInput[] {
  const value = typeof raw === 'string' ? raw.trim().toLowerCase() : '';
  switch (value) {
    case 'newest':
      return [{ createdAt: 'desc' }, { id: 'desc' }];
    case 'price_asc':
      return [{ price: 'asc' }, { id: 'asc' }];
    case 'price_desc':
      return [{ price: 'desc' }, { id: 'asc' }];
    case 'oldest':
    default:
      return [{ id: 'asc' }];
  }
}

function parseImageInput(
  raw: unknown,
  fallbackAlt: string
): { ok: true; value: ParsedImageInput } | { ok: false; message: string } {
  if (!raw || typeof raw !== 'object') {
    return { ok: false, message: 'ছবির তথ্য সঠিক ফরম্যাটে নয়।' };
  }

  const record = raw as Record<string, unknown>;
  const url = typeof record.url === 'string' ? record.url.trim() : '';
  if (!url || !isValidImageUrl(url)) {
    return {
      ok: false,
      message: 'ছবির লিংকটি http:// বা https:// দিয়ে শুরু হতে হবে।',
    };
  }

  let provider = detectImageProvider(url);
  if (record.provider !== undefined) {
    if (
      typeof record.provider !== 'string' ||
      !ALLOWED_IMAGE_PROVIDERS.has(record.provider.trim().toLowerCase())
    ) {
      return {
        ok: false,
        message: 'provider অবশ্যই cloudinary, local অথবা external হতে হবে।',
      };
    }
    provider = record.provider.trim().toLowerCase() as ImageProvider;
  }

  let publicId: string | null = null;
  if (record.publicId !== undefined && record.publicId !== null && record.publicId !== '') {
    if (typeof record.publicId !== 'string') {
      return { ok: false, message: 'সঠিক publicId দিন।' };
    }
    const trimmedPublicId = record.publicId.trim();
    if (trimmedPublicId.length > 255) {
      return { ok: false, message: 'publicId সর্বোচ্চ ২৫৫ অক্ষরের হতে পারে।' };
    }
    if (provider === 'cloudinary' && !isAllowedPublicId(trimmedPublicId)) {
      return {
        ok: false,
        message: 'অনুমোদিত Cloudinary publicId দিন।',
      };
    }
    publicId = trimmedPublicId;
  }

  const alt =
    typeof record.alt === 'string'
      ? record.alt.trim().slice(0, 160) || fallbackAlt
      : fallbackAlt;

  const isPrimary =
    typeof record.isPrimary === 'boolean' ? record.isPrimary : false;

  return {
    ok: true,
    value: { url, publicId, provider, alt, isPrimary },
  };
}

function parseVariantCreateInput(
  raw: unknown
): { ok: true; value: ParsedVariantInput } | { ok: false; message: string } {
  if (!raw || typeof raw !== 'object') {
    return { ok: false, message: 'ভ্যারিয়েন্টের তথ্য সঠিক ফরম্যাটে নয়।' };
  }

  const record = raw as Record<string, unknown>;
  const rawSku = typeof record.sku === 'string' ? record.sku.trim().toUpperCase() : '';
  if (!rawSku || rawSku.length > 64 || !SKU_REGEX.test(rawSku)) {
    return {
      ok: false,
      message:
        'সঠিক SKU দিন (সর্বোচ্চ ৬৪ অক্ষর; শুধু ইংরেজি অক্ষর, সংখ্যা, -, _ বা .)।',
    };
  }

  let size = '';
  if (record.size !== undefined && record.size !== null) {
    if (typeof record.size !== 'string') {
      return { ok: false, message: 'সঠিক size দিন।' };
    }
    size = record.size.trim();
    if (size.length > 40) {
      return { ok: false, message: 'size সর্বোচ্চ ৪০ অক্ষরের হতে পারে।' };
    }
  }

  let color = '';
  if (record.color !== undefined && record.color !== null) {
    if (typeof record.color !== 'string') {
      return { ok: false, message: 'সঠিক color দিন।' };
    }
    color = record.color.trim();
    if (color.length > 40) {
      return { ok: false, message: 'color সর্বোচ্চ ৪০ অক্ষরের হতে পারে।' };
    }
  }

  let colorHex: string | null = null;
  if (record.colorHex !== undefined) {
    const parsedHex = parseOptionalHexColor(record.colorHex);
    if (!parsedHex.ok) {
      return {
        ok: false,
        message: 'colorHex অবশ্যই #RRGGBB ফরম্যাটে হতে হবে (যেমন: #111827)।',
      };
    }
    colorHex = parsedHex.value;
  }

  let priceOverride: number | null = null;
  if (record.priceOverride !== undefined) {
    const parsedPrice = parseOptionalPriceOverride(record.priceOverride);
    if (!parsedPrice.ok) {
      return {
        ok: false,
        message: 'priceOverride পূর্ণসংখ্যা (০ বা তার বেশি) অথবা null হতে হবে।',
      };
    }
    priceOverride = parsedPrice.value;
  }

  const stock =
    record.stock === undefined ? 0 : parseNonNegativeInt(record.stock);
  if (stock === null) {
    return {
      ok: false,
      message: 'ভ্যারিয়েন্টের স্টক পূর্ণসংখ্যা (০ বা তার বেশি) হতে হবে।',
    };
  }

  let imageUrl: string | null = null;
  if (record.imageUrl !== undefined) {
    const parsedUrl = parseOptionalNullableUrl(record.imageUrl);
    if (!parsedUrl.ok) {
      return {
        ok: false,
        message: 'ভ্যারিয়েন্ট ছবির লিংকটি http:// বা https:// দিয়ে শুরু হতে হবে।',
      };
    }
    imageUrl = parsedUrl.value;
  }

  const isActive =
    record.isActive === undefined ? true : record.isActive;
  if (typeof isActive !== 'boolean') {
    return {
      ok: false,
      message: 'isActive অবশ্যই true অথবা false হতে হবে।',
    };
  }

  return {
    ok: true,
    value: {
      sku: rawSku,
      size,
      color,
      colorHex,
      priceOverride,
      stock,
      imageUrl,
      isActive,
    },
  };
}

function buildProductWhere(
  query: Request['query'],
  isAdminView: boolean
): { ok: true; where: Prisma.ProductWhereInput } | { ok: false; message: string } {
  const andConditions: Prisma.ProductWhereInput[] = [];

  if (!isAdminView) {
    andConditions.push({ isActive: true });
  } else if (typeof query.isActive === 'string') {
    const activeFlag = query.isActive.trim().toLowerCase();
    if (activeFlag === 'true') {
      andConditions.push({ isActive: true });
    } else if (activeFlag === 'false') {
      andConditions.push({ isActive: false });
    }
  }

  const category =
    typeof query.category === 'string'
      ? query.category.trim().toLowerCase()
      : '';
  if (category && category !== 'all') {
    const categoryId = parsePositiveInt(category);
    if (categoryId) {
      andConditions.push({ categoryId });
    } else {
      andConditions.push({
        OR: [{ category }, { categoryRef: { slug: category } }],
      });
    }
  }

  const brand =
    typeof query.brand === 'string' ? query.brand.trim().toLowerCase() : '';
  if (brand && brand !== 'all') {
    const brandId = parsePositiveInt(brand);
    if (brandId) {
      andConditions.push({ brandId });
    } else {
      andConditions.push({ brandRef: { slug: brand } });
    }
  }

  const search = typeof query.search === 'string' ? query.search.trim() : '';
  if (search) {
    andConditions.push({
      OR: [
        { name: { contains: search, mode: 'insensitive' } },
        { description: { contains: search, mode: 'insensitive' } },
        { slug: { contains: search, mode: 'insensitive' } },
        {
          variants: {
            some: isAdminView
              ? { sku: { contains: search, mode: 'insensitive' } }
              : {
                  sku: { contains: search, mode: 'insensitive' },
                  isActive: true,
                },
          },
        },
      ],
    });
  }

  const inStock =
    typeof query.inStock === 'string'
      ? query.inStock.trim().toLowerCase()
      : '';
  if (inStock === 'true') {
    andConditions.push({ stock: { gt: 0 } });
  }

  const rawMinPrice =
    typeof query.minPrice === 'string' ? query.minPrice.trim() : '';
  const rawMaxPrice =
    typeof query.maxPrice === 'string' ? query.maxPrice.trim() : '';
  const priceFilter: Prisma.IntFilter = {};

  if (rawMinPrice !== '') {
    const minPrice = parseNonNegativeInt(rawMinPrice);
    if (minPrice === null) {
      return { ok: false, message: 'সঠিক minPrice দিন।' };
    }
    priceFilter.gte = minPrice;
  }

  if (rawMaxPrice !== '') {
    const maxPrice = parseNonNegativeInt(rawMaxPrice);
    if (maxPrice === null) {
      return { ok: false, message: 'সঠিক maxPrice দিন।' };
    }
    priceFilter.lte = maxPrice;
  }

  if (
    priceFilter.gte !== undefined &&
    priceFilter.lte !== undefined &&
    priceFilter.gte > priceFilter.lte
  ) {
    return {
      ok: false,
      message: 'minPrice কখনো maxPrice-এর চেয়ে বড় হতে পারবে না।',
    };
  }

  if (Object.keys(priceFilter).length > 0) {
    andConditions.push({ price: priceFilter });
  }

  return {
    ok: true,
    where: andConditions.length > 0 ? { AND: andConditions } : {},
  };
}

async function resolveCategoryLink(
  tx: Prisma.TransactionClient,
  rawCategory: unknown,
  rawCategoryId: unknown
): Promise<{ categoryId: number | null; categorySlug: string }> {
  if (
    rawCategoryId !== undefined &&
    rawCategoryId !== null &&
    rawCategoryId !== ''
  ) {
    const categoryId = parsePositiveInt(rawCategoryId);
    if (!categoryId) {
      throw new HttpError(400, 'সঠিক categoryId দিন।');
    }
    const category = await tx.category.findUnique({
      where: { id: categoryId },
      select: { id: true, slug: true },
    });
    if (!category) {
      throw new HttpError(404, 'নির্বাচিত ক্যাটাগরিটি পাওয়া যায়নি।');
    }
    return { categoryId: category.id, categorySlug: category.slug };
  }

  const trimmedCategory =
    typeof rawCategory === 'string' ? rawCategory.trim().toLowerCase() : '';
  if (!trimmedCategory) {
    throw new HttpError(
      400,
      'প্রোডাক্টের ক্যাটাগরি (category অথবা categoryId) অবশ্যই দিতে হবে।'
    );
  }

  const matched = await tx.category.findUnique({
    where: { slug: trimmedCategory },
    select: { id: true, slug: true },
  });

  if (matched) {
    return { categoryId: matched.id, categorySlug: matched.slug };
  }

  return { categoryId: null, categorySlug: trimmedCategory };
}

async function resolveBrandId(
  tx: Prisma.TransactionClient,
  rawBrandId: unknown
): Promise<number | null> {
  if (rawBrandId === null || rawBrandId === '') {
    return null;
  }

  const brandId = parsePositiveInt(rawBrandId);
  if (!brandId) {
    throw new HttpError(400, 'সঠিক brandId দিন।');
  }

  const brand = await tx.brand.findUnique({
    where: { id: brandId },
    select: { id: true },
  });
  if (!brand) {
    throw new HttpError(404, 'নির্বাচিত ব্র্যান্ডটি পাওয়া যায়নি।');
  }

  return brand.id;
}

async function syncProductVariantTotals(
  tx: Prisma.TransactionClient,
  productId: number,
  resetStockWhenEmpty = false
): Promise<{ hasVariants: boolean; stock: number }> {
  const variants = await tx.productVariant.findMany({
    where: { productId },
    select: { stock: true, isActive: true },
  });

  if (variants.length === 0) {
    const updated = await tx.product.update({
      where: { id: productId },
      data: resetStockWhenEmpty
        ? { hasVariants: false, stock: 0 }
        : { hasVariants: false },
      select: { stock: true },
    });
    return { hasVariants: false, stock: updated.stock };
  }

  const activeTotalStock = variants
    .filter((variant) => variant.isActive)
    .reduce((sum, variant) => sum + variant.stock, 0);

  await tx.product.update({
    where: { id: productId },
    data: {
      hasVariants: true,
      stock: activeTotalStock,
    },
  });

  return { hasVariants: true, stock: activeTotalStock };
}

async function checkDuplicateVariantCombo(
  tx: Prisma.TransactionClient,
  productId: number,
  size: string,
  color: string,
  excludeVariantId?: number
): Promise<boolean> {
  const duplicate = await tx.productVariant.findFirst({
    where: {
      productId,
      size: { equals: size, mode: 'insensitive' },
      color: { equals: color, mode: 'insensitive' },
      ...(excludeVariantId ? { id: { not: excludeVariantId } } : {}),
    },
    select: { id: true },
  });

  return Boolean(duplicate);
}

// ১. পাবলিক: সব সক্রিয় প্রোডাক্ট (ক্যাটাগরি, ব্র্যান্ড, সার্চ, দাম ও স্টক ফিল্টারসহ)
// GET /api/products
router.get('/', async (req: Request, res: Response): Promise<void> => {
  const built = buildProductWhere(req.query, false);
  if (!built.ok) {
    res.status(400).json({ message: built.message });
    return;
  }

  try {
    const products = await prisma.product.findMany({
      where: built.where,
      include: PUBLIC_PRODUCT_INCLUDE,
      orderBy: resolveSortOrder(req.query.sort),
    });

    res.status(200).json({
      count: products.length,
      data: products,
    });
  } catch (error) {
    console.error('প্রোডাক্ট তালিকা আনতে সমস্যা:', error);
    res.status(500).json({ message: 'সার্ভার থেকে প্রোডাক্ট আনা যায়নি।' });
  }
});

// ২. অ্যাডমিন: সব প্রোডাক্ট (নিষ্ক্রিয় ও সব ভ্যারিয়েন্টসহ) — /:idOrSlug-এর আগে থাকতে হবে
// GET /api/products/admin
router.get(
  '/admin',
  requireRoles(...PRODUCT_EDIT_ROLES),
  async (req: Request, res: Response): Promise<void> => {
    const built = buildProductWhere(req.query, true);
    if (!built.ok) {
      res.status(400).json({ message: built.message });
      return;
    }

    try {
      const products = await prisma.product.findMany({
        where: built.where,
        include: ADMIN_PRODUCT_INCLUDE,
        orderBy: resolveSortOrder(req.query.sort),
      });

      res.status(200).json({
        count: products.length,
        data: products,
      });
    } catch (error) {
      console.error('অ্যাডমিন প্রোডাক্ট তালিকা আনতে সমস্যা:', error);
      res.status(500).json({ message: 'প্রোডাক্ট তালিকা আনা যায়নি।' });
    }
  }
);

// ৩. অ্যাডমিন: একটি প্রোডাক্ট (নিষ্ক্রিয় হলেও দেখাবে)
// GET /api/products/admin/:id
router.get(
  '/admin/:id',
  requireRoles(...PRODUCT_EDIT_ROLES),
  async (req: Request, res: Response): Promise<void> => {
    const id = parsePositiveInt(req.params.id);
    if (!id) {
      res.status(400).json({ message: 'সঠিক প্রোডাক্ট ID দিন।' });
      return;
    }

    try {
      const product = await prisma.product.findUnique({
        where: { id },
        include: ADMIN_PRODUCT_INCLUDE,
      });

      if (!product) {
        res.status(404).json({ message: 'প্রোডাক্টটি পাওয়া যায়নি।' });
        return;
      }

      res.status(200).json({ data: product });
    } catch (error) {
      console.error('অ্যাডমিন প্রোডাক্ট আনতে সমস্যা:', error);
      res.status(500).json({ message: 'প্রোডাক্টের তথ্য আনা যায়নি।' });
    }
  }
);

// ৪. প্রোডাক্ট গ্যালারিতে আগে আপলোড করা/এক্সটার্নাল ছবি যুক্ত করা
// POST /api/products/:id/images
router.post(
  '/:id/images',
  requireRoles(...PRODUCT_EDIT_ROLES),
  async (req: Request, res: Response): Promise<void> => {
    const actor = (req as AuthenticatedRequest).user;
    if (!actor) {
      res.status(401).json({ message: 'অ্যাডমিন লগইন প্রয়োজন।' });
      return;
    }

    const productId = parsePositiveInt(req.params.id);
    if (!productId) {
      res.status(400).json({ message: 'সঠিক প্রোডাক্ট ID দিন।' });
      return;
    }

    try {
      const created = await prisma.$transaction(
        async (tx) => {
          const product = await tx.product.findUnique({
            where: { id: productId },
            select: {
              id: true,
              name: true,
              images: {
                select: { id: true, isPrimary: true, sortOrder: true },
              },
            },
          });

          if (!product) {
            throw new HttpError(404, 'প্রোডাক্টটি পাওয়া যায়নি।');
          }

          if (product.images.length >= MAX_PRODUCT_IMAGES) {
            throw new HttpError(
              409,
              `একটি প্রোডাক্টে সর্বোচ্চ ${MAX_PRODUCT_IMAGES}টি ছবি রাখা যাবে।`
            );
          }

          const parsed = parseImageInput(req.body, product.name);
          if (!parsed.ok) {
            throw new HttpError(400, parsed.message);
          }

          const hasPrimary = product.images.some((img) => img.isPrimary);
          const makePrimary = parsed.value.isPrimary || !hasPrimary;
          const maxSortOrder = product.images.reduce(
            (max, img) => (img.sortOrder > max ? img.sortOrder : max),
            -1
          );

          if (makePrimary) {
            await tx.productImage.updateMany({
              where: { productId },
              data: { isPrimary: false },
            });
          }

          const image = await tx.productImage.create({
            data: {
              productId,
              url: parsed.value.url,
              publicId: parsed.value.publicId,
              provider: parsed.value.provider,
              alt: parsed.value.alt,
              isPrimary: makePrimary,
              sortOrder: maxSortOrder + 1,
            },
          });

          if (makePrimary) {
            await tx.product.update({
              where: { id: productId },
              data: { image: image.url },
            });
          }

          await writeAuditLog(
            {
              actor,
              action: 'PRODUCT_IMAGE_ADDED',
              targetType: 'Product',
              targetId: productId,
              details: {
                productName: product.name,
                imageId: image.id,
                provider: image.provider,
                isPrimary: image.isPrimary,
              },
            },
            tx
          );

          return image;
        },
        { maxWait: 5000, timeout: 15000 }
      );

      res.status(201).json({
        message: 'ছবিটি প্রোডাক্ট গ্যালারিতে যুক্ত হয়েছে।',
        data: created,
      });
    } catch (error) {
      if (error instanceof HttpError) {
        res.status(error.statusCode).json({ message: error.message });
        return;
      }

      console.error('প্রোডাক্টে ছবি যুক্ত করতে সমস্যা:', error);
      res.status(500).json({ message: 'ছবিটি যুক্ত করা যায়নি।' });
    }
  }
);

// ৫. প্রোডাক্ট গ্যালারির ছবির ক্রম পরিবর্তন
// PATCH /api/products/:id/images/reorder
router.patch(
  '/:id/images/reorder',
  requireRoles(...PRODUCT_EDIT_ROLES),
  async (req: Request, res: Response): Promise<void> => {
    const actor = (req as AuthenticatedRequest).user;
    if (!actor) {
      res.status(401).json({ message: 'অ্যাডমিন লগইন প্রয়োজন।' });
      return;
    }

    const productId = parsePositiveInt(req.params.id);
    if (!productId) {
      res.status(400).json({ message: 'সঠিক প্রোডাক্ট ID দিন।' });
      return;
    }

    const rawIds: unknown = req.body?.imageIds;
    if (!Array.isArray(rawIds) || rawIds.length === 0) {
      res
        .status(400)
        .json({ message: 'imageIds হিসেবে ছবির ID-গুলোর তালিকা দিন।' });
      return;
    }

    const imageIds: number[] = [];
    const seen = new Set<number>();
    for (const rawId of rawIds) {
      const parsedId = parsePositiveInt(rawId);
      if (!parsedId || seen.has(parsedId)) {
        res
          .status(400)
          .json({ message: 'imageIds তালিকায় সঠিক ও ইউনিক ID দিন।' });
        return;
      }
      seen.add(parsedId);
      imageIds.push(parsedId);
    }

    try {
      const reordered = await prisma.$transaction(
        async (tx) => {
          const existingImages = await tx.productImage.findMany({
            where: { productId },
            select: { id: true },
          });

          if (existingImages.length === 0) {
            throw new HttpError(404, 'এই প্রোডাক্টে কোনো ছবি পাওয়া যায়নি।');
          }

          const existingSet = new Set(existingImages.map((img) => img.id));
          if (imageIds.some((id) => !existingSet.has(id))) {
            throw new HttpError(
              400,
              'তালিকার সব imageId এই প্রোডাক্টের হতে হবে।'
            );
          }

          for (let index = 0; index < imageIds.length; index += 1) {
            await tx.productImage.update({
              where: { id: imageIds[index] },
              data: { sortOrder: index },
            });
          }

          await writeAuditLog(
            {
              actor,
              action: 'PRODUCT_IMAGES_REORDERED',
              targetType: 'Product',
              targetId: productId,
              details: { imageIds },
            },
            tx
          );

          return tx.productImage.findMany({
            where: { productId },
            orderBy: [
              { isPrimary: 'desc' },
              { sortOrder: 'asc' },
              { id: 'asc' },
            ],
          });
        },
        { maxWait: 5000, timeout: 15000 }
      );

      res.status(200).json({
        message: 'ছবিগুলোর ক্রম সফলভাবে আপডেট হয়েছে।',
        data: reordered,
      });
    } catch (error) {
      if (error instanceof HttpError) {
        res.status(error.statusCode).json({ message: error.message });
        return;
      }

      console.error('ছবির ক্রম আপডেট করতে সমস্যা:', error);
      res.status(500).json({ message: 'ছবির ক্রম আপডেট করা যায়নি।' });
    }
  }
);

// ৬. একটি প্রোডাক্টের সব ভ্যারিয়েন্ট দেখা (অ্যাডমিন — নিষ্ক্রিয়সহ)
// GET /api/products/:id/variants
router.get(
  '/:id/variants',
  requireRoles(...PRODUCT_EDIT_ROLES),
  async (req: Request, res: Response): Promise<void> => {
    const productId = parsePositiveInt(req.params.id);
    if (!productId) {
      res.status(400).json({ message: 'সঠিক প্রোডাক্ট ID দিন।' });
      return;
    }

    try {
      const product = await prisma.product.findUnique({
        where: { id: productId },
        select: {
          id: true,
          name: true,
          hasVariants: true,
          stock: true,
          variants: {
            orderBy: { id: 'asc' },
          },
        },
      });

      if (!product) {
        res.status(404).json({ message: 'প্রোডাক্টটি পাওয়া যায়নি।' });
        return;
      }

      res.status(200).json({
        count: product.variants.length,
        hasVariants: product.hasVariants,
        totalStock: product.stock,
        data: product.variants,
      });
    } catch (error) {
      console.error('ভ্যারিয়েন্ট তালিকা আনতে সমস্যা:', error);
      res.status(500).json({ message: 'ভ্যারিয়েন্ট তালিকা আনা যায়নি।' });
    }
  }
);

// ৭. প্রোডাক্টে নতুন ভ্যারিয়েন্ট যোগ করা
// POST /api/products/:id/variants
router.post(
  '/:id/variants',
  requireRoles(...PRODUCT_EDIT_ROLES),
  async (req: Request, res: Response): Promise<void> => {
    const actor = (req as AuthenticatedRequest).user;
    if (!actor) {
      res.status(401).json({ message: 'অ্যাডমিন লগইন প্রয়োজন।' });
      return;
    }

    const productId = parsePositiveInt(req.params.id);
    if (!productId) {
      res.status(400).json({ message: 'সঠিক প্রোডাক্ট ID দিন।' });
      return;
    }

    const parsed = parseVariantCreateInput(req.body);
    if (!parsed.ok) {
      res.status(400).json({ message: parsed.message });
      return;
    }

    try {
      const result = await prisma.$transaction(
        async (tx) => {
          const product = await tx.product.findUnique({
            where: { id: productId },
            select: { id: true, name: true },
          });

          if (!product) {
            throw new HttpError(404, 'প্রোডাক্টটি পাওয়া যায়নি।');
          }

          const hasDuplicateCombo = await checkDuplicateVariantCombo(
            tx,
            productId,
            parsed.value.size,
            parsed.value.color
          );
          if (hasDuplicateCombo) {
            throw new HttpError(
              409,
              'এই প্রোডাক্টে একই সাইজ ও রঙের ভ্যারিয়েন্ট ইতিমধ্যেই আছে।'
            );
          }

          const variant = await tx.productVariant.create({
            data: {
              productId,
              sku: parsed.value.sku,
              size: parsed.value.size,
              color: parsed.value.color,
              colorHex: parsed.value.colorHex,
              priceOverride: parsed.value.priceOverride,
              stock: parsed.value.stock,
              imageUrl: parsed.value.imageUrl,
              isActive: parsed.value.isActive,
            },
          });

          const totals = await syncProductVariantTotals(tx, productId);

          await writeAuditLog(
            {
              actor,
              action: 'PRODUCT_VARIANT_CREATED',
              targetType: 'Product',
              targetId: productId,
              details: {
                productName: product.name,
                variantId: variant.id,
                sku: variant.sku,
                size: variant.size,
                color: variant.color,
                stock: variant.stock,
                syncedTotalStock: totals.stock,
              },
            },
            tx
          );

          return { variant, totals };
        },
        { maxWait: 5000, timeout: 15000 }
      );

      res.status(201).json({
        message: 'ভ্যারিয়েন্ট সফলভাবে যোগ করা হয়েছে।',
        data: result.variant,
        productStock: result.totals.stock,
        hasVariants: result.totals.hasVariants,
      });
    } catch (error) {
      if (error instanceof HttpError) {
        res.status(error.statusCode).json({ message: error.message });
        return;
      }

      if (
        error instanceof Prisma.PrismaClientKnownRequestError &&
        error.code === 'P2002'
      ) {
        const target = getUniqueTarget(error);
        res.status(409).json({
          message: target.includes('sku')
            ? `"${parsed.value.sku}" SKU ইতিমধ্যেই ব্যবহৃত হয়েছে।`
            : 'এই প্রোডাক্টে একই সাইজ ও রঙের ভ্যারিয়েন্ট ইতিমধ্যেই আছে।',
        });
        return;
      }

      console.error('ভ্যারিয়েন্ট তৈরি করতে সমস্যা:', error);
      res.status(500).json({ message: 'ভ্যারিয়েন্ট যোগ করা যায়নি।' });
    }
  }
);

// ৮. প্রোডাক্টের একটি ভ্যারিয়েন্ট আপডেট করা
// PATCH /api/products/:id/variants/:variantId
router.patch(
  '/:id/variants/:variantId',
  requireRoles(...PRODUCT_EDIT_ROLES),
  async (req: Request, res: Response): Promise<void> => {
    const actor = (req as AuthenticatedRequest).user;
    if (!actor) {
      res.status(401).json({ message: 'অ্যাডমিন লগইন প্রয়োজন।' });
      return;
    }

    const productId = parsePositiveInt(req.params.id);
    const variantId = parsePositiveInt(req.params.variantId);
    if (!productId || !variantId) {
      res.status(400).json({ message: 'সঠিক প্রোডাক্ট ও ভ্যারিয়েন্ট ID দিন।' });
      return;
    }

    const body = (req.body ?? {}) as Record<string, unknown>;
    const updateData: Prisma.ProductVariantUpdateInput = {};

    if (body.sku !== undefined) {
      const sku =
        typeof body.sku === 'string' ? body.sku.trim().toUpperCase() : '';
      if (!sku || sku.length > 64 || !SKU_REGEX.test(sku)) {
        res.status(400).json({
          message:
            'সঠিক SKU দিন (সর্বোচ্চ ৬৪ অক্ষর; শুধু ইংরেজি অক্ষর, সংখ্যা, -, _ বা .)।',
        });
        return;
      }
      updateData.sku = sku;
    }

    if (body.size !== undefined) {
      if (typeof body.size !== 'string') {
        res.status(400).json({ message: 'সঠিক size দিন।' });
        return;
      }
      const size = body.size.trim();
      if (size.length > 40) {
        res.status(400).json({ message: 'size সর্বোচ্চ ৪০ অক্ষরের হতে পারে।' });
        return;
      }
      updateData.size = size;
    }

    if (body.color !== undefined) {
      if (typeof body.color !== 'string') {
        res.status(400).json({ message: 'সঠিক color দিন।' });
        return;
      }
      const color = body.color.trim();
      if (color.length > 40) {
        res.status(400).json({ message: 'color সর্বোচ্চ ৪০ অক্ষরের হতে পারে।' });
        return;
      }
      updateData.color = color;
    }

    if (body.colorHex !== undefined) {
      const parsedHex = parseOptionalHexColor(body.colorHex);
      if (!parsedHex.ok) {
        res.status(400).json({
          message: 'colorHex অবশ্যই #RRGGBB ফরম্যাটে হতে হবে (যেমন: #111827)।',
        });
        return;
      }
      updateData.colorHex = parsedHex.value;
    }

    if (body.priceOverride !== undefined) {
      const parsedPrice = parseOptionalPriceOverride(body.priceOverride);
      if (!parsedPrice.ok) {
        res.status(400).json({
          message: 'priceOverride পূর্ণসংখ্যা (০ বা তার বেশি) অথবা null হতে হবে।',
        });
        return;
      }
      updateData.priceOverride = parsedPrice.value;
    }

    if (body.stock !== undefined) {
      const stock = parseNonNegativeInt(body.stock);
      if (stock === null) {
        res.status(400).json({
          message: 'ভ্যারিয়েন্টের স্টক পূর্ণসংখ্যা (০ বা তার বেশি) হতে হবে।',
        });
        return;
      }
      updateData.stock = stock;
    }

    if (body.imageUrl !== undefined) {
      const parsedUrl = parseOptionalNullableUrl(body.imageUrl);
      if (!parsedUrl.ok) {
        res.status(400).json({
          message:
            'ভ্যারিয়েন্ট ছবির লিংকটি http:// বা https:// দিয়ে শুরু হতে হবে।',
        });
        return;
      }
      updateData.imageUrl = parsedUrl.value;
    }

    if (body.isActive !== undefined) {
      if (typeof body.isActive !== 'boolean') {
        res
          .status(400)
          .json({ message: 'isActive অবশ্যই true অথবা false হতে হবে।' });
        return;
      }
      updateData.isActive = body.isActive;
    }

    if (Object.keys(updateData).length === 0) {
      res
        .status(400)
        .json({ message: 'আপডেট করার জন্য অন্তত একটি তথ্য দিন।' });
      return;
    }

    try {
      const result = await prisma.$transaction(
        async (tx) => {
          const existing = await tx.productVariant.findFirst({
            where: { id: variantId, productId },
            include: {
              product: { select: { name: true } },
            },
          });

          if (!existing) {
            throw new HttpError(404, 'প্রোডাক্টের এই ভ্যারিয়েন্টটি পাওয়া যায়নি।');
          }

          const nextSize =
            typeof updateData.size === 'string'
              ? updateData.size
              : existing.size;
          const nextColor =
            typeof updateData.color === 'string'
              ? updateData.color
              : existing.color;

          if (updateData.size !== undefined || updateData.color !== undefined) {
            const hasDuplicateCombo = await checkDuplicateVariantCombo(
              tx,
              productId,
              nextSize,
              nextColor,
              variantId
            );
            if (hasDuplicateCombo) {
              throw new HttpError(
                409,
                'এই প্রোডাক্টে একই সাইজ ও রঙের ভ্যারিয়েন্ট ইতিমধ্যেই আছে।'
              );
            }
          }

          const updated = await tx.productVariant.update({
            where: { id: variantId },
            data: updateData,
          });

          const totals = await syncProductVariantTotals(tx, productId);

          await writeAuditLog(
            {
              actor,
              action: 'PRODUCT_VARIANT_UPDATED',
              targetType: 'Product',
              targetId: productId,
              details: {
                productName: existing.product.name,
                variantId: updated.id,
                sku: updated.sku,
                changedFields: Object.keys(updateData),
                syncedTotalStock: totals.stock,
              },
            },
            tx
          );

          return { updated, totals };
        },
        { maxWait: 5000, timeout: 15000 }
      );

      res.status(200).json({
        message: 'ভ্যারিয়েন্ট সফলভাবে আপডেট করা হয়েছে।',
        data: result.updated,
        productStock: result.totals.stock,
        hasVariants: result.totals.hasVariants,
      });
    } catch (error) {
      if (error instanceof HttpError) {
        res.status(error.statusCode).json({ message: error.message });
        return;
      }

      if (
        error instanceof Prisma.PrismaClientKnownRequestError &&
        error.code === 'P2002'
      ) {
        const target = getUniqueTarget(error);
        res.status(409).json({
          message: target.includes('sku')
            ? 'এই SKU ইতিমধ্যেই অন্য একটি ভ্যারিয়েন্টে ব্যবহৃত হয়েছে।'
            : 'এই প্রোডাক্টে একই সাইজ ও রঙের ভ্যারিয়েন্ট ইতিমধ্যেই আছে।',
        });
        return;
      }

      console.error('ভ্যারিয়েন্ট আপডেট করতে সমস্যা:', error);
      res.status(500).json({ message: 'ভ্যারিয়েন্ট আপডেট করা যায়নি।' });
    }
  }
);

// ৯. প্রোডাক্টের একটি ভ্যারিয়েন্ট ডিলিট করা (শুধু SUPER_ADMIN ও ADMIN)
// DELETE /api/products/:id/variants/:variantId
router.delete(
  '/:id/variants/:variantId',
  requireRoles(...PRODUCT_DELETE_ROLES),
  async (req: Request, res: Response): Promise<void> => {
    const actor = (req as AuthenticatedRequest).user;
    if (!actor) {
      res.status(401).json({ message: 'অ্যাডমিন লগইন প্রয়োজন।' });
      return;
    }

    const productId = parsePositiveInt(req.params.id);
    const variantId = parsePositiveInt(req.params.variantId);
    if (!productId || !variantId) {
      res.status(400).json({ message: 'সঠিক প্রোডাক্ট ও ভ্যারিয়েন্ট ID দিন।' });
      return;
    }

    try {
      const result = await prisma.$transaction(
        async (tx) => {
          const existing = await tx.productVariant.findFirst({
            where: { id: variantId, productId },
            include: {
              product: { select: { name: true } },
            },
          });

          if (!existing) {
            throw new HttpError(404, 'প্রোডাক্টের এই ভ্যারিয়েন্টটি পাওয়া যায়নি।');
          }

          await tx.productVariant.delete({
            where: { id: variantId },
          });

          const totals = await syncProductVariantTotals(tx, productId, true);

          await writeAuditLog(
            {
              actor,
              action: 'PRODUCT_VARIANT_DELETED',
              targetType: 'Product',
              targetId: productId,
              details: {
                productName: existing.product.name,
                variantId: existing.id,
                sku: existing.sku,
                size: existing.size,
                color: existing.color,
                syncedTotalStock: totals.stock,
                hasVariants: totals.hasVariants,
              },
            },
            tx
          );

          return { deleted: existing, totals };
        },
        { maxWait: 5000, timeout: 15000 }
      );

      res.status(200).json({
        message: 'ভ্যারিয়েন্ট সফলভাবে মুছে ফেলা হয়েছে।',
        data: { id: result.deleted.id, sku: result.deleted.sku },
        productStock: result.totals.stock,
        hasVariants: result.totals.hasVariants,
      });
    } catch (error) {
      if (error instanceof HttpError) {
        res.status(error.statusCode).json({ message: error.message });
        return;
      }

      console.error('ভ্যারিয়েন্ট ডিলিট করতে সমস্যা:', error);
      res.status(500).json({ message: 'ভ্যারিয়েন্ট মুছে ফেলা যায়নি।' });
    }
  }
);

// ১০. পাবলিক: ID অথবা slug দিয়ে নির্দিষ্ট একটি সক্রিয় প্রোডাক্ট দেখা
// GET /api/products/:idOrSlug
router.get(
  '/:idOrSlug',
  async (req: Request, res: Response): Promise<void> => {
    const raw =
      typeof req.params.idOrSlug === 'string'
        ? req.params.idOrSlug.trim()
        : '';

    if (!raw) {
      res.status(400).json({ message: 'সঠিক প্রোডাক্ট ID অথবা slug দিন।' });
      return;
    }

    const numericId = parsePositiveInt(raw);

    try {
      const product = await prisma.product.findFirst({
        where: numericId
          ? { id: numericId, isActive: true }
          : { slug: raw.toLowerCase(), isActive: true },
        include: PUBLIC_PRODUCT_INCLUDE,
      });

      if (!product) {
        res.status(404).json({ message: 'প্রোডাক্টটি পাওয়া যায়নি।' });
        return;
      }

      res.status(200).json({ data: product });
    } catch (error) {
      console.error('প্রোডাক্ট আনতে সমস্যা:', error);
      res.status(500).json({ message: 'প্রোডাক্টের তথ্য আনতে সমস্যা হয়েছে।' });
    }
  }
);

// ১১. নতুন প্রোডাক্ট তৈরি (ক্যাটাগরি/ব্র্যান্ড লিংক, গ্যালারি ও ভ্যারিয়েন্টসহ)
// POST /api/products
router.post(
  '/',
  requireRoles(...PRODUCT_EDIT_ROLES),
  async (req: Request, res: Response): Promise<void> => {
    const actor = (req as AuthenticatedRequest).user;
    if (!actor) {
      res.status(401).json({ message: 'অ্যাডমিন লগইন প্রয়োজন।' });
      return;
    }

    const {
      name,
      slug,
      category,
      categoryId,
      brandId,
      price,
      stock,
      description,
      image,
      images,
      variants,
      isActive,
    } = (req.body ?? {}) as Record<string, unknown>;

    const trimmedName = typeof name === 'string' ? name.trim() : '';
    if (!trimmedName) {
      res.status(400).json({ message: 'প্রোডাক্টের নাম অবশ্যই দিতে হবে।' });
      return;
    }

    let explicitSlug: string | null = null;
    if (slug !== undefined && slug !== null && String(slug).trim() !== '') {
      if (typeof slug !== 'string') {
        res.status(400).json({ message: 'সঠিক slug দিন।' });
        return;
      }
      const cleaned = normalizeSlug(slug);
      if (!cleaned) {
        res.status(400).json({
          message: 'slug-এ ইংরেজি অক্ষর, সংখ্যা বা হাইফেন (-) ব্যবহার করুন।',
        });
        return;
      }
      explicitSlug = cleaned;
    }

    const parsedPrice = parseNonNegativeInt(price);
    if (parsedPrice === null) {
      res
        .status(400)
        .json({ message: 'সঠিক দাম দিন (পূর্ণসংখ্যা, ০ বা তার বেশি)।' });
      return;
    }

    const parsedStock = stock === undefined ? 0 : parseNonNegativeInt(stock);
    if (parsedStock === null) {
      res
        .status(400)
        .json({ message: 'সঠিক স্টক সংখ্যা দিন (পূর্ণসংখ্যা, ০ বা তার বেশি)।' });
      return;
    }

    const trimmedDescription =
      typeof description === 'string' ? description.trim() : '';

    const rawImage = typeof image === 'string' ? image.trim() : '';
    if (rawImage && !isValidImageUrl(rawImage)) {
      res
        .status(400)
        .json({ message: 'ছবির লিংকটি http:// বা https:// দিয়ে শুরু হতে হবে।' });
      return;
    }

    const parsedIsActive = isActive === undefined ? true : isActive;
    if (typeof parsedIsActive !== 'boolean') {
      res
        .status(400)
        .json({ message: 'isActive অবশ্যই true অথবা false হতে হবে।' });
      return;
    }

    // ঐচ্ছিক মাল্টি-ইমেজ গ্যালারি ভ্যালিডেশন
    const parsedImages: ParsedImageInput[] = [];
    if (images !== undefined) {
      if (!Array.isArray(images)) {
        res.status(400).json({ message: 'images একটি অ্যারে হতে হবে।' });
        return;
      }
      if (images.length > MAX_PRODUCT_IMAGES) {
        res.status(400).json({
          message: `একটি প্রোডাক্টে সর্বোচ্চ ${MAX_PRODUCT_IMAGES}টি ছবি দেওয়া যাবে।`,
        });
        return;
      }
      for (const item of images) {
        const parsedImg = parseImageInput(item, trimmedName);
        if (!parsedImg.ok) {
          res.status(400).json({ message: parsedImg.message });
          return;
        }
        parsedImages.push(parsedImg.value);
      }
    }

    if (parsedImages.length === 0) {
      const fallbackUrl = rawImage !== '' ? rawImage : DEFAULT_IMAGE;
      parsedImages.push({
        url: fallbackUrl,
        publicId: null,
        provider: detectImageProvider(fallbackUrl),
        alt: trimmedName,
        isPrimary: true,
      });
    } else {
      const primaryIdx = parsedImages.findIndex((img) => img.isPrimary);
      const chosenIdx = primaryIdx >= 0 ? primaryIdx : 0;
      parsedImages.forEach((img, idx) => {
        img.isPrimary = idx === chosenIdx;
      });
    }

    const primaryImageUrl =
      parsedImages.find((img) => img.isPrimary)?.url ?? parsedImages[0].url;

    // ঐচ্ছিক ভ্যারিয়েন্ট তালিকা ভ্যালিডেশন
    const parsedVariants: ParsedVariantInput[] = [];
    if (variants !== undefined) {
      if (!Array.isArray(variants)) {
        res.status(400).json({ message: 'variants একটি অ্যারে হতে হবে।' });
        return;
      }

      const seenSkus = new Set<string>();
      const seenCombos = new Set<string>();
      for (const rawVariant of variants) {
        const parsedVariant = parseVariantCreateInput(rawVariant);
        if (!parsedVariant.ok) {
          res.status(400).json({ message: parsedVariant.message });
          return;
        }

        if (seenSkus.has(parsedVariant.value.sku)) {
          res.status(400).json({
            message: `তালিকায় ডুপ্লিকেট SKU রয়েছে: "${parsedVariant.value.sku}"।`,
          });
          return;
        }
        seenSkus.add(parsedVariant.value.sku);

        const comboKey = `${parsedVariant.value.size.toLowerCase()}\u0000${parsedVariant.value.color.toLowerCase()}`;
        if (seenCombos.has(comboKey)) {
          res.status(400).json({
            message: 'তালিকায় একই সাইজ ও রঙের ভ্যারিয়েন্ট একাধিকবার রয়েছে।',
          });
          return;
        }
        seenCombos.add(comboKey);

        parsedVariants.push(parsedVariant.value);
      }
    }

    const hasVariants = parsedVariants.length > 0;
    const initialStock = hasVariants
      ? parsedVariants
          .filter((variant) => variant.isActive)
          .reduce((sum, variant) => sum + variant.stock, 0)
      : parsedStock;

    try {
      const newProduct = await prisma.$transaction(
        async (tx) => {
          const categoryLink = await resolveCategoryLink(
            tx,
            category,
            categoryId
          );

          const resolvedBrandId =
            brandId !== undefined ? await resolveBrandId(tx, brandId) : null;

          const created = await tx.product.create({
            data: {
              name: trimmedName,
              slug: explicitSlug,
              category: categoryLink.categorySlug,
              categoryId: categoryLink.categoryId,
              brandId: resolvedBrandId,
              price: parsedPrice,
              stock: initialStock,
              hasVariants,
              isActive: parsedIsActive,
              description: trimmedDescription,
              image: primaryImageUrl,
              images: {
                create: parsedImages.map((img, index) => ({
                  url: img.url,
                  publicId: img.publicId,
                  provider: img.provider,
                  alt: img.alt,
                  isPrimary: img.isPrimary,
                  sortOrder: index,
                })),
              },
              ...(hasVariants
                ? {
                    variants: {
                      create: parsedVariants.map((variant) => ({
                        sku: variant.sku,
                        size: variant.size,
                        color: variant.color,
                        colorHex: variant.colorHex,
                        priceOverride: variant.priceOverride,
                        stock: variant.stock,
                        imageUrl: variant.imageUrl,
                        isActive: variant.isActive,
                      })),
                    },
                  }
                : {}),
            },
          });

          if (!explicitSlug) {
            await tx.product.update({
              where: { id: created.id },
              data: { slug: generateProductSlug(created.name, created.id) },
            });
          }

          const fullProduct = await tx.product.findUniqueOrThrow({
            where: { id: created.id },
            include: ADMIN_PRODUCT_INCLUDE,
          });

          await writeAuditLog(
            {
              actor,
              action: 'PRODUCT_CREATED',
              targetType: 'Product',
              targetId: fullProduct.id,
              details: {
                name: fullProduct.name,
                category: fullProduct.category,
                categoryId: fullProduct.categoryId,
                brandId: fullProduct.brandId,
                price: fullProduct.price,
                stock: fullProduct.stock,
                hasVariants: fullProduct.hasVariants,
                variantCount: fullProduct.variants.length,
                imageCount: fullProduct.images.length,
              },
            },
            tx
          );

          return fullProduct;
        },
        { maxWait: 5000, timeout: 15000 }
      );

      res.status(201).json({
        message: 'প্রোডাক্টটি সফলভাবে যোগ করা হয়েছে।',
        data: newProduct,
      });
    } catch (error) {
      if (error instanceof HttpError) {
        res.status(error.statusCode).json({ message: error.message });
        return;
      }

      if (
        error instanceof Prisma.PrismaClientKnownRequestError &&
        error.code === 'P2002'
      ) {
        const target = getUniqueTarget(error);
        res.status(409).json({
          message: target.includes('sku')
            ? 'এক বা একাধিক SKU ইতিমধ্যেই অন্য প্রোডাক্টে ব্যবহৃত হয়েছে।'
            : target.includes('slug')
              ? 'এই slug দিয়ে ইতিমধ্যেই একটি প্রোডাক্ট আছে।'
              : 'ডুপ্লিকেট তথ্য পাওয়া গেছে।',
        });
        return;
      }

      console.error('প্রোডাক্ট যোগ করতে সমস্যা:', error);
      res.status(500).json({ message: 'প্রোডাক্টটি সেভ করা যায়নি।' });
    }
  }
);

// ১২. প্রোডাক্ট আপডেট করা (SUPER_ADMIN, ADMIN, INVENTORY_MANAGER)
// PUT /api/products/:id
router.put(
  '/:id',
  requireRoles(...PRODUCT_EDIT_ROLES),
  async (req: Request, res: Response): Promise<void> => {
    const actor = (req as AuthenticatedRequest).user;
    if (!actor) {
      res.status(401).json({ message: 'অ্যাডমিন লগইন প্রয়োজন।' });
      return;
    }

    const id = parsePositiveInt(req.params.id);
    if (!id) {
      res.status(400).json({ message: 'সঠিক প্রোডাক্ট ID দিন।' });
      return;
    }

    const {
      name,
      slug,
      category,
      categoryId,
      brandId,
      price,
      stock,
      description,
      image,
      isActive,
    } = (req.body ?? {}) as Record<string, unknown>;

    const hasAnyInput = [
      name,
      slug,
      category,
      categoryId,
      brandId,
      price,
      stock,
      description,
      image,
      isActive,
    ].some((value) => value !== undefined);

    if (!hasAnyInput) {
      res
        .status(400)
        .json({ message: 'আপডেট করার জন্য অন্তত একটি তথ্য দিন।' });
      return;
    }

    let trimmedName: string | undefined;
    if (name !== undefined) {
      trimmedName = typeof name === 'string' ? name.trim() : '';
      if (!trimmedName) {
        res.status(400).json({ message: 'প্রোডাক্টের নাম খালি রাখা যাবে না।' });
        return;
      }
    }

    let normalizedSlug: string | undefined;
    if (slug !== undefined) {
      if (typeof slug !== 'string') {
        res.status(400).json({ message: 'সঠিক slug দিন।' });
        return;
      }
      const cleaned = normalizeSlug(slug);
      if (!cleaned) {
        res.status(400).json({
          message: 'slug-এ ইংরেজি অক্ষর, সংখ্যা বা হাইফেন (-) ব্যবহার করুন।',
        });
        return;
      }
      normalizedSlug = cleaned;
    }

    let parsedPrice: number | undefined;
    if (price !== undefined) {
      const value = parseNonNegativeInt(price);
      if (value === null) {
        res
          .status(400)
          .json({ message: 'সঠিক দাম দিন (পূর্ণসংখ্যা, ০ বা তার বেশি)।' });
        return;
      }
      parsedPrice = value;
    }

    let parsedStock: number | undefined;
    if (stock !== undefined) {
      const value = parseNonNegativeInt(stock);
      if (value === null) {
        res.status(400).json({
          message: 'সঠিক স্টক সংখ্যা দিন (পূর্ণসংখ্যা, ০ বা তার বেশি)।',
        });
        return;
      }
      parsedStock = value;
    }

    let trimmedDescription: string | undefined;
    if (description !== undefined) {
      trimmedDescription =
        typeof description === 'string' ? description.trim() : '';
    }

    let nextImage: string | undefined;
    if (image !== undefined) {
      const rawImage = typeof image === 'string' ? image.trim() : '';
      if (rawImage && !isValidImageUrl(rawImage)) {
        res.status(400).json({
          message: 'ছবির লিংকটি http:// বা https:// দিয়ে শুরু হতে হবে।',
        });
        return;
      }
      nextImage = rawImage !== '' ? rawImage : DEFAULT_IMAGE;
    }

    let parsedIsActive: boolean | undefined;
    if (isActive !== undefined) {
      if (typeof isActive !== 'boolean') {
        res
          .status(400)
          .json({ message: 'isActive অবশ্যই true অথবা false হতে হবে।' });
        return;
      }
      parsedIsActive = isActive;
    }

    try {
      const updatedProduct = await prisma.$transaction(
        async (tx) => {
          const existing = await tx.product.findUnique({
            where: { id },
            include: {
              images: {
                select: { id: true, url: true, sortOrder: true },
              },
            },
          });

          if (!existing) {
            throw new HttpError(404, 'প্রোডাক্টটি পাওয়া যায়নি।');
          }

          const data: Prisma.ProductUncheckedUpdateInput = {};

          if (trimmedName !== undefined) data.name = trimmedName;
          if (normalizedSlug !== undefined) data.slug = normalizedSlug;
          if (parsedPrice !== undefined) data.price = parsedPrice;
          if (trimmedDescription !== undefined) {
            data.description = trimmedDescription;
          }
          if (parsedIsActive !== undefined) data.isActive = parsedIsActive;

          if (category !== undefined || categoryId !== undefined) {
            const link = await resolveCategoryLink(tx, category, categoryId);
            data.category = link.categorySlug;
            data.categoryId = link.categoryId;
          }

          if (brandId !== undefined) {
            data.brandId = await resolveBrandId(tx, brandId);
          }

          if (parsedStock !== undefined) {
            if (existing.hasVariants && parsedStock !== existing.stock) {
              throw new HttpError(
                409,
                'এই প্রোডাক্টে ভ্যারিয়েন্ট আছে। মূল স্টক সরাসরি বদলানো যাবে না—প্রতিটি ভ্যারিয়েন্টের স্টক আপডেট করুন।'
              );
            }
            if (!existing.hasVariants) {
              data.stock = parsedStock;
            }
          }

          if (nextImage !== undefined) {
            data.image = nextImage;
            if (nextImage !== existing.image) {
              const matchedImage = existing.images.find(
                (img) => img.url === nextImage
              );

              if (matchedImage) {
                await tx.productImage.updateMany({
                  where: { productId: id },
                  data: { isPrimary: false },
                });
                await tx.productImage.update({
                  where: { id: matchedImage.id },
                  data: { isPrimary: true },
                });
              } else if (existing.images.length < MAX_PRODUCT_IMAGES) {
                const maxSortOrder = existing.images.reduce(
                  (max, img) => (img.sortOrder > max ? img.sortOrder : max),
                  -1
                );
                await tx.productImage.updateMany({
                  where: { productId: id },
                  data: { isPrimary: false },
                });
                await tx.productImage.create({
                  data: {
                    productId: id,
                    url: nextImage,
                    provider: detectImageProvider(nextImage),
                    alt: trimmedName ?? existing.name,
                    isPrimary: true,
                    sortOrder: maxSortOrder + 1,
                  },
                });
              }
            }
          }

          const updated = await tx.product.update({
            where: { id },
            data,
            include: ADMIN_PRODUCT_INCLUDE,
          });

          const changes: Record<string, { from: unknown; to: unknown }> = {};
          if (data.name !== undefined && existing.name !== updated.name) {
            changes.name = { from: existing.name, to: updated.name };
          }
          if (data.slug !== undefined && existing.slug !== updated.slug) {
            changes.slug = { from: existing.slug, to: updated.slug };
          }
          if (
            data.category !== undefined &&
            existing.category !== updated.category
          ) {
            changes.category = {
              from: existing.category,
              to: updated.category,
            };
          }
          if (
            data.categoryId !== undefined &&
            existing.categoryId !== updated.categoryId
          ) {
            changes.categoryId = {
              from: existing.categoryId,
              to: updated.categoryId,
            };
          }
          if (
            data.brandId !== undefined &&
            existing.brandId !== updated.brandId
          ) {
            changes.brandId = { from: existing.brandId, to: updated.brandId };
          }
          if (data.price !== undefined && existing.price !== updated.price) {
            changes.price = { from: existing.price, to: updated.price };
          }
          if (data.stock !== undefined && existing.stock !== updated.stock) {
            changes.stock = { from: existing.stock, to: updated.stock };
          }
          if (
            data.isActive !== undefined &&
            existing.isActive !== updated.isActive
          ) {
            changes.isActive = {
              from: existing.isActive,
              to: updated.isActive,
            };
          }
          if (
            data.description !== undefined &&
            existing.description !== updated.description
          ) {
            changes.description = {
              from: existing.description,
              to: updated.description,
            };
          }
          if (data.image !== undefined && existing.image !== updated.image) {
            changes.image = { from: existing.image, to: updated.image };
          }

          await writeAuditLog(
            {
              actor,
              action: 'PRODUCT_UPDATED',
              targetType: 'Product',
              targetId: updated.id,
              details: {
                name: updated.name,
                changes: changes as Prisma.InputJsonValue,
              },
            },
            tx
          );

          return updated;
        },
        { maxWait: 5000, timeout: 15000 }
      );

      res.status(200).json({
        message: 'প্রোডাক্টটি সফলভাবে আপডেট করা হয়েছে।',
        data: updatedProduct,
      });
    } catch (error) {
      if (error instanceof HttpError) {
        res.status(error.statusCode).json({ message: error.message });
        return;
      }

      if (error instanceof Prisma.PrismaClientKnownRequestError) {
        if (error.code === 'P2025') {
          res.status(404).json({ message: 'প্রোডাক্টটি পাওয়া যায়নি।' });
          return;
        }
        if (error.code === 'P2002') {
          res.status(409).json({
            message: 'এই slug দিয়ে ইতিমধ্যেই অন্য একটি প্রোডাক্ট আছে।',
          });
          return;
        }
      }

      console.error('প্রোডাক্ট আপডেট করতে সমস্যা:', error);
      res.status(500).json({ message: 'প্রোডাক্ট আপডেট করা যায়নি।' });
    }
  }
);

// ১৩. প্রোডাক্ট ডিলিট করা ও যুক্ত Cloudinary ছবিগুলো পরিষ্কার করা (শুধু SUPER_ADMIN ও ADMIN)
// DELETE /api/products/:id
router.delete(
  '/:id',
  requireRoles(...PRODUCT_DELETE_ROLES),
  async (req: Request, res: Response): Promise<void> => {
    const actor = (req as AuthenticatedRequest).user;
    if (!actor) {
      res.status(401).json({ message: 'অ্যাডমিন লগইন প্রয়োজন।' });
      return;
    }

    const id = parsePositiveInt(req.params.id);
    if (!id) {
      res.status(400).json({ message: 'সঠিক প্রোডাক্ট ID দিন।' });
      return;
    }

    try {
      const outcome = await prisma.$transaction(
        async (tx) => {
          const existing = await tx.product.findUnique({
            where: { id },
            include: {
              images: {
                select: { publicId: true, provider: true },
              },
              _count: {
                select: { variants: true },
              },
            },
          });

          if (!existing) {
            throw new HttpError(404, 'প্রোডাক্টটি পাওয়া যায়নি।');
          }

          const deleted = await tx.product.delete({
            where: { id },
          });

          await writeAuditLog(
            {
              actor,
              action: 'PRODUCT_DELETED',
              targetType: 'Product',
              targetId: deleted.id,
              details: {
                name: deleted.name,
                category: deleted.category,
                price: deleted.price,
                stock: deleted.stock,
                variantCount: existing._count.variants,
                imageCount: existing.images.length,
              },
            },
            tx
          );

          return { deleted, images: existing.images };
        },
        { maxWait: 5000, timeout: 15000 }
      );

      // ডাটাবেস থেকে মুছে যাওয়ার পর অন্য প্রোডাক্টে ব্যবহৃত নয় এমন Cloudinary ছবিগুলো ডিলিট করা
      let cloudinaryDeletedCount = 0;
      if (isCloudinaryConfigured()) {
        const candidateIds = Array.from(
          new Set(
            outcome.images
              .filter(
                (img) =>
                  img.provider === 'cloudinary' &&
                  typeof img.publicId === 'string' &&
                  isAllowedPublicId(img.publicId)
              )
              .map((img) => img.publicId as string)
          )
        );

        const settled = await Promise.allSettled(
          candidateIds.map(async (publicId) => {
            const stillUsed = await prisma.productImage.count({
              where: { publicId },
            });
            if (stillUsed > 0) return false;
            const destroyResult = await deleteImageFromCloudinary(publicId);
            return destroyResult.deleted || destroyResult.notFound;
          })
        );

        settled.forEach((entry, index) => {
          if (entry.status === 'fulfilled' && entry.value) {
            cloudinaryDeletedCount += 1;
          } else if (entry.status === 'rejected') {
            console.error(
              `Cloudinary ছবি মুছতে সমস্যা (${candidateIds[index]}):`,
              entry.reason
            );
          }
        });
      }

      res.status(200).json({
        message: 'প্রোডাক্টটি সফলভাবে মুছে ফেলা হয়েছে।',
        data: outcome.deleted,
        cloudinaryDeletedCount,
      });
    } catch (error) {
      if (error instanceof HttpError) {
        res.status(error.statusCode).json({ message: error.message });
        return;
      }

      if (
        error instanceof Prisma.PrismaClientKnownRequestError &&
        error.code === 'P2025'
      ) {
        res.status(404).json({ message: 'প্রোডাক্টটি পাওয়া যায়নি।' });
        return;
      }

      console.error('প্রোডাক্ট ডিলিট করতে সমস্যা:', error);
      res.status(500).json({ message: 'প্রোডাক্ট ডিলিট করা যায়নি।' });
    }
  }
);

export default router;
