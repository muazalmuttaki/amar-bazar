import { Router, Request, Response } from 'express';
import { prisma } from '../lib/prisma';
import { verifyPassword } from '../lib/password';
import { writeAuditLog } from '../lib/auditLog';
import {
  AuthenticatedRequest,
  STAFF_ROLES,
  createUserToken,
  requireStaff,
} from '../middleware/auth';

const router = Router();

// ১. স্টাফ / অ্যাডমিন লগইন (ডাটাবেস-ভিত্তিক)
// POST /api/auth/login
router.post('/login', async (req: Request, res: Response): Promise<void> => {
  const tokenSecret = process.env.ADMIN_TOKEN_SECRET?.trim();
  if (!tokenSecret || tokenSecret.length < 16) {
    console.error(
      'সার্ভার .env ফাইলে কমপক্ষে ১৬ অক্ষরের ADMIN_TOKEN_SECRET সেট করুন।'
    );
    res
      .status(500)
      .json({ message: 'সার্ভারে অ্যাডমিন লগইন এখনো কনফিগার করা হয়নি।' });
    return;
  }

  const email =
    typeof req.body?.email === 'string'
      ? req.body.email.trim().toLowerCase()
      : '';
  const password =
    typeof req.body?.password === 'string' ? req.body.password : '';

  if (!email || !password) {
    res.status(400).json({ message: 'ইমেইল ও পাসওয়ার্ড দুটিই লিখুন।' });
    return;
  }

  try {
    const user = await prisma.user.findUnique({
      where: { email },
      select: {
        id: true,
        name: true,
        email: true,
        passwordHash: true,
        role: true,
        isActive: true,
        tokenVersion: true,
      },
    });

    if (!user) {
      res.status(401).json({ message: 'ইমেইল বা পাসওয়ার্ড সঠিক নয়।' });
      return;
    }

    const isPasswordValid = await verifyPassword(password, user.passwordHash);
    if (!isPasswordValid) {
      res.status(401).json({ message: 'ইমেইল বা পাসওয়ার্ড সঠিক নয়।' });
      return;
    }

    if (!user.isActive) {
      res.status(403).json({
        message:
          'আপনার অ্যাকাউন্টটি নিষ্ক্রিয় করা হয়েছে। সুপার অ্যাডমিনের সাথে যোগাযোগ করুন।',
      });
      return;
    }

    if (!STAFF_ROLES.includes(user.role)) {
      res.status(403).json({
        message: 'এই অ্যাকাউন্টের অ্যাডমিন প্যানেলে প্রবেশের অনুমতি নেই।',
      });
      return;
    }

    const updatedUser = await prisma.user.update({
      where: { id: user.id },
      data: { lastLoginAt: new Date() },
      select: {
        id: true,
        name: true,
        email: true,
        role: true,
        isActive: true,
        tokenVersion: true,
        lastLoginAt: true,
      },
    });

    try {
      await writeAuditLog({
        actor: {
          id: updatedUser.id,
          email: updatedUser.email,
          role: updatedUser.role,
        },
        action: 'STAFF_LOGIN',
        targetType: 'User',
        targetId: updatedUser.id,
      });
    } catch (logError) {
      console.error('লগইন অডিট লগ লিখতে সমস্যা:', logError);
    }

    const { token, expiresAt } = createUserToken(updatedUser);

    const safeUser = {
      id: updatedUser.id,
      name: updatedUser.name,
      email: updatedUser.email,
      role: updatedUser.role,
      isActive: updatedUser.isActive,
      lastLoginAt: updatedUser.lastLoginAt?.toISOString() ?? null,
    };

    res.status(200).json({
      message: 'সফলভাবে লগইন হয়েছে।',
      data: {
        token,
        expiresAt,
        user: safeUser,
        admin: safeUser, // পুরনো ফ্রন্টএন্ড ফর্মের সাথে সামঞ্জস্য রাখার জন্য
      },
    });
  } catch (error) {
    console.error('লগইন করতে সমস্যা:', error);
    res.status(500).json({ message: 'লগইন সম্পন্ন করা যায়নি।' });
  }
});

// ২. বর্তমান লগইন করা স্টাফের তথ্য যাচাই
// GET /api/auth/me
router.get('/me', requireStaff, (req: Request, res: Response): void => {
  const user = (req as AuthenticatedRequest).user;
  res.status(200).json({
    data: {
      user,
      admin: user,
    },
  });
});

export default router;
