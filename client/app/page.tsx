'use client';

import ProductCatalog from '@/components/ProductCatalog';
import { useLanguage } from '@/context/LanguageContext';
import { storeTranslations } from '@/lib/storeTranslations';

export default function HomePage() {
  const { locale } = useLanguage();
  const st = storeTranslations[locale];

  return (
    <main className="min-h-screen bg-slate-50 text-slate-900">
      <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6 lg:px-8">
        <div className="mb-8 flex flex-col gap-1.5">
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">
            {st.home.title}
          </h1>
          <p className="text-sm text-slate-600">{st.home.subtitle}</p>
        </div>

        <ProductCatalog />
      </div>
    </main>
  );
}
