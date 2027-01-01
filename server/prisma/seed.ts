import 'dotenv/config';
import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

const seedProducts = [
  {
    name: 'Wireless Headphones',
    category: 'electronics',
    price: 2450,
    stock: 15,
    description:
      'হালকা ও আরামদায়ক ব্লুটুথ হেডফোন, এক চার্জে ২০ ঘণ্টা ব্যাটারি ব্যাকআপ।',
    image: 'https://placehold.co/600x400/e2e8f0/1e293b?text=Headphones',
  },
  {
    name: 'Smart Watch',
    category: 'electronics',
    price: 3200,
    stock: 10,
    description:
      'হার্ট-রেট মনিটর, নোটিফিকেশন ও ওয়াটার-রেজিস্ট্যান্ট স্মার্ট ওয়াচ।',
    image: 'https://placehold.co/600x400/e2e8f0/1e293b?text=Smart+Watch',
  },
  {
    name: 'Cotton Polo Shirt',
    category: 'fashion',
    price: 850,
    stock: 30,
    description: 'গরমের জন্য উপযোগী ১০০% সুতি কাপড়ের পোলো শার্ট।',
    image: 'https://placehold.co/600x400/e2e8f0/1e293b?text=Polo+Shirt',
  },
  {
    name: 'Leather Wallet',
    category: 'fashion',
    price: 1150,
    stock: 20,
    description: 'টেকসই চামড়ার স্লিম ওয়ালেট, ৬টি কার্ড স্লটসহ।',
    image: 'https://placehold.co/600x400/e2e8f0/1e293b?text=Wallet',
  },
  {
    name: 'Ceramic Coffee Mug',
    category: 'home',
    price: 420,
    stock: 40,
    description: 'হাতে ধরা আরামদায়ক ৩৫০ মিলি সিরামিক কফি মগ।',
    image: 'https://placehold.co/600x400/e2e8f0/1e293b?text=Coffee+Mug',
  },
  {
    name: 'LED Desk Lamp',
    category: 'home',
    price: 1490,
    stock: 12,
    description: 'পড়াশোনা ও অফিস কাজের জন্য ব্রাইটনেস কন্ট্রোলসহ LED ল্যাম্প।',
    image: 'https://placehold.co/600x400/e2e8f0/1e293b?text=Desk+Lamp',
  },
];

async function main() {
  const existingCount = await prisma.product.count();

  if (existingCount > 0) {
    console.log(
      `ডাটাবেসে ইতিমধ্যেই ${existingCount}টি প্রোডাক্ট আছে। নতুন করে ডেমো ডাটা যোগ করা হয়নি।`
    );
    return;
  }

  const result = await prisma.product.createMany({
    data: seedProducts,
  });

  console.log(`${result.count}টি ডেমো প্রোডাক্ট সফলভাবে ডাটাবেসে যোগ হয়েছে।`);
}

main()
  .catch((error) => {
    console.error('Seed করার সময় সমস্যা হয়েছে:', error);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
