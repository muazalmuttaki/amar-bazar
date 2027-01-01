import { Router, Request, Response } from 'express';
import { Prisma } from '@prisma/client';
import { prisma } from '../lib/prisma';
import { writeAuditLog } from '../lib/auditLog';
import {
  AuthenticatedRequest,
  PRODUCT_DELETE_ROLES,
  PRODUCT_EDIT_ROLES,
  requireRoles,
} from '../middleware/auth';

const router = Router();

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

function generateFallbackSlug(seed: string, prefix: string): string {
  const cleaned = normalizeSlug(seed);
  if (cleaned) return cleaned;
  const encoded = Buffer.from(seed.trim(), 'utf8').toString('hex').slice(0, 12);
  return `${prefix}-${encoded || Date.now().toString(36)}`;
}

function parseOptionalUrl(
  value: unknown
): { ok: true; value: string | null } | { ok: false } {
  if (value === null || value === '') return { ok: true, value: null };
  if (typeof value !== 'string') return { ok: false };

  const trimmed = value.trim();
  if (!trimmed) return { ok: true, value: null };

  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
      return { ok: false };
    }
    return { ok: true, value: trimmed };
  } catch {
    return { ok: false };
  }
}

function parseSortOrder(value: unknown): number | null {
  if (typeof value === 'number') {
    return Number.isInteger(value) && value >= 0 && value <= 9999
      ? value
      : null;
  }
  if (typeof value === 'string' && /^\d+$/.test(value.trim())) {
    const parsed = Number(value.trim());
    return Number.isInteger(parsed) && parsed >= 0 && parsed <= 9999
      ? parsed
      : null;
  }
  return null;
}

// ১. পাবলিক: সক্রিয় ক্যাটাগরির তালিকা
// GET /api/categories
router.get('/', async (_req: Request, res: Response): Promise<void> => {
  try {
    const categories = await prisma.category.findMany({
      where: { isActive: true },
      orderBy: [{ sortOrder: 'asc' }, { id: 'asc' }],
      include: {
        _count: {
          select: {
            products: {
              where: { isActive: true },
            },
          },
        },
      },
    });

    res.status(200).json({
      count: categories.length,
      data: categories,
    });
  } catch (error) {
    console.error('ক্যাটাগরি তালিকা লোড করতে সমস্যা:', error);
    res.status(500).json({ message: 'ক্যাটাগরি তালিকা লোড করা যায়নি।' });
  }
});

// ২. অ্যাডমিন: সব ক্যাটাগরি (নিষ্ক্রিয়সহ) — অবশ্যই /:idOrSlug-এর আগে থাকতে হবে
// GET /api/categories/admin
router.get(
  '/admin',
  requireRoles(...PRODUCT_EDIT_ROLES),
  async (_req: Request, res: Response): Promise<void> => {
    try {
      const categories = await prisma.category.findMany({
        orderBy: [{ sortOrder: 'asc' }, { id: 'asc' }],
        include: {
          _count: {
            select: { products: true },
          },
        },
      });

      res.status(200).json({
        count: categories.length,
        data: categories,
      });
    } catch (error) {
      console.error('অ্যাডমিন ক্যাটাগরি তালিকা লোড করতে সমস্যা:', error);
      res.status(500).json({ message: 'ক্যাটাগরি তালিকা লোড করা যায়নি।' });
    }
  }
);

// ৩. পাবলিক: ID অথবা slug দিয়ে একটি সক্রিয় ক্যাটাগরি
// GET /api/categories/:idOrSlug
router.get(
  '/:idOrSlug',
  async (req: Request, res: Response): Promise<void> => {
    const raw =
      typeof req.params.idOrSlug === 'string'
        ? req.params.idOrSlug.trim()
        : '';

    if (!raw) {
      res.status(400).json({ message: 'সঠিক ক্যাটাগরি ID অথবা slug দিন।' });
      return;
    }

    const numericId = parsePositiveInt(raw);

    try {
      const category = await prisma.category.findFirst({
        where: numericId
          ? { id: numericId, isActive: true }
          : { slug: raw.toLowerCase(), isActive: true },
        include: {
          _count: {
            select: {
              products: {
                where: { isActive: true },
              },
            },
          },
        },
      });

      if (!category) {
        res.status(404).json({ message: 'ক্যাটাগরিটি পাওয়া যায়নি।' });
        return;
      }

      res.status(200).json({ data: category });
    } catch (error) {
      console.error('ক্যাটাগরি লোড করতে সমস্যা:', error);
      res.status(500).json({ message: 'ক্যাটাগরির তথ্য লোড করা যায়নি।' });
    }
  }
);

// ৪. নতুন ক্যাটাগরি তৈরি
// POST /api/categories
router.post(
  '/',
  requireRoles(...PRODUCT_EDIT_ROLES),
  async (req: Request, res: Response): Promise<void> => {
    const actor = (req as AuthenticatedRequest).user;
    if (!actor) {
      res.status(401).json({ message: 'অ্যাডমিন লগইন প্রয়োজন।' });
      return;
    }

    const nameBn =
      typeof req.body?.nameBn === 'string' ? req.body.nameBn.trim() : '';
    const nameEn =
      typeof req.body?.nameEn === 'string' ? req.body.nameEn.trim() : '';

    if (!nameBn || nameBn.length > 80) {
      res
        .status(400)
        .json({ message: 'বাংলা নাম দিন (সর্বোচ্চ ৮০ অক্ষর)।' });
      return;
    }

    if (!nameEn || nameEn.length > 80) {
      res
        .status(400)
        .json({ message: 'ইংরেজি নাম দিন (সর্বোচ্চ ৮০ অক্ষর)।' });
      return;
    }

    let slug = '';
    if (
      req.body?.slug !== undefined &&
      req.body?.slug !== null &&
      String(req.body.slug).trim() !== ''
    ) {
      if (typeof req.body.slug !== 'string') {
        res.status(400).json({ message: 'সঠিক slug দিন।' });
        return;
      }
      slug = normalizeSlug(req.body.slug);
      if (!slug) {
        res.status(400).json({
          message: 'slug-এ ইংরেজি অক্ষর, সংখ্যা বা হাইফেন (-) ব্যবহার করুন।',
        });
        return;
      }
    } else {
      slug = generateFallbackSlug(nameEn, 'cat');
    }

    const description =
      typeof req.body?.description === 'string'
        ? req.body.description.trim().slice(0, 500)
        : '';

    let image: string | null = null;
    if (req.body?.image !== undefined) {
      const parsedUrl = parseOptionalUrl(req.body.image);
      if (!parsedUrl.ok) {
        res
          .status(400)
          .json({ message: 'ছবির জন্য একটি সঠিক http/https URL দিন।' });
        return;
      }
      image = parsedUrl.value;
    }

    let sortOrder = 0;
    if (req.body?.sortOrder !== undefined) {
      const parsedSort = parseSortOrder(req.body.sortOrder);
      if (parsedSort === null) {
        res
          .status(400)
          .json({ message: 'sortOrder অবশ্যই 0 থেকে 9999-এর মধ্যে পূর্ণসংখ্যা হতে হবে।' });
        return;
      }
      sortOrder = parsedSort;
    }

    const isActive =
      typeof req.body?.isActive === 'boolean' ? req.body.isActive : true;

    try {
      const created = await prisma.category.create({
        data: {
          slug,
          nameBn,
          nameEn,
          description,
          image,
          sortOrder,
          isActive,
        },
      });

      try {
        await writeAuditLog({
          actor,
          action: 'CATEGORY_CREATED',
          targetType: 'Category',
          targetId: created.id,
          details: {
            slug: created.slug,
            nameBn: created.nameBn,
            nameEn: created.nameEn,
            sortOrder: created.sortOrder,
            isActive: created.isActive,
          },
        });
      } catch (logError) {
        console.error('ক্যাটাগরি তৈরির অডিট লগ লিখতে সমস্যা:', logError);
      }

      res.status(201).json({
        message: 'ক্যাটাগরি সফলভাবে তৈরি হয়েছে।',
        data: created,
      });
    } catch (error) {
      if (
        error instanceof Prisma.PrismaClientKnownRequestError &&
        error.code === 'P2002'
      ) {
        res.status(409).json({
          message: `"${slug}" slug দিয়ে ইতিমধ্যেই একটি ক্যাটাগরি আছে।`,
        });
        return;
      }

      console.error('ক্যাটাগরি তৈরি করতে সমস্যা:', error);
      res.status(500).json({ message: 'ক্যাটাগরি তৈরি করা যায়নি।' });
    }
  }
);

// ৫. ক্যাটাগরি আপডেট (slug বদলালে যুক্ত প্রোডাক্টের category ফিল্ডও সিঙ্ক হবে)
// PATCH /api/categories/:id
router.patch(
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
      res.status(400).json({ message: 'সঠিক ক্যাটাগরি ID দিন।' });
      return;
    }

    const updateData: Prisma.CategoryUpdateInput = {};

    if (req.body?.nameBn !== undefined) {
      if (typeof req.body.nameBn !== 'string') {
        res.status(400).json({ message: 'সঠিক বাংলা নাম দিন।' });
        return;
      }
      const nameBn = req.body.nameBn.trim();
      if (!nameBn || nameBn.length > 80) {
        res
          .status(400)
          .json({ message: 'বাংলা নাম দিন (সর্বোচ্চ ৮০ অক্ষর)।' });
        return;
      }
      updateData.nameBn = nameBn;
    }

    if (req.body?.nameEn !== undefined) {
      if (typeof req.body.nameEn !== 'string') {
        res.status(400).json({ message: 'সঠিক ইংরেজি নাম দিন।' });
        return;
      }
      const nameEn = req.body.nameEn.trim();
      if (!nameEn || nameEn.length > 80) {
        res
          .status(400)
          .json({ message: 'ইংরেজি নাম দিন (সর্বোচ্চ ৮০ অক্ষর)।' });
        return;
      }
      updateData.nameEn = nameEn;
    }

    if (req.body?.slug !== undefined) {
      if (typeof req.body.slug !== 'string') {
        res.status(400).json({ message: 'সঠিক slug দিন।' });
        return;
      }
      const slug = normalizeSlug(req.body.slug);
      if (!slug) {
        res.status(400).json({
          message: 'slug-এ ইংরেজি অক্ষর, সংখ্যা বা হাইফেন (-) ব্যবহার করুন।',
        });
        return;
      }
      updateData.slug = slug;
    }

    if (req.body?.description !== undefined) {
      if (typeof req.body.description !== 'string') {
        res.status(400).json({ message: 'সঠিক বিবরণ দিন।' });
        return;
      }
      updateData.description = req.body.description.trim().slice(0, 500);
    }

    if (req.body?.image !== undefined) {
      const parsedUrl = parseOptionalUrl(req.body.image);
      if (!parsedUrl.ok) {
        res
          .status(400)
          .json({ message: 'ছবির জন্য একটি সঠিক http/https URL দিন।' });
        return;
      }
      updateData.image = parsedUrl.value;
    }

    if (req.body?.sortOrder !== undefined) {
      const parsedSort = parseSortOrder(req.body.sortOrder);
      if (parsedSort === null) {
        res
          .status(400)
          .json({ message: 'sortOrder অবশ্যই 0 থেকে 9999-এর মধ্যে পূর্ণসংখ্যা হতে হবে।' });
        return;
      }
      updateData.sortOrder = parsedSort;
    }

    if (req.body?.isActive !== undefined) {
      if (typeof req.body.isActive !== 'boolean') {
        res.status(400).json({ message: 'isActive অবশ্যই true অথবা false হতে হবে।' });
        return;
      }
      updateData.isActive = req.body.isActive;
    }

    if (Object.keys(updateData).length === 0) {
      res
        .status(400)
        .json({ message: 'আপডেট করার জন্য কমপক্ষে একটি তথ্য দিন।' });
      return;
    }

    try {
      const result = await prisma.$transaction(
        async (tx) => {
          const existing = await tx.category.findUnique({ where: { id } });
          if (!existing) {
            throw new HttpError(404, 'ক্যাটাগরিটি পাওয়া যায়নি।');
          }

          const updated = await tx.category.update({
            where: { id },
            data: updateData,
          });

          let syncedProducts = 0;
          if (existing.slug !== updated.slug) {
            const syncResult = await tx.product.updateMany({
              where: { categoryId: id },
              data: { category: updated.slug },
            });
            syncedProducts = syncResult.count;
          }

          await writeAuditLog(
            {
              actor,
              action: 'CATEGORY_UPDATED',
              targetType: 'Category',
              targetId: id,
              details: {
                changedFields: Object.keys(updateData),
                previousSlug: existing.slug,
                newSlug: updated.slug,
                syncedProducts,
              },
            },
            tx
          );

          return { updated, syncedProducts };
        },
        { maxWait: 5000, timeout: 15000 }
      );

      res.status(200).json({
        message: 'ক্যাটাগরি সফলভাবে আপডেট হয়েছে।',
        data: result.updated,
        syncedProducts: result.syncedProducts,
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
        res.status(409).json({
          message: 'এই slug দিয়ে ইতিমধ্যেই অন্য একটি ক্যাটাগরি আছে।',
        });
        return;
      }

      console.error('ক্যাটাগরি আপডেট করতে সমস্যা:', error);
      res.status(500).json({ message: 'ক্যাটাগরি আপডেট করা যায়নি।' });
    }
  }
);

// ৬. ক্যাটাগরি ডিলিট (শুধু SUPER_ADMIN ও ADMIN)
// DELETE /api/categories/:id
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
      res.status(400).json({ message: 'সঠিক ক্যাটাগরি ID দিন।' });
      return;
    }

    try {
      const deleted = await prisma.$transaction(
        async (tx) => {
          const existing = await tx.category.findUnique({
            where: { id },
            include: {
              _count: {
                select: { products: true },
              },
            },
          });

          if (!existing) {
            throw new HttpError(404, 'ক্যাটাগরিটি পাওয়া যায়নি।');
          }

          if (existing._count.products > 0) {
            throw new HttpError(
              409,
              `এই ক্যাটাগরিতে ${existing._count.products}টি প্রোডাক্ট যুক্ত আছে। ডিলিট না করে নিষ্ক্রিয় করুন অথবা আগে প্রোডাক্টগুলো অন্য ক্যাটাগরিতে সরান।`
            );
          }

          await tx.category.delete({ where: { id } });

          await writeAuditLog(
            {
              actor,
              action: 'CATEGORY_DELETED',
              targetType: 'Category',
              targetId: id,
              details: {
                slug: existing.slug,
                nameBn: existing.nameBn,
                nameEn: existing.nameEn,
              },
            },
            tx
          );

          return existing;
        },
        { maxWait: 5000, timeout: 15000 }
      );

      res.status(200).json({
        message: 'ক্যাটাগরি সফলভাবে মুছে ফেলা হয়েছে।',
        data: { id: deleted.id, slug: deleted.slug },
      });
    } catch (error) {
      if (error instanceof HttpError) {
        res.status(error.statusCode).json({ message: error.message });
        return;
      }

      console.error('ক্যাটাগরি ডিলিট করতে সমস্যা:', error);
      res.status(500).json({ message: 'ক্যাটাগরি মুছে ফেলা যায়নি।' });
    }
  }
);

export default router;
