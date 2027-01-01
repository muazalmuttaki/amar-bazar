import crypto from 'crypto';
import { Request, Response, NextFunction } from 'express';
import { UserRole } from '@prisma/client';
import { prisma } from '../lib/prisma';

const TOKEN_TTL_MS = 24 * 60 * 60 * 1000; // ২৪ ঘণ্টা
const VALID_ROLES = Object.values(UserRole) as UserRole[];

export const STAFF_ROLES: UserRole[] = [
  UserRole.SUPER_ADMIN,
  UserRole.ADMIN,
  UserRole.ORDER_MANAGER,
  UserRole.INVENTORY_MANAGER,
  UserRole.SUPPORT,
];

export const ORDER_READ_ROLES: UserRole[] = [
  UserRole.SUPER_ADMIN,
  UserRole.ADMIN,
  UserRole.ORDER_MANAGER,
  UserRole.SUPPORT,
];

export const ORDER_MANAGE_ROLES: UserRole[] = [
  UserRole.SUPER_ADMIN,
  UserRole.ADMIN,
  UserRole.ORDER_MANAGER,
];

export const PRODUCT_EDIT_ROLES: UserRole[] = [
  UserRole.SUPER_ADMIN,
  UserRole.ADMIN,
  UserRole.INVENTORY_MANAGER,
];

export const PRODUCT_DELETE_ROLES: UserRole[] = [
  UserRole.SUPER_ADMIN,
  UserRole.ADMIN,
];

export const USER_MANAGE_ROLES: UserRole[] = [UserRole.SUPER_ADMIN];

export const AUDIT_LOG_READ_ROLES: UserRole[] = [
  UserRole.SUPER_ADMIN,
  UserRole.ADMIN,
];

interface UserTokenPayload {
  userId: number;
  email: string;
  role: UserRole;
  ver: number;
  exp: number;
}

export interface AuthenticatedUser {
  id: number;
  name: string;
  email: string;
  role: UserRole;
  isActive: boolean;
}

export interface AuthenticatedRequest extends Request {
  user?: AuthenticatedUser;
}

export function isValidUserRole(value: unknown): value is UserRole {
  return (
    typeof value === 'string' && VALID_ROLES.includes(value as UserRole)
  );
}

function getTokenSecret(): string {
  const secret = process.env.ADMIN_TOKEN_SECRET?.trim();
  if (!secret || secret.length < 16) {
    throw new Error(
      'ADMIN_TOKEN_SECRET সেট করা নেই অথবা খুব ছোট (কমপক্ষে ১৬ অক্ষর দিন)।'
    );
  }
  return secret;
}

function toBase64Url(input: string): string {
  return Buffer.from(input, 'utf8').toString('base64url');
}

function signPayload(encodedPayload: string, secret: string): string {
  return crypto
    .createHmac('sha256', secret)
    .update(encodedPayload)
    .digest('base64url');
}

export function safeCompare(a: string, b: string): boolean {
  const hashA = crypto.createHash('sha256').update(a, 'utf8').digest();
  const hashB = crypto.createHash('sha256').update(b, 'utf8').digest();
  return crypto.timingSafeEqual(hashA, hashB);
}

export function createUserToken(user: {
  id: number;
  email: string;
  role: UserRole;
  tokenVersion: number;
}): { token: string; expiresAt: string } {
  const secret = getTokenSecret();
  const exp = Date.now() + TOKEN_TTL_MS;

  const payload: UserTokenPayload = {
    userId: user.id,
    email: user.email,
    role: user.role,
    ver: user.tokenVersion,
    exp,
  };

  const encodedPayload = toBase64Url(JSON.stringify(payload));
  const signature = signPayload(encodedPayload, secret);

  return {
    token: `${encodedPayload}.${signature}`,
    expiresAt: new Date(exp).toISOString(),
  };
}

export function verifyUserToken(token: string): UserTokenPayload | null {
  try {
    const parts = token.split('.');
    if (parts.length !== 2) return null;

    const [encodedPayload, providedSignature] = parts;
    if (!encodedPayload || !providedSignature) return null;

    const secret = getTokenSecret();
    const expectedSignature = signPayload(encodedPayload, secret);

    if (!safeCompare(providedSignature, expectedSignature)) {
      return null;
    }

    const decoded = JSON.parse(
      Buffer.from(encodedPayload, 'base64url').toString('utf8')
    ) as Partial<UserTokenPayload>;

    if (
      typeof decoded.userId !== 'number' ||
      !Number.isSafeInteger(decoded.userId) ||
      decoded.userId <= 0 ||
      typeof decoded.email !== 'string' ||
      !decoded.email ||
      !isValidUserRole(decoded.role) ||
      typeof decoded.ver !== 'number' ||
      !Number.isSafeInteger(decoded.ver) ||
      decoded.ver < 1 ||
      typeof decoded.exp !== 'number' ||
      !Number.isFinite(decoded.exp) ||
      Date.now() >= decoded.exp
    ) {
      return null;
    }

    return {
      userId: decoded.userId,
      email: decoded.email,
      role: decoded.role,
      ver: decoded.ver,
      exp: decoded.exp,
    };
  } catch {
    return null;
  }
}

async function authenticateRequest(
  req: Request,
  res: Response
): Promise<AuthenticatedUser | null> {
  const secret = process.env.ADMIN_TOKEN_SECRET?.trim();
  if (!secret || secret.length < 16) {
    console.error(
      'সার্ভার .env ফাইলে কমপক্ষে ১৬ অক্ষরের ADMIN_TOKEN_SECRET দিন।'
    );
    res
      .status(500)
      .json({ message: 'অ্যাডমিন অথেনটিকেশন সঠিকভাবে কনফিগার করা হয়নি।' });
    return null;
  }

  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    res.status(401).json({ message: 'অ্যাডমিন লগইন প্রয়োজন।' });
    return null;
  }

  const token = authHeader.slice('Bearer '.length).trim();
  if (!token) {
    res.status(401).json({ message: 'সঠিক লগইন টোকেন পাওয়া যায়নি।' });
    return null;
  }

  const payload = verifyUserToken(token);
  if (!payload) {
    res
      .status(401)
      .json({ message: 'লগইনের মেয়াদ শেষ বা টোকেন সঠিক নয়। আবার লগইন করুন।' });
    return null;
  }

  try {
    const user = await prisma.user.findUnique({
      where: { id: payload.userId },
      select: {
        id: true,
        name: true,
        email: true,
        role: true,
        isActive: true,
        tokenVersion: true,
      },
    });

    if (!user || !user.isActive) {
      res
        .status(401)
        .json({ message: 'এই অ্যাকাউন্টটি নিষ্ক্রিয় বা পাওয়া যায়নি।' });
      return null;
    }

    if (
      user.tokenVersion !== payload.ver ||
      user.role !== payload.role
    ) {
      res
        .status(401)
        .json({ message: 'আপনার রোল বা সেশন পরিবর্তিত হয়েছে। আবার লগইন করুন।' });
      return null;
    }

    return {
      id: user.id,
      name: user.name,
      email: user.email,
      role: user.role,
      isActive: user.isActive,
    };
  } catch (error) {
    console.error('ইউজার সেশন যাচাই করতে সমস্যা:', error);
    res.status(500).json({ message: 'লগইন সেশন যাচাই করা যায়নি।' });
    return null;
  }
}

export async function requireAuth(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  const user = await authenticateRequest(req, res);
  if (!user) return;
  (req as AuthenticatedRequest).user = user;
  next();
}

export function requireRoles(...allowedRoles: UserRole[]) {
  return async (
    req: Request,
    res: Response,
    next: NextFunction
  ): Promise<void> => {
    const user = await authenticateRequest(req, res);
    if (!user) return;

    if (!allowedRoles.includes(user.role)) {
      res
        .status(403)
        .json({ message: 'এই কাজটি করার অনুমতি আপনার অ্যাকাউন্টে নেই।' });
      return;
    }

    (req as AuthenticatedRequest).user = user;
    next();
  };
}

export const requireStaff = requireRoles(...STAFF_ROLES);
