import { Router, Request, Response } from 'express';
import { Prisma, UserRole } from '@prisma/client';
import { prisma } from '../lib/prisma';
import { hashPassword } from '../lib/password';
import { writeAuditLog } from '../lib/auditLog';
import {
  AUDIT_LOG_READ_ROLES,
  AuthenticatedRequest,
  STAFF_ROLES,
  USER_MANAGE_ROLES,
  isValidUserRole,
  requireRoles,
} from '../middleware/auth';

const router = Router();
const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const ASSIGNABLE_STAFF_ROLES = new Set<UserRole>(STAFF_ROLES);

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

function isValidStaffRole(value: unknown): value is UserRole {
  return (
    typeof value === 'string' &&
    isValidUserRole(value) &&
    ASSIGNABLE_STAFF_ROLES.has(value)
  );
}

const USER_PUBLIC_SELECT = {
  id: true,
  name: true,
  email: true,
  role: true,
  isActive: true,
  lastLoginAt: true,
  createdAt: true,
  updatedAt: true,
} satisfies Prisma.UserSelect;

type PublicUser = Prisma.UserGetPayload<{ select: typeof USER_PUBLIC_SELECT }>;

function formatUser(user: PublicUser) {
  return {
    id: user.id,
    name: user.name,
    email: user.email,
    role: user.role,
    isActive: user.isActive,
    lastLoginAt: user.lastLoginAt ? user.lastLoginAt.toISOString() : null,
    createdAt: user.createdAt.toISOString(),
    updatedAt: user.updatedAt.toISOString(),
  };
}

// ১. সব স্টাফ ইউজার দেখা (শুধু SUPER_ADMIN)
// GET /api/admin/users
router.get(
  '/users',
  requireRoles(...USER_MANAGE_ROLES),
  async (_req: Request, res: Response): Promise<void> => {
    try {
      const users = await prisma.user.findMany({
        where: {
          role: { in: STAFF_ROLES },
        },
        select: USER_PUBLIC_SELECT,
        orderBy: { id: 'asc' },
      });

      res.status(200).json({
        count: users.length,
        data: users.map(formatUser),
      });
    } catch (error) {
      console.error('স্টাফ তালিকা আনতে সমস্যা:', error);
      res.status(500).json({ message: 'সার্ভার থেকে স্টাফ তালিকা আনা যায়নি।' });
    }
  }
);

// ২. নতুন স্টাফ মেম্বার তৈরি করা (শুধু SUPER_ADMIN)
// POST /api/admin/users
router.post(
  '/users',
  requireRoles(...USER_MANAGE_ROLES),
  async (req: Request, res: Response): Promise<void> => {
    const actor = (req as AuthenticatedRequest).user;
    if (!actor) {
      res.status(401).json({ message: 'অ্যাডমিন লগইন প্রয়োজন।' });
      return;
    }

    const { name, email, password, role } = req.body ?? {};

    const trimmedName = typeof name === 'string' ? name.trim() : '';
    const trimmedEmail =
      typeof email === 'string' ? email.trim().toLowerCase() : '';
    const rawPassword = typeof password === 'string' ? password : '';
    const rawRole = typeof role === 'string' ? role.trim().toUpperCase() : '';

    if (trimmedName.length < 2 || trimmedName.length > 100) {
      res
        .status(400)
        .json({ message: 'সঠিক নাম লিখুন (২ থেকে ১০০ অক্ষরের মধ্যে)।' });
      return;
    }

    if (!EMAIL_REGEX.test(trimmedEmail)) {
      res.status(400).json({ message: 'সঠিক ইমেইল ঠিকানা দিন।' });
      return;
    }

    if (rawPassword.length < 8 || rawPassword.length > 128) {
      res
        .status(400)
        .json({ message: 'পাসওয়ার্ড কমপক্ষে ৮ অক্ষরের (সর্বোচ্চ ১২৮) হতে হবে।' });
      return;
    }

    if (!isValidStaffRole(rawRole)) {
      res.status(400).json({
        message: `সঠিক স্টাফ রোল দিন (${STAFF_ROLES.join(', ')})।`,
      });
      return;
    }

    try {
      const passwordHash = await hashPassword(rawPassword);

      const createdUser = await prisma.$transaction(
        async (tx) => {
          const existing = await tx.user.findUnique({
            where: { email: trimmedEmail },
            select: { id: true },
          });

          if (existing) {
            throw new HttpError(
              409,
              'এই ইমেইল দিয়ে ইতিমধ্যেই একটি অ্যাকাউন্ট তৈরি আছে।'
            );
          }

          const created = await tx.user.create({
            data: {
              name: trimmedName,
              email: trimmedEmail,
              passwordHash,
              role: rawRole,
              isActive: true,
            },
            select: USER_PUBLIC_SELECT,
          });

          await writeAuditLog(
            {
              actor,
              action: 'USER_CREATED',
              targetType: 'User',
              targetId: created.id,
              details: {
                name: created.name,
                email: created.email,
                role: created.role,
              },
            },
            tx
          );

          return created;
        },
        { maxWait: 5000, timeout: 15000 }
      );

      res.status(201).json({
        message: 'নতুন স্টাফ অ্যাকাউন্ট সফলভাবে তৈরি হয়েছে।',
        data: formatUser(createdUser),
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
        res
          .status(409)
          .json({ message: 'এই ইমেইল দিয়ে ইতিমধ্যেই একটি অ্যাকাউন্ট আছে।' });
        return;
      }

      console.error('স্টাফ তৈরি করতে সমস্যা:', error);
      res.status(500).json({ message: 'নতুন স্টাফ অ্যাকাউন্ট তৈরি করা যায়নি।' });
    }
  }
);

// ৩. স্টাফের নাম, রোল বা সক্রিয় স্ট্যাটাস পরিবর্তন করা (শুধু SUPER_ADMIN)
// PATCH /api/admin/users/:id
router.patch(
  '/users/:id',
  requireRoles(...USER_MANAGE_ROLES),
  async (req: Request, res: Response): Promise<void> => {
    const actor = (req as AuthenticatedRequest).user;
    if (!actor) {
      res.status(401).json({ message: 'অ্যাডমিন লগইন প্রয়োজন।' });
      return;
    }

    const id = parsePositiveInt(req.params.id);
    if (!id) {
      res.status(400).json({ message: 'সঠিক ইউজার ID দিন।' });
      return;
    }

    const { name, role, isActive } = req.body ?? {};
    const hasName = name !== undefined;
    const hasRole = role !== undefined;
    const hasIsActive = isActive !== undefined;

    if (!hasName && !hasRole && !hasIsActive) {
      res.status(400).json({ message: 'আপডেট করার জন্য অন্তত একটি তথ্য দিন।' });
      return;
    }

    let trimmedName: string | undefined;
    if (hasName) {
      trimmedName = typeof name === 'string' ? name.trim() : '';
      if (trimmedName.length < 2 || trimmedName.length > 100) {
        res
          .status(400)
          .json({ message: 'সঠিক নাম লিখুন (২ থেকে ১০০ অক্ষরের মধ্যে)।' });
        return;
      }
    }

    let nextRole: UserRole | undefined;
    if (hasRole) {
      const normalizedRole =
        typeof role === 'string' ? role.trim().toUpperCase() : '';
      if (!isValidStaffRole(normalizedRole)) {
        res.status(400).json({
          message: `সঠিক স্টাফ রোল দিন (${STAFF_ROLES.join(', ')})।`,
        });
        return;
      }
      nextRole = normalizedRole;
    }

    if (hasIsActive && typeof isActive !== 'boolean') {
      res
        .status(400)
        .json({ message: 'isActive মানটি অবশ্যই true বা false হতে হবে।' });
      return;
    }

    try {
      const result = await prisma.$transaction(
        async (tx) => {
          const existing = await tx.user.findUnique({
            where: { id },
            select: USER_PUBLIC_SELECT,
          });

          if (!existing) {
            throw new HttpError(404, 'ইউজার অ্যাকাউন্টটি পাওয়া যায়নি।');
          }

          const finalName = trimmedName ?? existing.name;
          const finalRole = nextRole ?? existing.role;
          const finalIsActive = hasIsActive ? isActive : existing.isActive;

          const nameChanged = finalName !== existing.name;
          const roleChanged = finalRole !== existing.role;
          const statusChanged = finalIsActive !== existing.isActive;

          if (!nameChanged && !roleChanged && !statusChanged) {
            return { user: existing, changed: false };
          }

          if (id === actor.id && statusChanged && !finalIsActive) {
            throw new HttpError(
              409,
              'আপনি নিজের অ্যাকাউন্ট নিজে নিষ্ক্রিয় করতে পারবেন না।'
            );
          }

          if (
            id === actor.id &&
            roleChanged &&
            finalRole !== UserRole.SUPER_ADMIN
          ) {
            throw new HttpError(
              409,
              'আপনি নিজের SUPER_ADMIN রোল নিজে পরিবর্তন করতে পারবেন না।'
            );
          }

          // সিস্টেমে অন্তত একজন সক্রিয় SUPER_ADMIN ধরে রাখা
          const losingActiveSuperAdmin =
            existing.role === UserRole.SUPER_ADMIN &&
            existing.isActive &&
            (finalRole !== UserRole.SUPER_ADMIN || !finalIsActive);

          if (losingActiveSuperAdmin) {
            const activeSuperAdminCount = await tx.user.count({
              where: {
                role: UserRole.SUPER_ADMIN,
                isActive: true,
              },
            });

            if (activeSuperAdminCount <= 1) {
              throw new HttpError(
                409,
                'সিস্টেমে অন্তত একজন সক্রিয় SUPER_ADMIN থাকতে হবে।'
              );
            }
          }

          const updateData: Prisma.UserUpdateInput = {};
          const changes: Record<
            string,
            { from: string | boolean; to: string | boolean }
          > = {};

          if (nameChanged) {
            updateData.name = finalName;
            changes.name = { from: existing.name, to: finalName };
          }
          if (roleChanged) {
            updateData.role = finalRole;
            changes.role = { from: existing.role, to: finalRole };
          }
          if (statusChanged) {
            updateData.isActive = finalIsActive;
            changes.isActive = { from: existing.isActive, to: finalIsActive };
          }

          // রোল বা স্ট্যাটাস বদলালে পুরনো টোকেন বাতিল করা
          if (roleChanged || statusChanged) {
            updateData.tokenVersion = { increment: 1 };
          }

          const updated = await tx.user.update({
            where: { id },
            data: updateData,
            select: USER_PUBLIC_SELECT,
          });

          await writeAuditLog(
            {
              actor,
              action: 'USER_UPDATED',
              targetType: 'User',
              targetId: updated.id,
              details: {
                email: updated.email,
                changes,
              },
            },
            tx
          );

          return { user: updated, changed: true };
        },
        { maxWait: 5000, timeout: 15000 }
      );

      res.status(200).json({
        message: result.changed
          ? 'স্টাফ অ্যাকাউন্টটি সফলভাবে আপডেট হয়েছে।'
          : 'কোনো তথ্য পরিবর্তন হয়নি।',
        data: formatUser(result.user),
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
        res.status(404).json({ message: 'ইউজার অ্যাকাউন্টটি পাওয়া যায়নি।' });
        return;
      }

      console.error('স্টাফ আপডেট করতে সমস্যা:', error);
      res.status(500).json({ message: 'স্টাফ অ্যাকাউন্ট আপডেট করা যায়নি।' });
    }
  }
);

// ৪. স্টাফের পাসওয়ার্ড রিসেট করা (শুধু SUPER_ADMIN)
// PATCH /api/admin/users/:id/password
router.patch(
  '/users/:id/password',
  requireRoles(...USER_MANAGE_ROLES),
  async (req: Request, res: Response): Promise<void> => {
    const actor = (req as AuthenticatedRequest).user;
    if (!actor) {
      res.status(401).json({ message: 'অ্যাডমিন লগইন প্রয়োজন।' });
      return;
    }

    const id = parsePositiveInt(req.params.id);
    if (!id) {
      res.status(400).json({ message: 'সঠিক ইউজার ID দিন।' });
      return;
    }

    const newPassword =
      typeof req.body?.newPassword === 'string' ? req.body.newPassword : '';

    if (newPassword.length < 8 || newPassword.length > 128) {
      res.status(400).json({
        message: 'নতুন পাসওয়ার্ড কমপক্ষে ৮ অক্ষরের (সর্বোচ্চ ১২৮) হতে হবে।',
      });
      return;
    }

    try {
      const passwordHash = await hashPassword(newPassword);

      const updatedUser = await prisma.$transaction(
        async (tx) => {
          const existing = await tx.user.findUnique({
            where: { id },
            select: { id: true, email: true },
          });

          if (!existing) {
            throw new HttpError(404, 'ইউজার অ্যাকাউন্টটি পাওয়া যায়নি।');
          }

          const updated = await tx.user.update({
            where: { id },
            data: {
              passwordHash,
              tokenVersion: { increment: 1 },
            },
            select: USER_PUBLIC_SELECT,
          });

          await writeAuditLog(
            {
              actor,
              action: 'USER_PASSWORD_RESET',
              targetType: 'User',
              targetId: updated.id,
              details: {
                email: updated.email,
                sessionsRevoked: true,
              },
            },
            tx
          );

          return updated;
        },
        { maxWait: 5000, timeout: 15000 }
      );

      res.status(200).json({
        message:
          'পাসওয়ার্ড সফলভাবে রিসেট হয়েছে। আগের সব লগইন সেশন বাতিল করা হয়েছে।',
        data: formatUser(updatedUser),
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
        res.status(404).json({ message: 'ইউজার অ্যাকাউন্টটি পাওয়া যায়নি।' });
        return;
      }

      console.error('পাসওয়ার্ড রিসেট করতে সমস্যা:', error);
      res.status(500).json({ message: 'পাসওয়ার্ড রিসেট করা যায়নি।' });
    }
  }
);

// ৫. অডিট লগ দেখা (SUPER_ADMIN ও ADMIN)
// GET /api/admin/audit-logs
router.get(
  '/audit-logs',
  requireRoles(...AUDIT_LOG_READ_ROLES),
  async (req: Request, res: Response): Promise<void> => {
    const action =
      typeof req.query.action === 'string' ? req.query.action.trim() : '';
    const targetType =
      typeof req.query.targetType === 'string'
        ? req.query.targetType.trim()
        : '';
    const search =
      typeof req.query.search === 'string' ? req.query.search.trim() : '';
    const rawUserId =
      typeof req.query.userId === 'string' ? req.query.userId.trim() : '';
    const rawRole =
      typeof req.query.role === 'string'
        ? req.query.role.trim().toUpperCase()
        : '';

    const where: Prisma.AuditLogWhereInput = {};

    if (action && action.toLowerCase() !== 'all') {
      where.action = { contains: action, mode: 'insensitive' };
    }

    if (targetType && targetType.toLowerCase() !== 'all') {
      where.targetType = { equals: targetType, mode: 'insensitive' };
    }

    if (rawUserId) {
      const parsedUserId = parsePositiveInt(rawUserId);
      if (!parsedUserId) {
        res.status(400).json({ message: 'সঠিক userId ফিল্টার দিন।' });
        return;
      }
      where.userId = parsedUserId;
    }

    if (rawRole && rawRole !== 'ALL') {
      if (!isValidUserRole(rawRole)) {
        res.status(400).json({ message: 'সঠিক রোল ফিল্টার দিন।' });
        return;
      }
      where.userRole = rawRole;
    }

    if (search) {
      where.OR = [
        { userEmail: { contains: search, mode: 'insensitive' } },
        { action: { contains: search, mode: 'insensitive' } },
        { targetId: { contains: search, mode: 'insensitive' } },
      ];
    }

    const page = parsePositiveInt(req.query.page) ?? 1;
    const rawLimit = parsePositiveInt(req.query.limit) ?? 50;
    const limit = Math.min(rawLimit, 200);
    const skip = (page - 1) * limit;

    try {
      const [total, logs] = await Promise.all([
        prisma.auditLog.count({ where }),
        prisma.auditLog.findMany({
          where,
          include: {
            user: {
              select: {
                id: true,
                name: true,
              },
            },
          },
          orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
          skip,
          take: limit,
        }),
      ]);

      const formatted = logs.map((log) => ({
        id: log.id,
        userId: log.userId,
        userName: log.user?.name ?? null,
        userEmail: log.userEmail,
        userRole: log.userRole,
        action: log.action,
        targetType: log.targetType,
        targetId: log.targetId,
        details: log.details,
        createdAt: log.createdAt.toISOString(),
      }));

      res.status(200).json({
        count: formatted.length,
        total,
        page,
        limit,
        totalPages: total === 0 ? 1 : Math.ceil(total / limit),
        data: formatted,
      });
    } catch (error) {
      console.error('অডিট লগ আনতে সমস্যা:', error);
      res.status(500).json({ message: 'সার্ভার থেকে অডিট লগ আনা যায়নি।' });
    }
  }
);

export default router;
