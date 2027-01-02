'use client';

import Link from 'next/link';
import { formatCurrency, useLanguage } from '@/context/LanguageContext';
import {
  getCategoryLabel,
  storeTranslations,
} from '@/lib/storeTranslations';
import { Product } from '@/types/product';

interface ProductCardProps {
  product: Product;
}

export default function ProductCard({ product }: ProductCardProps) {
  const { locale } = useLanguage();
  const st = storeTranslations[locale];

  const categoryLabel = product.categoryRef
    ? locale === 'bn'
      ? product.categoryRef.nameBn || product.categoryRef.nameEn
      : product.categoryRef.nameEn || product.categoryRef.nameBn
    : getCategoryLabel(product.category, locale);

  const activeVariants = (product.variants ?? []).filter((v) => v.isActive);
  const hasVariantMode = Boolean(product.hasVariants);

  const variantPrices =
    hasVariantMode && activeVariants.length > 0
      ? activeVariants.map((v) => v.priceOverride ?? product.price)
      : [];

  const minPrice =
    variantPrices.length > 0 ? Math.min(...variantPrices) : product.price;
  const maxPrice =
    variantPrices.length > 0 ? Math.max(...variantPrices) : product.price;
  const priceLabel =
    minPrice !== maxPrice
      ? `${formatCurrency(minPrice)} – ${formatCurrency(maxPrice)}`
      : formatCurrency(minPrice);

  const displayStock =
    hasVariantMode && activeVariants.length > 0
      ? activeVariants.reduce((sum, v) => sum + Math.max(v.stock, 0), 0)
      : product.stock;
  const inStock = displayStock > 0;

  const productHref = `/products/${encodeURIComponent(
    product.slug?.trim() || String(product.id)
  )}`;

  return (
    <Link
      href={productHref}
      className="group flex h-full flex-col overflow-hidden rounded-xl border border-slate-200 bg-white transition-colors hover:border-slate-300"
    >
      <div className="aspect-3/2 w-full overflow-hidden bg-slate-100">
        {product.image ? (
          <>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={product.image}
              alt={product.name}
              className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
            />
          </>
        ) : (
          <div className="flex h-full w-full items-center justify-center text-xs text-slate-400">
            {st.productCard.noImage}
          </div>
        )}
      </div>

      <div className="flex flex-1 flex-col p-5">
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="w-fit rounded-md bg-slate-100 px-2.5 py-1 text-xs font-medium text-slate-600">
            {categoryLabel}
          </span>
          {product.brandRef && (
            <span className="w-fit rounded-md bg-indigo-50 px-2.5 py-1 text-xs font-medium text-indigo-700">
              {product.brandRef.name}
            </span>
          )}
        </div>

        <h2 className="mt-3 text-base font-semibold text-slate-900 group-hover:text-slate-700">
          {product.name}
        </h2>

        <p className="mt-1.5 line-clamp-2 flex-1 text-sm text-slate-600">
          {product.description || st.productCard.noDescription}
        </p>

        {hasVariantMode && activeVariants.length > 0 && (
          <p className="mt-3 text-xs font-medium text-slate-500">
            {st.productCard.variantCount(activeVariants.length)}
          </p>
        )}

        <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-4">
          <span className="text-lg font-bold text-slate-900">
            {priceLabel}
          </span>

          <span
            className={`text-xs font-medium ${
              inStock ? 'text-emerald-700' : 'text-rose-600'
            }`}
          >
            {inStock
              ? st.productCard.inStock(displayStock)
              : st.productCard.outOfStock}
          </span>
        </div>
      </div>
    </Link>
  );
}
