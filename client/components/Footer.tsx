import Link from 'next/link';

export default function Footer() {
  return (
    <footer className="mt-auto border-t border-slate-200 bg-white">
      <div className="mx-auto flex max-w-6xl flex-col gap-3 px-4 py-5 text-sm text-slate-600 sm:flex-row sm:items-center sm:justify-between sm:px-6 lg:px-8">
        <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
          <span className="font-semibold text-slate-900">Amar Bazar</span>
          <span className="text-xs text-slate-500">
            © 2026 Amar Bazar · ক্যাশ অন ডেলিভারি
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-x-5 gap-y-1 text-xs">
          <Link href="/" className="transition-colors hover:text-slate-900">
            প্রোডাক্ট
          </Link>
          <Link href="/cart" className="transition-colors hover:text-slate-900">
            কার্ট
          </Link>
          <Link href="/admin" className="transition-colors hover:text-slate-900">
            অ্যাডমিন
          </Link>
          <span className="hidden text-slate-300 sm:inline">|</span>
          <span className="text-slate-500">
            Developed by{' '}
            <a
              href="https://muazalmuttaki.vercel.app"
              target="_blank"
              rel="noopener noreferrer"
              className="font-medium text-slate-700 underline-offset-4 transition-colors hover:text-slate-900 hover:underline"
            >
              Muaz Al Muttaki
            </a>
          </span>
        </div>
      </div>
    </footer>
  );
}
