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

// ১. পাবলিক: সক্রিয় ব্র্যান্ডের তালিকা
// GET /api/brands
router.get('/', async (_req: Request, res: Response): Promise<void> => {
  try {
    const brands = await prisma.brand.findMany({
      where: { isActive: true },
      orderBy: { name: 'asc' },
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
      count: brands.length,
      data: brands,
    });
  } catch (error) {
    console.error('ব্র্যান্ড তালিকা লোড করতে সমস্যা:', error);
    res.status(500).json({ message: 'ব্র্যান্ড তালিকা লোড করা যায়নি।' });
  }
});

// ২. অ্যাডমিন: সব ব্র্যান্ড (নিষ্ক্রিয়সহ) — অবশ্যই /:idOrSlug-এর আগে থাকতে হবে
// GET /api/brands/admin
router.get(
  '/admin',
  requireRoles(...PRODUCT_EDIT_ROLES),
  async (_req: Request, res: Response): Promise<void> => {
    try {
      const brands = await prisma.brand.findMany({
        orderBy: { id: 'desc' },
        include: {
          _count: {
            select: { products: true },
          },
        },
      });

      res.status(200).json({
        count: brands.length,
        data: brands,
      });
    } catch (error) {
      console.error('অ্যাডমিন ব্র্যান্ড তালিকা লোড করতে সমস্যা:', error);
      res.status(500).json({ message: 'ব্র্যান্ড তালিকা লোড করা যায়নি।' });
    }
  }
);

// ৩. পাবলিক: ID অথবা slug দিয়ে একটি সক্রিয় ব্র্যান্ড
// GET /api/brands/:idOrSlug
router.get(
  '/:idOrSlug',
  async (req: Request, res: Response): Promise<void> => {
    const raw =
      typeof req.params.idOrSlug === 'string'
        ? req.params.idOrSlug.trim()
        : '';

    if (!raw) {
      res.status(400).json({ message: 'সঠিক ব্র্যান্ড ID অথবা slug দিন।' });
      return;
    }

    const numericId = parsePositiveInt(raw);

    try {
      const brand = await prisma.brand.findFirst({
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

      if (!brand) {
        res.status(404).json({ message: 'ব্র্যান্ডটি পাওয়া যায়নি।' });
        return;
      }

      res.status(200).json({ data: brand });
    } catch (error) {
      console.error('ব্র্যান্ড লোড করতে সমস্যা:', error);
      res.status(500).json({ message: 'ব্র্যান্ডের তথ্য লোড করা যায়নি।' });
    }
  }
);

// ৪. নতুন ব্র্যান্ড তৈরি
// POST /api/brands
router.post(
  '/',
  requireRoles(...PRODUCT_EDIT_ROLES),
  async (req: Request, res: Response): Promise<void> => {
    const actor = (req as AuthenticatedRequest).user;
    if (!actor) {
      res.status(401).json({ message: 'অ্যাডমিন লগইন প্রয়োজন।' });
      return;
    }

    const name = typeof req.body?.name === 'string' ? req.body.name.trim() : '';
    if (!name || name.length > 80) {
      res
        .status(400)
        .json({ message: 'ব্র্যান্ডের নাম দিন (সর্বোচ্চ ৮০ অক্ষর)।' });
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
      slug = generateFallbackSlug(name, 'brand');
    }

    let logo: string | null = null;
    if (req.body?.logo !== undefined) {
      const parsedUrl = parseOptionalUrl(req.body.logo);
      if (!parsedUrl.ok) {
        res
          .status(400)
          .json({ message: 'লোগোর জন্য একটি সঠিক http/https URL দিন।' });
        return;
      }
      logo = parsedUrl.value;
    }

    const isActive =
      typeof req.body?.isActive === 'boolean' ? req.body.isActive : true;

    try {
      const created = await prisma.brand.create({
        data: {
          name,
          slug,
          logo,
          isActive,
        },
      });

      try {
        await writeAuditLog({
          actor,
          action: 'BRAND_CREATED',
          targetType: 'Brand',
          targetId: created.id,
          details: {
            name: created.name,
            slug: created.slug,
            isActive: created.isActive,
          },
        });
      } catch (logError) {
        console.error('ব্র্যান্ড তৈরির অডিট লগ লিখতে সমস্যা:', logError);
      }

      res.status(201).json({
        message: 'ব্র্যান্ড সফলভাবে তৈরি হয়েছে।',
        data: created,
      });
    } catch (error) {
      if (
        error instanceof Prisma.PrismaClientKnownRequestError &&
        error.code === 'P2002'
      ) {
        res.status(409).json({
          message: 'এই নাম অথবা slug দিয়ে ইতিমধ্যেই একটি ব্র্যান্ড আছে।',
        });
        return;
      }

      console.error('ব্র্যান্ড তৈরি করতে সমস্যা:', error);
      res.status(500).json({ message: 'ব্র্যান্ড তৈরি করা যায়নি।' });
    }
  }
);

// ৫. ব্র্যান্ড আপডেট
// PATCH /api/brands/:id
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
      res.status(400).json({ message: 'সঠিক ব্র্যান্ড ID দিন।' });
      return;
    }

    const updateData: Prisma.BrandUpdateInput = {};

    if (req.body?.name !== undefined) {
      if (typeof req.body.name !== 'string') {
        res.status(400).json({ message: 'সঠিক ব্র্যান্ডের নাম দিন।' });
        return;
      }
      const name = req.body.name.trim();
      if (!name || name.length > 80) {
        res
          .status(400)
          .json({ message: 'ব্র্যান্ডের নাম দিন (সর্বোচ্চ ৮০ অক্ষর)।' });
        return;
      }
      updateData.name = name;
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

    if (req.body?.logo !== undefined) {
      const parsedUrl = parseOptionalUrl(req.body.logo);
      if (!parsedUrl.ok) {
        res
          .status(400)
          .json({ message: 'লোগোর জন্য একটি সঠিক http/https URL দিন।' });
        return;
      }
      updateData.logo = parsedUrl.value;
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
      const updated = await prisma.$transaction(
        async (tx) => {
          const existing = await tx.brand.findUnique({ where: { id } });
          if (!existing) {
            throw new HttpError(404, 'ব্র্যান্ডটি পাওয়া যায়নি।');
          }

          const saved = await tx.brand.update({
            where: { id },
            data: updateData,
          });

          await writeAuditLog(
            {
              actor,
              action: 'BRAND_UPDATED',
              targetType: 'Brand',
              targetId: id,
              details: {
                changedFields: Object.keys(updateData),
                previousName: existing.name,
                newName: saved.name,
              },
            },
            tx
          );

          return saved;
        },
        { maxWait: 5000, timeout: 15000 }
      );

      res.status(200).json({
        message: 'ব্র্যান্ড সফলভাবে আপডেট হয়েছে।',
        data: updated,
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
          message: 'এই নাম অথবা slug দিয়ে ইতিমধ্যেই অন্য একটি ব্র্যান্ড আছে।',
        });
        return;
      }

      console.error('ব্র্যান্ড আপডেট করতে সমস্যা:', error);
      res.status(500).json({ message: 'ব্র্যান্ড আপডেট করা যায়নি।' });
    }
  }
);

// ৬. ব্র্যান্ড ডিলিট (শুধু SUPER_ADMIN ও ADMIN)
// DELETE /api/brands/:id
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
      res.status(400).json({ message: 'সঠিক ব্র্যান্ড ID দিন।' });
      return;
    }

    try {
      const deleted = await prisma.$transaction(
        async (tx) => {
          const existing = await tx.brand.findUnique({
            where: { id },
            include: {
              _count: {
                select: { products: true },
              },
            },
          });

          if (!existing) {
            throw new HttpError(404, 'ব্র্যান্ডটি পাওয়া যায়নি।');
          }

          if (existing._count.products > 0) {
            throw new HttpError(
              409,
              `এই ব্র্যান্ডের অধীনে ${existing._count.products}টি প্রোডাক্ট যুক্ত আছে। ডিলিট না করে নিষ্ক্রিয় করুন অথবা আগে প্রোডাক্টগুলো আপডেট করুন।`
            );
          }

          await tx.brand.delete({ where: { id } });

          await writeAuditLog(
            {
              actor,
              action: 'BRAND_DELETED',
              targetType: 'Brand',
              targetId: id,
              details: {
                name: existing.name,
                slug: existing.slug,
              },
            },
            tx
          );

          return existing;
        },
        { maxWait: 5000, timeout: 15000 }
      );

      res.status(200).json({
        message: 'ব্র্যান্ড সফলভাবে মুছে ফেলা হয়েছে।',
        data: { id: deleted.id, slug: deleted.slug },
      });
    } catch (error) {
      if (error instanceof HttpError) {
        res.status(error.statusCode).json({ message: error.message });
        return;
      }

      console.error('ব্র্যান্ড ডিলিট করতে সমস্যা:', error);
      res.status(500).json({ message: 'ব্র্যান্ড মুছে ফেলা যায়নি।' });
    }
  }
);

export default router;
