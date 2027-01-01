import 'dotenv/config';
import crypto from 'crypto';
import { PrismaClient, UserRole } from '@prisma/client';

const prisma = new PrismaClient();

const KEY_LENGTH = 64;
const SALT_LENGTH = 16;
const SCRYPT_OPTIONS: crypto.ScryptOptions = {
  N: 16384,
  r: 8,
  p: 1,
};

function scryptAsync(
  password: string,
  salt: Buffer,
  keylen: number,
  options: crypto.ScryptOptions
): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    crypto.scrypt(password, salt, keylen, options, (err, derivedKey) => {
      if (err) reject(err);
      else resolve(derivedKey);
    });
  });
}

async function hashPassword(password: string): Promise<string> {
  const salt = crypto.randomBytes(SALT_LENGTH);
  const derivedKey = await scryptAsync(
    password,
    salt,
    KEY_LENGTH,
    SCRYPT_OPTIONS
  );
  return `scrypt:${salt.toString('hex')}:${derivedKey.toString('hex')}`;
}

async function main(): Promise<void> {
  const email = process.env.ADMIN_EMAIL?.trim().toLowerCase() ?? '';
  const password = process.env.ADMIN_PASSWORD ?? '';
  const name = process.env.ADMIN_NAME?.trim() || 'Super Admin';
  const shouldReset = process.argv.includes('--reset');

  if (!email || !email.includes('@')) {
    throw new Error(
      'server/.env ফাইলে সঠিক ADMIN_EMAIL সেট করুন (যেমন: admin@amarbazar.local)।'
    );
  }

  if (password.length < 8) {
    throw new Error(
      'server/.env ফাইলে কমপক্ষে ৮ অক্ষরের ADMIN_PASSWORD সেট করুন।'
    );
  }

  const existing = await prisma.user.findUnique({
    where: { email },
  });

  if (existing && !shouldReset) {
    console.log(
      `অ্যাকাউন্টটি ইতিমধ্যেই আছে: ${existing.email} (role: ${existing.role}, active: ${existing.isActive})`
    );
    console.log(
      'পাসওয়ার্ড/রোল রিসেট করতে চাইলে কমান্ডের শেষে --reset যুক্ত করে চালান।'
    );
    return;
  }

  const passwordHash = await hashPassword(password);

  if (existing && shouldReset) {
    const updated = await prisma.user.update({
      where: { id: existing.id },
      data: {
        name,
        passwordHash,
        role: UserRole.SUPER_ADMIN,
        isActive: true,
        tokenVersion: { increment: 1 },
      },
      select: {
        id: true,
        name: true,
        email: true,
        role: true,
        isActive: true,
      },
    });
    console.log('SUPER_ADMIN অ্যাকাউন্ট আপডেট/রিসেট হয়েছে:', updated);
    return;
  }

  const created = await prisma.user.create({
    data: {
      name,
      email,
      passwordHash,
      role: UserRole.SUPER_ADMIN,
      isActive: true,
    },
    select: {
      id: true,
      name: true,
      email: true,
      role: true,
      isActive: true,
    },
  });

  console.log('প্রথম SUPER_ADMIN সফলভাবে তৈরি হয়েছে:', created);
}

main()
  .catch((error) => {
    console.error('SUPER_ADMIN তৈরি করতে সমস্যা:', error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
