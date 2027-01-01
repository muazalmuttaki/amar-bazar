import Link from 'next/link';

export default function ProductNotFound() {
  return (
    <main className="min-h-screen bg-slate-50 px-4 py-20 text-slate-900">
      <div className="mx-auto max-w-md rounded-xl border border-slate-200 bg-white p-8 text-center">
        <p className="text-sm font-medium text-slate-500">404</p>
        <h1 className="mt-2 text-2xl font-bold text-slate-900">
          প্রোডাক্টটি পাওয়া যায়নি
        </h1>
        <p className="mt-2 text-sm text-slate-600">
          আপনি যে প্রোডাক্টটি খুঁজছেন সেটি হয়তো মুছে ফেলা হয়েছে অথবা ঠিকানাটি সঠিক নয়।
        </p>
        <Link
          href="/"
          className="mt-6 inline-block rounded-lg bg-slate-900 px-5 py-2.5 text-sm font-medium text-white transition-colors hover:bg-slate-800"
        >
          সব প্রোডাক্টে ফিরে যান
        </Link>
      </div>
    </main>
  );
}
