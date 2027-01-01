import { Router, Request, Response, NextFunction } from 'express';
import multer, { MulterError } from 'multer';
import { prisma } from '../lib/prisma';
import { writeAuditLog } from '../lib/auditLog';
import {
  CloudinaryUploadResult,
  deleteImageFromCloudinary,
  detectImageFormatFromBuffer,
  isAllowedPublicId,
  isCloudinaryConfigured,
  resolveUploadFolderKey,
  uploadImageBufferToCloudinary,
} from '../lib/cloudinary';
import {
  AuthenticatedRequest,
  PRODUCT_DELETE_ROLES,
  PRODUCT_EDIT_ROLES,
  requireRoles,
} from '../middleware/auth';

const router = Router();

const MAX_FILE_SIZE_BYTES = 5 * 1024 * 1024; // প্রতি ছবি সর্বোচ্চ 5 MB
const MAX_BATCH_FILES = 5;
const MAX_PRODUCT_IMAGES = 10;
const DEFAULT_IMAGE = 'https://placehold.co/600x400/e2e8f0/1e293b?text=Product';

const ALLOWED_MIME_TYPES = new Set<string>([
  'image/jpeg',
  'image/png',
  'image/webp',
  'image/gif',
]);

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

const uploadMiddleware = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: MAX_FILE_SIZE_BYTES,
    files: MAX_BATCH_FILES,
  },
  fileFilter: (_req, file, cb) => {
    if (!ALLOWED_MIME_TYPES.has(file.mimetype)) {
      cb(
        new HttpError(
          400,
          'শুধু JPG, PNG, WebP অথবা GIF ছবি আপলোড করা যাবে।'
        )
      );
      return;
    }
    cb(null, true);
  },
});

type RawMulterHandler = (
  req: Request,
  res: Response,
  callback: (err?: unknown) => void
) => void;

function wrapMulter(handler: RawMulterHandler, expectedField: string) {
  return (req: Request, res: Response, next: NextFunction): void => {
    handler(req, res, (err?: unknown) => {
      if (!err) {
        next();
        return;
      }

      if (err instanceof HttpError) {
        res.status(err.statusCode).json({ message: err.message });
        return;
      }

      if (err instanceof MulterError) {
        if (err.code === 'LIMIT_FILE_SIZE') {
          res.status(413).json({
            message: 'প্রতিটি ছবির সাইজ সর্বোচ্চ 5 MB হতে পারবে।',
          });
          return;
        }
        if (err.code === 'LIMIT_FILE_COUNT') {
          res.status(400).json({
            message: `একবারে সর্বোচ্চ ${MAX_BATCH_FILES}টি ছবি আপলোড করা যাবে।`,
          });
          return;
        }
        if (err.code === 'LIMIT_UNEXPECTED_FILE') {
          res.status(400).json({
            message: `সঠিক ফিল্ড নাম ব্যবহার করুন: "${expectedField}"।`,
          });
          return;
        }
        res.status(400).json({ message: `ফাইল আপলোড ত্রুটি: ${err.message}` });
        return;
      }

      console.error('Multer আপলোড সমস্যা:', err);
      res.status(400).json({ message: 'ছবি গ্রহণ করা যায়নি।' });
    });
  };
}

function validateFileBuffers(files: Express.Multer.File[]): string | null {
  for (const file of files) {
    if (!file.buffer || file.buffer.length === 0) {
      return `"${file.originalname}" ফাইলটি খালি।`;
    }
    const detectedFormat = detectImageFormatFromBuffer(file.buffer);
    if (!detectedFormat) {
      return `"${file.originalname}" একটি বৈধ JPG, PNG, WebP বা GIF ছবি নয়।`;
    }
  }
  return null;
}

async function cleanupCloudinaryUploads(publicIds: string[]): Promise<void> {
  if (publicIds.length === 0) return;

  const settled = await Promise.allSettled(
    publicIds.map((publicId) => deleteImageFromCloudinary(publicId))
  );

  settled.forEach((entry, index) => {
    if (entry.status === 'rejected') {
      console.error(
        `Cloudinary রোলব্যাক ডিলিট ব্যর্থ (${publicIds[index]}):`,
        entry.reason
      );
    }
  });
}

async function uploadBatchWithRollback(
  files: Express.Multer.File[],
  folderKey: ReturnType<typeof resolveUploadFolderKey>
): Promise<CloudinaryUploadResult[]> {
  const results: CloudinaryUploadResult[] = [];

  try {
    for (const file of files) {
      const uploaded = await uploadImageBufferToCloudinary(
        file.buffer,
        folderKey
      );
      results.push(uploaded);
    }
    return results;
  } catch (error) {
    await cleanupCloudinaryUploads(results.map((item) => item.publicId));
    throw error;
  }
}

function ensureCloudinaryReady(res: Response): boolean {
  if (!isCloudinaryConfigured()) {
    res.status(500).json({
      message:
        'সার্ভারে Cloudinary কনফিগার করা হয়নি। server/.env ফাইলে Cloudinary কী-গুলো সেট করুন।',
    });
    return false;
  }
  return true;
}

// ১. একক ছবি আপলোড (Category, Brand, Variant বা প্রোডাক্ট তৈরির আগে ব্যবহারের জন্য)
// POST /api/uploads/image
router.post(
  '/image',
  requireRoles(...PRODUCT_EDIT_ROLES),
  wrapMulter(uploadMiddleware.single('image'), 'image'),
  async (req: Request, res: Response): Promise<void> => {
    const actor = (req as AuthenticatedRequest).user;
    if (!actor) {
      res.status(401).json({ message: 'অ্যাডমিন লগইন প্রয়োজন।' });
      return;
    }

    if (!ensureCloudinaryReady(res)) return;

    const file = req.file;
    if (!file) {
      res.status(400).json({ message: 'আপলোডের জন্য একটি ছবি নির্বাচন করুন।' });
      return;
    }

    const validationError = validateFileBuffers([file]);
    if (validationError) {
      res.status(400).json({ message: validationError });
      return;
    }

    const folderKey = resolveUploadFolderKey(req.body?.folder);

    try {
      const uploaded = await uploadImageBufferToCloudinary(
        file.buffer,
        folderKey
      );

      try {
        await writeAuditLog({
          actor,
          action: 'IMAGE_UPLOADED',
          targetType: 'Media',
          targetId: uploaded.publicId,
          details: {
            folder: folderKey,
            url: uploaded.url,
            format: uploaded.format,
            bytes: uploaded.bytes,
            originalName: file.originalname,
          },
        });
      } catch (logError) {
        console.error('ছবি আপলোডের অডিট লগ লিখতে সমস্যা:', logError);
      }

      res.status(201).json({
        message: 'ছবি সফলভাবে আপলোড হয়েছে।',
        data: uploaded,
      });
    } catch (error) {
      console.error('Cloudinary একক আপলোড সমস্যা:', error);
      res.status(502).json({
        message:
          error instanceof Error
            ? error.message
            : 'Cloudinary-তে ছবি আপলোড করা যায়নি।',
      });
    }
  }
);

// ২. একাধিক ছবি একসাথে আপলোড (সর্বোচ্চ ৫টি)
// POST /api/uploads/images
router.post(
  '/images',
  requireRoles(...PRODUCT_EDIT_ROLES),
  wrapMulter(uploadMiddleware.array('images', MAX_BATCH_FILES), 'images'),
  async (req: Request, res: Response): Promise<void> => {
    const actor = (req as AuthenticatedRequest).user;
    if (!actor) {
      res.status(401).json({ message: 'অ্যাডমিন লগইন প্রয়োজন।' });
      return;
    }

    if (!ensureCloudinaryReady(res)) return;

    const files = Array.isArray(req.files) ? req.files : [];
    if (files.length === 0) {
      res.status(400).json({ message: 'কমপক্ষে একটি ছবি নির্বাচন করুন।' });
      return;
    }

    const validationError = validateFileBuffers(files);
    if (validationError) {
      res.status(400).json({ message: validationError });
      return;
    }

    const folderKey = resolveUploadFolderKey(req.body?.folder);

    try {
      const uploadedList = await uploadBatchWithRollback(files, folderKey);

      try {
        await writeAuditLog({
          actor,
          action: 'IMAGE_BATCH_UPLOADED',
          targetType: 'Media',
          targetId: folderKey,
          details: {
            folder: folderKey,
            count: uploadedList.length,
            publicIds: uploadedList.map((item) => item.publicId),
          },
        });
      } catch (logError) {
        console.error('ব্যাচ আপলোড অডিট লগ লিখতে সমস্যা:', logError);
      }

      res.status(201).json({
        message: `${uploadedList.length}টি ছবি সফলভাবে আপলোড হয়েছে।`,
        count: uploadedList.length,
        data: uploadedList,
      });
    } catch (error) {
      console.error('Cloudinary ব্যাচ আপলোড সমস্যা:', error);
      res.status(502).json({
        message:
          error instanceof Error
            ? error.message
            : 'ছবিগুলো Cloudinary-তে আপলোড করা যায়নি।',
      });
    }
  }
);

// ৩. নির্দিষ্ট প্রোডাক্টে সরাসরি ১–৫টি ছবি আপলোড ও ডাটাবেসে যুক্ত করা
// POST /api/uploads/products/:productId/images
router.post(
  '/products/:productId/images',
  requireRoles(...PRODUCT_EDIT_ROLES),
  wrapMulter(uploadMiddleware.array('images', MAX_BATCH_FILES), 'images'),
  async (req: Request, res: Response): Promise<void> => {
    const actor = (req as AuthenticatedRequest).user;
    if (!actor) {
      res.status(401).json({ message: 'অ্যাডমিন লগইন প্রয়োজন।' });
      return;
    }

    if (!ensureCloudinaryReady(res)) return;

    const productId = parsePositiveInt(req.params.productId);
    if (!productId) {
      res.status(400).json({ message: 'সঠিক প্রোডাক্ট ID দিন।' });
      return;
    }

    const files = Array.isArray(req.files) ? req.files : [];
    if (files.length === 0) {
      res.status(400).json({ message: 'কমপক্ষে একটি ছবি নির্বাচন করুন।' });
      return;
    }

    const validationError = validateFileBuffers(files);
    if (validationError) {
      res.status(400).json({ message: validationError });
      return;
    }

    const customAlt =
      typeof req.body?.alt === 'string' ? req.body.alt.trim().slice(0, 160) : '';

    // আপলোডের আগে প্রোডাক্ট ও গ্যালারি সীমা যাচাই
    let productName = '';
    try {
      const existingProduct = await prisma.product.findUnique({
        where: { id: productId },
        select: {
          id: true,
          name: true,
          _count: {
            select: { images: true },
          },
        },
      });

      if (!existingProduct) {
        res.status(404).json({ message: 'প্রোডাক্টটি পাওয়া যায়নি।' });
        return;
      }

      if (existingProduct._count.images + files.length > MAX_PRODUCT_IMAGES) {
        res.status(409).json({
          message: `একটি প্রোডাক্টে সর্বোচ্চ ${MAX_PRODUCT_IMAGES}টি ছবি রাখা যাবে (বর্তমানে আছে: ${existingProduct._count.images}টি)।`,
        });
        return;
      }

      productName = existingProduct.name;
    } catch (error) {
      console.error('প্রোডাক্ট যাচাই করতে সমস্যা:', error);
      res.status(500).json({ message: 'প্রোডাক্টের তথ্য যাচাই করা যায়নি।' });
      return;
    }

    let uploadedList: CloudinaryUploadResult[] = [];
    try {
      uploadedList = await uploadBatchWithRollback(files, 'products');
    } catch (error) {
      console.error('প্রোডাক্ট ছবি Cloudinary আপলোড সমস্যা:', error);
      res.status(502).json({
        message:
          error instanceof Error
            ? error.message
            : 'Cloudinary-তে ছবি আপলোড করা যায়নি।',
      });
      return;
    }

    try {
      const result = await prisma.$transaction(
        async (tx) => {
          const currentProduct = await tx.product.findUnique({
            where: { id: productId },
            select: {
              id: true,
              name: true,
              image: true,
              images: {
                select: {
                  id: true,
                  isPrimary: true,
                  sortOrder: true,
                },
              },
            },
          });

          if (!currentProduct) {
            throw new HttpError(404, 'প্রোডাক্টটি পাওয়া যায়নি।');
          }

          if (
            currentProduct.images.length + uploadedList.length >
            MAX_PRODUCT_IMAGES
          ) {
            throw new HttpError(
              409,
              `একটি প্রোডাক্টে সর্বোচ্চ ${MAX_PRODUCT_IMAGES}টি ছবি রাখা যাবে।`
            );
          }

          const hasPrimary = currentProduct.images.some((img) => img.isPrimary);
          const maxSortOrder = currentProduct.images.reduce(
            (max, img) => (img.sortOrder > max ? img.sortOrder : max),
            -1
          );

          const createdImages = [];
          for (let index = 0; index < uploadedList.length; index += 1) {
            const uploaded = uploadedList[index];
            const makePrimary = !hasPrimary && index === 0;

            const created = await tx.productImage.create({
              data: {
                productId,
                url: uploaded.url,
                publicId: uploaded.publicId,
                provider: uploaded.provider,
                alt: customAlt || currentProduct.name,
                isPrimary: makePrimary,
                sortOrder: maxSortOrder + 1 + index,
              },
            });
            createdImages.push(created);
          }

          let syncedProductImage = currentProduct.image;
          if (!hasPrimary && createdImages.length > 0) {
            syncedProductImage = createdImages[0].url;
            await tx.product.update({
              where: { id: productId },
              data: { image: syncedProductImage },
            });
          }

          await writeAuditLog(
            {
              actor,
              action: 'PRODUCT_IMAGE_ADDED',
              targetType: 'Product',
              targetId: productId,
              details: {
                productName: productName || currentProduct.name,
                addedCount: createdImages.length,
                imageIds: createdImages.map((img) => img.id),
                publicIds: createdImages.map((img) => img.publicId),
                syncedProductImage: !hasPrimary,
              },
            },
            tx
          );

          return { createdImages, productImage: syncedProductImage };
        },
        { maxWait: 5000, timeout: 15000 }
      );

      res.status(201).json({
        message: `${result.createdImages.length}টি ছবি প্রোডাক্টে যুক্ত হয়েছে।`,
        count: result.createdImages.length,
        data: result.createdImages,
        productImage: result.productImage,
      });
    } catch (error) {
      // ডাটাবেসে সেভ না হলে Cloudinary থেকে সদ্য আপলোড করা ছবিগুলো মুছে ফেলা
      await cleanupCloudinaryUploads(uploadedList.map((item) => item.publicId));

      if (error instanceof HttpError) {
        res.status(error.statusCode).json({ message: error.message });
        return;
      }

      console.error('প্রোডাক্ট ছবি ডাটাবেসে সেভ করতে সমস্যা:', error);
      res
        .status(500)
        .json({ message: 'ছবি আপলোড হলেও প্রোডাক্টে সেভ করা যায়নি।' });
    }
  }
);

// ৪. প্রোডাক্টের প্রাইমারি ছবি পরিবর্তন করা
// PATCH /api/uploads/products/:productId/images/:imageId/primary
router.patch(
  '/products/:productId/images/:imageId/primary',
  requireRoles(...PRODUCT_EDIT_ROLES),
  async (req: Request, res: Response): Promise<void> => {
    const actor = (req as AuthenticatedRequest).user;
    if (!actor) {
      res.status(401).json({ message: 'অ্যাডমিন লগইন প্রয়োজন।' });
      return;
    }

    const productId = parsePositiveInt(req.params.productId);
    const imageId = parsePositiveInt(req.params.imageId);
    if (!productId || !imageId) {
      res.status(400).json({ message: 'সঠিক প্রোডাক্ট ও ইমেজ ID দিন।' });
      return;
    }

    try {
      const updatedImage = await prisma.$transaction(
        async (tx) => {
          const target = await tx.productImage.findFirst({
            where: { id: imageId, productId },
            include: {
              product: {
                select: { name: true },
              },
            },
          });

          if (!target) {
            throw new HttpError(404, 'প্রোডাক্টের এই ছবিটি পাওয়া যায়নি।');
          }

          await tx.productImage.updateMany({
            where: { productId },
            data: { isPrimary: false },
          });

          const primary = await tx.productImage.update({
            where: { id: imageId },
            data: { isPrimary: true },
          });

          await tx.product.update({
            where: { id: productId },
            data: { image: primary.url },
          });

          await writeAuditLog(
            {
              actor,
              action: 'PRODUCT_PRIMARY_IMAGE_UPDATED',
              targetType: 'Product',
              targetId: productId,
              details: {
                productName: target.product.name,
                imageId: primary.id,
                url: primary.url,
              },
            },
            tx
          );

          return primary;
        },
        { maxWait: 5000, timeout: 15000 }
      );

      res.status(200).json({
        message: 'প্রাইমারি ছবি সফলভাবে পরিবর্তন হয়েছে।',
        data: updatedImage,
      });
    } catch (error) {
      if (error instanceof HttpError) {
        res.status(error.statusCode).json({ message: error.message });
        return;
      }

      console.error('প্রাইমারি ছবি আপডেট করতে সমস্যা:', error);
      res.status(500).json({ message: 'প্রাইমারি ছবি আপডেট করা যায়নি।' });
    }
  }
);

// ৫. প্রোডাক্টের একটি ছবি ডিলিট করা (শুধু SUPER_ADMIN ও ADMIN)
// DELETE /api/uploads/products/:productId/images/:imageId
router.delete(
  '/products/:productId/images/:imageId',
  requireRoles(...PRODUCT_DELETE_ROLES),
  async (req: Request, res: Response): Promise<void> => {
    const actor = (req as AuthenticatedRequest).user;
    if (!actor) {
      res.status(401).json({ message: 'অ্যাডমিন লগইন প্রয়োজন।' });
      return;
    }

    const productId = parsePositiveInt(req.params.productId);
    const imageId = parsePositiveInt(req.params.imageId);
    if (!productId || !imageId) {
      res.status(400).json({ message: 'সঠিক প্রোডাক্ট ও ইমেজ ID দিন।' });
      return;
    }

    try {
      const outcome = await prisma.$transaction(
        async (tx) => {
          const target = await tx.productImage.findFirst({
            where: { id: imageId, productId },
            include: {
              product: {
                select: { name: true },
              },
            },
          });

          if (!target) {
            throw new HttpError(404, 'প্রোডাক্টের এই ছবিটি পাওয়া যায়নি।');
          }

          await tx.productImage.delete({
            where: { id: imageId },
          });

          let newPrimaryImage = null;
          let syncedProductImage: string | null = null;

          if (target.isPrimary) {
            const nextImage = await tx.productImage.findFirst({
              where: { productId },
              orderBy: [
                { isPrimary: 'desc' },
                { sortOrder: 'asc' },
                { id: 'asc' },
              ],
            });

            if (nextImage) {
              newPrimaryImage = await tx.productImage.update({
                where: { id: nextImage.id },
                data: { isPrimary: true },
              });
              syncedProductImage = newPrimaryImage.url;
            } else {
              syncedProductImage = DEFAULT_IMAGE;
            }

            await tx.product.update({
              where: { id: productId },
              data: { image: syncedProductImage },
            });
          }

          await writeAuditLog(
            {
              actor,
              action: 'PRODUCT_IMAGE_DELETED',
              targetType: 'Product',
              targetId: productId,
              details: {
                productName: target.product.name,
                imageId: target.id,
                url: target.url,
                publicId: target.publicId,
                wasPrimary: target.isPrimary,
                promotedImageId: newPrimaryImage?.id ?? null,
              },
            },
            tx
          );

          return {
            deletedImage: target,
            newPrimaryImage,
            syncedProductImage,
          };
        },
        { maxWait: 5000, timeout: 15000 }
      );

      let cloudinaryDeleted = false;
      if (
        outcome.deletedImage.provider === 'cloudinary' &&
        outcome.deletedImage.publicId &&
        isAllowedPublicId(outcome.deletedImage.publicId) &&
        isCloudinaryConfigured()
      ) {
        try {
          const destroyResult = await deleteImageFromCloudinary(
            outcome.deletedImage.publicId
          );
          cloudinaryDeleted = destroyResult.deleted || destroyResult.notFound;
        } catch (cloudError) {
          console.error(
            `Cloudinary থেকে ছবি মুছতে সমস্যা (${outcome.deletedImage.publicId}):`,
            cloudError
          );
        }
      }

      res.status(200).json({
        message: 'ছবি সফলভাবে মুছে ফেলা হয়েছে।',
        data: {
          deletedImageId: outcome.deletedImage.id,
          newPrimaryImage: outcome.newPrimaryImage,
          syncedProductImage: outcome.syncedProductImage,
          cloudinaryDeleted,
        },
      });
    } catch (error) {
      if (error instanceof HttpError) {
        res.status(error.statusCode).json({ message: error.message });
        return;
      }

      console.error('প্রোডাক্ট ছবি ডিলিট করতে সমস্যা:', error);
      res.status(500).json({ message: 'ছবিটি মুছে ফেলা যায়নি।' });
    }
  }
);

// ৬. কোনো প্রোডাক্টের সাথে যুক্ত না থাকা ছবি publicId দিয়ে মুছে ফেলা (শুধু SUPER_ADMIN ও ADMIN)
// DELETE /api/uploads/image  (Body: { "publicId": "amar-bazar/products/..." })
router.delete(
  '/image',
  requireRoles(...PRODUCT_DELETE_ROLES),
  async (req: Request, res: Response): Promise<void> => {
    const actor = (req as AuthenticatedRequest).user;
    if (!actor) {
      res.status(401).json({ message: 'অ্যাডমিন লগইন প্রয়োজন।' });
      return;
    }

    if (!ensureCloudinaryReady(res)) return;

    const publicId =
      typeof req.body?.publicId === 'string' ? req.body.publicId.trim() : '';

    if (!publicId || !isAllowedPublicId(publicId)) {
      res.status(400).json({
        message: 'সঠিক এবং অনুমোদিত Cloudinary publicId দিন।',
      });
      return;
    }

    try {
      const linkedImage = await prisma.productImage.findFirst({
        where: { publicId },
        select: { id: true, productId: true },
      });

      if (linkedImage) {
        res.status(409).json({
          message: `এই ছবিটি প্রোডাক্ট #${linkedImage.productId}-এর সাথে যুক্ত আছে। সরাসরি ডিলিট না করে /api/uploads/products/${linkedImage.productId}/images/${linkedImage.id} দিয়ে মুছুন।`,
        });
        return;
      }

      const result = await deleteImageFromCloudinary(publicId);

      if (!result.deleted && !result.notFound) {
        res.status(502).json({
          message: `Cloudinary থেকে ছবি মুছা যায়নি (status: ${result.rawResult})।`,
        });
        return;
      }

      try {
        await writeAuditLog({
          actor,
          action: 'IMAGE_DELETED',
          targetType: 'Media',
          targetId: publicId,
          details: {
            publicId,
            cloudinaryResult: result.rawResult,
          },
        });
      } catch (logError) {
        console.error('ছবি ডিলিটের অডিট লগ লিখতে সমস্যা:', logError);
      }

      res.status(200).json({
        message: result.notFound
          ? 'ছবিটি Cloudinary-তে আগে থেকেই ছিল না।'
          : 'ছবিটি Cloudinary থেকে সফলভাবে মুছে ফেলা হয়েছে।',
        data: {
          publicId,
          deleted: result.deleted,
          notFound: result.notFound,
        },
      });
    } catch (error) {
      console.error('Cloudinary ছবি ডিলিট সমস্যা:', error);
      res.status(502).json({ message: 'ছবিটি Cloudinary থেকে মুছা যায়নি।' });
    }
  }
);

export default router;
