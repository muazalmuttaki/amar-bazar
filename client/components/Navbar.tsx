'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useCart } from '@/context/CartContext';
import { useLanguage } from '@/context/LanguageContext';

export default function Navbar() {
  const { totalItems } = useCart();
  const { locale, setLocale, t } = useLanguage();
  const pathname = usePathname();

  const isStoreActive = pathname === '/' || pathname.startsWith('/products');
  const isAdminActive = pathname.startsWith('/admin');

  return (
    <header className="sticky top-0 z-20 border-b border-slate-200 bg-white/95 backdrop-blur">
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-2 px-3 sm:px-6 lg:px-8">
        <Link
          href="/"
          className="shrink-0 whitespace-nowrap text-base font-bold tracking-tight text-slate-900 sm:text-xl"
        >
          Amar Bazar
        </Link>

        <nav className="flex items-center gap-2 sm:gap-5">
          <Link
            href="/"
            className={`whitespace-nowrap text-xs transition-colors sm:text-sm ${
              isStoreActive
                ? 'font-semibold text-slate-900'
                : 'font-medium text-slate-600 hover:text-slate-900'
            }`}
          >
            {t.nav.products}
          </Link>

          <Link
            href="/admin"
            className={`whitespace-nowrap text-xs transition-colors sm:text-sm ${
              isAdminActive
                ? 'font-semibold text-slate-900'
                : 'font-medium text-slate-600 hover:text-slate-900'
            }`}
          >
            {t.nav.admin}
          </Link>

          {/* ভাষা সুইচার: বাংলা / English */}
          <div
            role="group"
            aria-label={t.nav.switchLanguage}
            className="inline-flex shrink-0 items-center rounded-lg border border-slate-200 bg-slate-50 p-0.5 text-[11px] font-medium sm:text-xs"
          >
            <button
              type="button"
              onClick={() => setLocale('bn')}
              aria-pressed={locale === 'bn'}
              className={`rounded-md px-1.5 py-1 transition-colors sm:px-2 ${
                locale === 'bn'
                  ? 'bg-slate-900 text-white'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <span className="sm:hidden">বাং</span>
              <span className="hidden sm:inline">বাংলা</span>
            </button>
            <button
              type="button"
              onClick={() => setLocale('en')}
              aria-pressed={locale === 'en'}
              className={`rounded-md px-1.5 py-1 transition-colors sm:px-2 ${
                locale === 'en'
                  ? 'bg-slate-900 text-white'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              EN
            </button>
          </div>

          <Link
            href="/cart"
            className="inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs font-medium text-slate-900 transition-colors hover:bg-slate-100 sm:gap-2 sm:px-3.5 sm:py-2 sm:text-sm"
          >
            <span>{t.nav.cart}</span>
            <span className="inline-flex min-w-5 items-center justify-center rounded-full bg-slate-900 px-1.5 py-0.5 text-[11px] font-semibold text-white sm:text-xs">
              {totalItems}
            </span>
          </Link>
        </nav>
      </div>
    </header>
  );
}
