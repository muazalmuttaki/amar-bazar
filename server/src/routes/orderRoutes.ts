import { Router, Request, Response } from 'express';
import { randomUUID } from 'crypto';
import { OrderStatus, Prisma } from '@prisma/client';
import { prisma } from '../lib/prisma';
import { writeAuditLog } from '../lib/auditLog';
import {
  AuthenticatedRequest,
  ORDER_MANAGE_ROLES,
  ORDER_READ_ROLES,
  requireRoles,
} from '../middleware/auth';

const router = Router();
const DELIVERY_FEE = 60;
const MAX_PG_INT = 2_147_483_647;

class HttpError extends Error {
  statusCode: number;

  constructor(statusCode: number, message: string) {
    super(message);
    this.statusCode = statusCode;
  }
}

type OrderWithItems = Prisma.OrderGetPayload<{
  include: { items: true };
}>;

interface AggregatedOrderLine {
  productId: number;
  variantId: number | null;
  quantity: number;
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

function buildVariantLabel(size: string, color: string): string {
  return [size.trim(), color.trim()].filter(Boolean).join(' / ');
}

async function syncProductStockFromActiveVariants(
  tx: Prisma.TransactionClient,
  productId: number
): Promise<void> {
  const variants = await tx.productVariant.findMany({
    where: { productId },
    select: { stock: true, isActive: true },
  });

  if (variants.length === 0) {
    await tx.product.updateMany({
      where: { id: productId },
      data: { hasVariants: false },
    });
    return;
  }

  const activeTotalStock = variants
    .filter((variant) => variant.isActive)
    .reduce((sum, variant) => sum + variant.stock, 0);

  await tx.product.updateMany({
    where: { id: productId },
    data: {
      hasVariants: true,
      stock: activeTotalStock,
    },
  });
}

function formatOrder(order: OrderWithItems) {
  return {
    id: order.id,
    orderNumber: order.orderNumber,
    customer: {
      name: order.customerName,
      phone: order.customerPhone,
      address: order.customerAddress,
      note: order.customerNote,
    },
    items: order.items.map((item) => ({
      productId: item.productId,
      variantId: item.variantId,
      name: item.name,
      variantLabel: item.variantLabel,
      sku: item.sku,
      price: item.price,
      quantity: item.quantity,
      lineTotal: item.lineTotal,
    })),
    subtotal: order.subtotal,
    deliveryFee: order.deliveryFee,
    total: order.total,
    paymentMethod: order.paymentMethod,
    status: order.status,
    createdAt: order.createdAt.toISOString(),
    updatedAt: order.updatedAt.toISOString(),
  };
}

// ১. নতুন ক্যাশ-অন-ডেলিভারি অর্ডার তৈরি করা (ক্রেতাদের জন্য খোলা)
// POST /api/orders
router.post('/', async (req: Request, res: Response): Promise<void> => {
  const { customer, items } = req.body ?? {};

  const name = typeof customer?.name === 'string' ? customer.name.trim() : '';
  const rawPhone =
    typeof customer?.phone === 'string' ? customer.phone.trim() : '';
  const address =
    typeof customer?.address === 'string' ? customer.address.trim() : '';
  const note = typeof customer?.note === 'string' ? customer.note.trim() : '';

  if (name.length < 2) {
    res.status(400).json({ message: 'সঠিক নাম লিখুন (কমপক্ষে ২ অক্ষর)।' });
    return;
  }

  const cleanedPhone = rawPhone.replace(/[\s-]/g, '');
  if (!/^\+?\d{10,15}$/.test(cleanedPhone)) {
    res
      .status(400)
      .json({ message: 'সঠিক মোবাইল নম্বর দিন (যেমন: 017XXXXXXXX)।' });
    return;
  }

  if (address.length < 8) {
    res.status(400).json({ message: 'সম্পূর্ণ ডেলিভারি ঠিকানা লিখুন।' });
    return;
  }

  if (!Array.isArray(items) || items.length === 0) {
    res
      .status(400)
      .json({ message: 'অর্ডারের জন্য অন্তত একটি প্রোডাক্ট নির্বাচন করুন।' });
    return;
  }

  // একই (productId, variantId) একাধিকবার এলে পরিমাণ একত্র করে নেওয়া
  const lineMap = new Map<string, AggregatedOrderLine>();

  for (const rawItem of items) {
    const productId = parsePositiveInt(rawItem?.productId);
    const quantity = parsePositiveInt(rawItem?.quantity);

    if (!productId) {
      res.status(400).json({ message: 'অর্ডারের একটি প্রোডাক্ট ID সঠিক নয়।' });
      return;
    }

    if (!quantity) {
      res.status(400).json({
        message: 'প্রোডাক্টের পরিমাণ অবশ্যই পূর্ণ সংখ্যা (কমপক্ষে ১) হতে হবে।',
      });
      return;
    }

    const rawVariantId = rawItem?.variantId;
    const hasVariantId =
      rawVariantId !== undefined &&
      rawVariantId !== null &&
      !(typeof rawVariantId === 'string' && rawVariantId.trim() === '');

    let variantId: number | null = null;
    if (hasVariantId) {
      const parsedVariantId = parsePositiveInt(rawVariantId);
      if (!parsedVariantId) {
        res
          .status(400)
          .json({ message: 'অর্ডারের একটি ভ্যারিয়েন্ট ID সঠিক নয়।' });
        return;
      }
      variantId = parsedVariantId;
    }

    const key = `${productId}:${variantId ?? 'none'}`;
    const existingLine = lineMap.get(key);

    if (existingLine) {
      const nextQty = existingLine.quantity + quantity;
      if (!Number.isSafeInteger(nextQty) || nextQty > MAX_PG_INT) {
        res.status(400).json({ message: 'প্রোডাক্টের পরিমাণ সীমা অতিক্রম করেছে।' });
        return;
      }
      existingLine.quantity = nextQty;
    } else {
      lineMap.set(key, { productId, variantId, quantity });
    }
  }

  // ডেডলক এড়াতে (productId, variantId) ছোট থেকে বড় ক্রমে সাজিয়ে নেওয়া
  const sortedLines = [...lineMap.values()].sort((a, b) => {
    if (a.productId !== b.productId) return a.productId - b.productId;
    return (a.variantId ?? 0) - (b.variantId ?? 0);
  });

  try {
    const createdOrder = await prisma.$transaction(
      async (tx) => {
        const verifiedItems: Array<{
          productId: number;
          variantId: number | null;
          name: string;
          variantLabel: string;
          sku: string | null;
          price: number;
          quantity: number;
          lineTotal: number;
        }> = [];

        const variantProductIdsToSync = new Set<number>();

        for (const line of sortedLines) {
          const { productId, variantId, quantity } = line;

          const product = await tx.product.findUnique({
            where: { id: productId },
          });

          if (!product) {
            throw new HttpError(404, `প্রোডাক্ট #${productId} পাওয়া যায়নি।`);
          }

          if (!product.isActive) {
            throw new HttpError(
              409,
              `"${product.name}" প্রোডাক্টটি বর্তমানে বিক্রির জন্য উপলব্ধ নয়।`
            );
          }

          if (product.hasVariants) {
            if (variantId === null) {
              throw new HttpError(
                400,
                `"${product.name}" প্রোডাক্টটি অর্ডার করতে একটি ভ্যারিয়েন্ট (সাইজ/রঙ) নির্বাচন করুন।`
              );
            }

            const variant = await tx.productVariant.findFirst({
              where: { id: variantId, productId },
            });

            if (!variant) {
              throw new HttpError(
                404,
                `"${product.name}" প্রোডাক্টের নির্বাচিত ভ্যারিয়েন্টটি পাওয়া যায়নি।`
              );
            }

            const variantLabel = buildVariantLabel(variant.size, variant.color);
            const displayLabel = variantLabel || variant.sku;

            if (!variant.isActive) {
              throw new HttpError(
                409,
                `"${product.name}" (${displayLabel}) ভ্যারিয়েন্টটি বর্তমানে বিক্রির জন্য উপলব্ধ নয়।`
              );
            }

            // স্টক যথেষ্ট ও সক্রিয় থাকলে কেবল তখনই একই ধাপে ভ্যারিয়েন্ট স্টক কমানো
            const updatedVariant = await tx.productVariant.updateMany({
              where: {
                id: variant.id,
                productId,
                isActive: true,
                stock: { gte: quantity },
              },
              data: {
                stock: { decrement: quantity },
              },
            });

            if (updatedVariant.count === 0) {
              const latest = await tx.productVariant.findUnique({
                where: { id: variant.id },
                select: { stock: true, isActive: true },
              });

              if (!latest || !latest.isActive) {
                throw new HttpError(
                  409,
                  `"${product.name}" (${displayLabel}) ভ্যারিয়েন্টটি বর্তমানে বিক্রির জন্য উপলব্ধ নয়।`
                );
              }

              throw new HttpError(
                409,
                `"${product.name}" (${displayLabel}) ভ্যারিয়েন্টটির পর্যাপ্ত স্টক নেই (উপলব্ধ: ${latest.stock}টি)।`
              );
            }

            variantProductIdsToSync.add(product.id);

            const unitPrice = variant.priceOverride ?? product.price;
            const lineTotal = unitPrice * quantity;
            if (!Number.isSafeInteger(lineTotal) || lineTotal > MAX_PG_INT) {
              throw new HttpError(400, 'অর্ডারের হিসাব সীমা অতিক্রম করেছে।');
            }

            verifiedItems.push({
              productId: product.id,
              variantId: variant.id,
              name: product.name,
              variantLabel,
              sku: variant.sku,
              price: unitPrice,
              quantity,
              lineTotal,
            });
            continue;
          }

          // ভ্যারিয়েন্ট ছাড়া সাধারণ প্রোডাক্ট
          if (variantId !== null) {
            throw new HttpError(
              400,
              `"${product.name}" প্রোডাক্টে কোনো ভ্যারিয়েন্ট নেই।`
            );
          }

          const updatedProduct = await tx.product.updateMany({
            where: {
              id: productId,
              hasVariants: false,
              isActive: true,
              stock: { gte: quantity },
            },
            data: {
              stock: { decrement: quantity },
            },
          });

          if (updatedProduct.count === 0) {
            const latest = await tx.product.findUnique({
              where: { id: productId },
              select: { stock: true, isActive: true, hasVariants: true },
            });

            if (!latest || !latest.isActive) {
              throw new HttpError(
                409,
                `"${product.name}" প্রোডাক্টটি বর্তমানে বিক্রির জন্য উপলব্ধ নয়।`
              );
            }

            if (latest.hasVariants) {
              throw new HttpError(
                409,
                `"${product.name}" প্রোডাক্টে ভ্যারিয়েন্ট যুক্ত হয়েছে। পেজ রিলোড করে আবার চেষ্টা করুন।`
              );
            }

            throw new HttpError(
              409,
              `"${product.name}" প্রোডাক্টটির পর্যাপ্ত স্টক নেই (উপলব্ধ: ${latest.stock}টি)।`
            );
          }

          const lineTotal = product.price * quantity;
          if (!Number.isSafeInteger(lineTotal) || lineTotal > MAX_PG_INT) {
            throw new HttpError(400, 'অর্ডারের হিসাব সীমা অতিক্রম করেছে।');
          }

          verifiedItems.push({
            productId: product.id,
            variantId: null,
            name: product.name,
            variantLabel: '',
            sku: null,
            price: product.price,
            quantity,
            lineTotal,
          });
        }

        // ভ্যারিয়েন্টযুক্ত প্রোডাক্টগুলোর মোট স্টক সক্রিয় ভ্যারিয়েন্টের সাথে সিঙ্ক করা
        const sortedSyncProductIds = [...variantProductIdsToSync].sort(
          (a, b) => a - b
        );
        for (const productId of sortedSyncProductIds) {
          await syncProductStockFromActiveVariants(tx, productId);
        }

        const subtotal = verifiedItems.reduce(
          (sum, item) => sum + item.lineTotal,
          0
        );
        const total = subtotal + DELIVERY_FEE;

        if (
          !Number.isSafeInteger(subtotal) ||
          !Number.isSafeInteger(total) ||
          total > MAX_PG_INT
        ) {
          throw new HttpError(400, 'অর্ডারের মোট মূল্য সীমা অতিক্রম করেছে।');
        }

        const draftOrder = await tx.order.create({
          data: {
            orderNumber: `TEMP-${randomUUID()}`,
            customerName: name,
            customerPhone: cleanedPhone,
            customerAddress: address,
            customerNote: note,
            subtotal,
            deliveryFee: DELIVERY_FEE,
            total,
            paymentMethod: 'cash_on_delivery',
            status: 'pending',
            items: {
              createMany: {
                data: verifiedItems,
              },
            },
          },
        });

        return tx.order.update({
          where: { id: draftOrder.id },
          data: {
            orderNumber: `ORD-${String(draftOrder.id).padStart(4, '0')}`,
          },
          include: {
            items: {
              orderBy: { id: 'asc' },
            },
          },
        });
      },
      { maxWait: 5000, timeout: 15000 }
    );

    res.status(201).json({
      message: 'আপনার অর্ডারটি সফলভাবে সম্পন্ন হয়েছে।',
      data: formatOrder(createdOrder),
    });
  } catch (error) {
    if (error instanceof HttpError) {
      res.status(error.statusCode).json({ message: error.message });
      return;
    }

    console.error('অর্ডার তৈরি করতে সমস্যা:', error);
    res.status(500).json({ message: 'অর্ডারটি সেভ করা যায়নি।' });
  }
});

// ২. সব অর্ডার দেখা (SUPER_ADMIN, ADMIN, ORDER_MANAGER, SUPPORT)
// GET /api/orders
router.get(
  '/',
  requireRoles(...ORDER_READ_ROLES),
  async (_req: Request, res: Response): Promise<void> => {
    try {
      const orders = await prisma.order.findMany({
        include: {
          items: {
            orderBy: { id: 'asc' },
          },
        },
        orderBy: { id: 'desc' },
      });

      res.status(200).json({
        count: orders.length,
        data: orders.map(formatOrder),
      });
    } catch (error) {
      console.error('অর্ডার তালিকা আনতে সমস্যা:', error);
      res.status(500).json({ message: 'সার্ভার থেকে অর্ডার আনা যায়নি।' });
    }
  }
);

// ৩. নির্দিষ্ট একটি অর্ডার দেখা (SUPER_ADMIN, ADMIN, ORDER_MANAGER, SUPPORT)
// GET /api/orders/:id
router.get(
  '/:id',
  requireRoles(...ORDER_READ_ROLES),
  async (req: Request, res: Response): Promise<void> => {
    const id = parsePositiveInt(req.params.id);

    if (!id) {
      res.status(400).json({ message: 'সঠিক অর্ডার ID দিন।' });
      return;
    }

    try {
      const order = await prisma.order.findUnique({
        where: { id },
        include: {
          items: {
            orderBy: { id: 'asc' },
          },
        },
      });

      if (!order) {
        res.status(404).json({ message: 'অর্ডারটি পাওয়া যায়নি।' });
        return;
      }

      res.status(200).json({ data: formatOrder(order) });
    } catch (error) {
      console.error('অর্ডার আনতে সমস্যা:', error);
      res.status(500).json({ message: 'অর্ডারের তথ্য আনতে সমস্যা হয়েছে।' });
    }
  }
);

const VALID_ORDER_STATUSES = Object.values(OrderStatus) as OrderStatus[];

function isValidOrderStatus(value: unknown): value is OrderStatus {
  return (
    typeof value === 'string' &&
    VALID_ORDER_STATUSES.includes(value as OrderStatus)
  );
}

// ৪. অর্ডারের স্ট্যাটাস আপডেট করা (SUPER_ADMIN, ADMIN, ORDER_MANAGER)
// PATCH /api/orders/:id/status
router.patch(
  '/:id/status',
  requireRoles(...ORDER_MANAGE_ROLES),
  async (req: Request, res: Response): Promise<void> => {
    const actor = (req as AuthenticatedRequest).user;
    if (!actor) {
      res.status(401).json({ message: 'অ্যাডমিন লগইন প্রয়োজন।' });
      return;
    }

    const id = parsePositiveInt(req.params.id);

    if (!id) {
      res.status(400).json({ message: 'সঠিক অর্ডার ID দিন।' });
      return;
    }

    const rawStatus =
      typeof req.body?.status === 'string'
        ? req.body.status.trim().toLowerCase()
        : '';

    if (!isValidOrderStatus(rawStatus)) {
      res.status(400).json({
        message:
          'সঠিক স্ট্যাটাস দিন (pending, confirmed, shipped, delivered, cancelled)।',
      });
      return;
    }

    const nextStatus = rawStatus;

    try {
      const updatedOrder = await prisma.$transaction(
        async (tx) => {
          const existingOrder = await tx.order.findUnique({
            where: { id },
            include: {
              items: {
                orderBy: { id: 'asc' },
              },
            },
          });

          if (!existingOrder) {
            throw new HttpError(404, 'অর্ডারটি পাওয়া যায়নি।');
          }

          if (existingOrder.status === nextStatus) {
            return existingOrder;
          }

          if (existingOrder.status === OrderStatus.cancelled) {
            throw new HttpError(
              409,
              'বাতিল করা অর্ডারের স্ট্যাটাস আর পরিবর্তন করা যাবে না।'
            );
          }

          if (
            existingOrder.status === OrderStatus.delivered &&
            nextStatus === OrderStatus.cancelled
          ) {
            throw new HttpError(
              409,
              'ডেলিভারি হয়ে যাওয়া অর্ডার বাতিল করা যাবে না।'
            );
          }

          const statusUpdate = await tx.order.updateMany({
            where: {
              id,
              status: existingOrder.status,
            },
            data: { status: nextStatus },
          });

          if (statusUpdate.count === 0) {
            throw new HttpError(
              409,
              'অর্ডারের স্ট্যাটাস ইতিমধ্যে পরিবর্তন হয়েছে। পেজ রিলোড করে আবার চেষ্টা করুন।'
            );
          }

          // অর্ডার বাতিল হলে ভ্যারিয়েন্ট অথবা সাধারণ প্রোডাক্টের স্টক ফেরত দেওয়া
          const restocked = nextStatus === OrderStatus.cancelled;
          let restockedUnits = 0;
          const variantProductIdsToSync = new Set<number>();

          if (restocked) {
            const qtyByVariantId = new Map<number, number>();
            const variantToProductId = new Map<number, number | null>();
            const qtyByProductId = new Map<number, number>();

            for (const item of existingOrder.items) {
              if (item.variantId !== null) {
                qtyByVariantId.set(
                  item.variantId,
                  (qtyByVariantId.get(item.variantId) ?? 0) + item.quantity
                );
                variantToProductId.set(item.variantId, item.productId);
              } else if (item.productId !== null && item.sku === null) {
                qtyByProductId.set(
                  item.productId,
                  (qtyByProductId.get(item.productId) ?? 0) + item.quantity
                );
              }
            }

            const sortedVariantIds = [...qtyByVariantId.keys()].sort(
              (a, b) => a - b
            );
            for (const variantId of sortedVariantIds) {
              const qty = qtyByVariantId.get(variantId) ?? 0;
              if (qty <= 0) continue;

              const restoredVariant = await tx.productVariant.updateMany({
                where: { id: variantId },
                data: { stock: { increment: qty } },
              });

              if (restoredVariant.count > 0) {
                restockedUnits += qty;
                const linkedProductId = variantToProductId.get(variantId);
                if (linkedProductId !== null && linkedProductId !== undefined) {
                  variantProductIdsToSync.add(linkedProductId);
                }
              }
            }

            const sortedProductIds = [...qtyByProductId.keys()].sort(
              (a, b) => a - b
            );
            for (const productId of sortedProductIds) {
              const qty = qtyByProductId.get(productId) ?? 0;
              if (qty <= 0) continue;

              const restoredProduct = await tx.product.updateMany({
                where: { id: productId, hasVariants: false },
                data: { stock: { increment: qty } },
              });

              if (restoredProduct.count > 0) {
                restockedUnits += qty;
              }
            }

            const sortedSyncProductIds = [...variantProductIdsToSync].sort(
              (a, b) => a - b
            );
            for (const productId of sortedSyncProductIds) {
              await syncProductStockFromActiveVariants(tx, productId);
            }
          }

          const refreshed = await tx.order.findUnique({
            where: { id },
            include: {
              items: {
                orderBy: { id: 'asc' },
              },
            },
          });

          if (!refreshed) {
            throw new HttpError(404, 'অর্ডারটি পাওয়া যায়নি।');
          }

          const syncedProductIds = [...variantProductIdsToSync].sort(
            (a, b) => a - b
          );

          await writeAuditLog(
            {
              actor,
              action: 'ORDER_STATUS_UPDATED',
              targetType: 'Order',
              targetId: refreshed.orderNumber,
              details: {
                orderId: refreshed.id,
                orderNumber: refreshed.orderNumber,
                fromStatus: existingOrder.status,
                toStatus: nextStatus,
                restocked,
                restockedUnits,
                syncedProductIds,
              },
            },
            tx
          );

          return refreshed;
        },
        { maxWait: 5000, timeout: 15000 }
      );

      res.status(200).json({
        message: 'অর্ডারের স্ট্যাটাস সফলভাবে আপডেট হয়েছে।',
        data: formatOrder(updatedOrder),
      });
    } catch (error) {
      if (error instanceof HttpError) {
        res.status(error.statusCode).json({ message: error.message });
        return;
      }

      console.error('অর্ডারের স্ট্যাটাস আপডেট করতে সমস্যা:', error);
      res.status(500).json({ message: 'অর্ডারের স্ট্যাটাস আপডেট করা যায়নি।' });
    }
  }
);

export default router;
