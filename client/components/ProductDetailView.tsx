'use client';

import { useState } from 'react';
import Link from 'next/link';
import AddToCartButton from '@/components/AddToCartButton';
import { formatCurrency, useLanguage } from '@/context/LanguageContext';
import {
  getCategoryLabel,
  storeTranslations,
} from '@/lib/storeTranslations';
import { Product, ProductVariant } from '@/types/product';

interface ProductDetailViewProps {
  product: Product;
}

function getVariantLabel(variant: ProductVariant): string {
  const parts = [variant.color.trim(), variant.size.trim()].filter(Boolean);
  return parts.length > 0 ? parts.join(' · ') : variant.sku;
}

export function ProductDetailError() {
  const { locale } = useLanguage();
  const st = storeTranslations[locale];

  return (
    <main className="min-h-screen bg-slate-50 px-4 py-16 text-slate-900">
      <div className="mx-auto max-w-lg rounded-xl border border-rose-200 bg-rose-50 p-8 text-center">
        <h1 className="text-lg font-semibold text-rose-800">
          {st.productDetail.serverErrorTitle}
        </h1>
        <p className="mt-2 text-sm text-rose-700">
          {st.productDetail.serverErrorBody}
        </p>
        <Link
          href="/"
          className="mt-6 inline-block rounded-lg bg-slate-900 px-5 py-2.5 text-sm font-medium text-white hover:bg-slate-800"
        >
          {st.productDetail.backToHome}
        </Link>
      </div>
    </main>
  );
}

export default function ProductDetailView({
  product,
}: ProductDetailViewProps) {
  const { locale } = useLanguage();
  const st = storeTranslations[locale];

  const activeVariants = (product.variants ?? []).filter((v) => v.isActive);
  const hasVariantMode = Boolean(product.hasVariants);

  const [selectedVariantId, setSelectedVariantId] = useState<number | null>(
    () => {
      if (!hasVariantMode || activeVariants.length === 0) return null;
      const firstInStock = activeVariants.find((v) => v.stock > 0);
      return (firstInStock ?? activeVariants[0]).id;
    }
  );
  const [selectedImageUrl, setSelectedImageUrl] = useState<string | null>(null);

  const selectedVariant =
    hasVariantMode && selectedVariantId !== null
      ? (activeVariants.find((v) => v.id === selectedVariantId) ?? null)
      : null;

  const categoryLabel = product.categoryRef
    ? locale === 'bn'
      ? product.categoryRef.nameBn
      : product.categoryRef.nameEn
    : getCategoryLabel(product.category, locale);

  const displayPrice = selectedVariant?.priceOverride ?? product.price;
  const availableStock = hasVariantMode
    ? (selectedVariant?.stock ?? 0)
    : product.stock;
  const inStock = hasVariantMode
    ? Boolean(selectedVariant && selectedVariant.stock > 0)
    : product.stock > 0;

  const sortedProductImages = [...(product.images ?? [])]
    .filter((img) => Boolean(img.url))
    .sort((a, b) => Number(b.isPrimary) - Number(a.isPrimary));

  const seenUrls = new Set<string>();
  const galleryImages: { key: string; url: string; alt: string }[] = [];

  for (const img of sortedProductImages) {
    if (!seenUrls.has(img.url)) {
      seenUrls.add(img.url);
      galleryImages.push({
        key: `img-${img.id}`,
        url: img.url,
        alt: img.alt || product.name,
      });
    }
  }

  if (product.image && !seenUrls.has(product.image)) {
    seenUrls.add(product.image);
    galleryImages.unshift({
      key: 'img-primary-fallback',
      url: product.image,
      alt: product.name,
    });
  }

  if (selectedVariant?.imageUrl && !seenUrls.has(selectedVariant.imageUrl)) {
    seenUrls.add(selectedVariant.imageUrl);
    galleryImages.push({
      key: `var-img-${selectedVariant.id}`,
      url: selectedVariant.imageUrl,
      alt: `${product.name} - ${getVariantLabel(selectedVariant)}`,
    });
  }

  const activeImage = galleryImages.find(
    (img) => img.url === selectedImageUrl
  ) ??
    galleryImages[0] ?? {
      key: 'img-default',
      url: product.image,
      alt: product.name,
    };

  function handleSelectVariant(variant: ProductVariant) {
    setSelectedVariantId(variant.id);
    if (variant.imageUrl) {
      setSelectedImageUrl(variant.imageUrl);
    }
  }

  return (
    <main className="min-h-screen bg-slate-50 text-slate-900">
      <div className="mx-auto max-w-5xl px-4 py-10 sm:px-6 lg:px-8">
        <Link
          href="/"
          className="inline-flex items-center gap-2 text-sm font-medium text-slate-600 transition-colors hover:text-slate-900"
        >
          {st.productDetail.backToAll}
        </Link>

        <div className="mt-8 grid grid-cols-1 gap-8 rounded-2xl border border-slate-200 bg-white p-6 md:grid-cols-2 md:p-8 lg:gap-12">
          {/* প্রোডাক্টের ছবির গ্যালারি */}
          <div className="space-y-3">
            <div className="aspect-3/2 w-full overflow-hidden rounded-xl border border-slate-100 bg-slate-100">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={activeImage.url}
                alt={activeImage.alt}
                className="h-full w-full object-cover"
              />
            </div>

            {galleryImages.length > 1 && (
              <div className="flex gap-2 overflow-x-auto pb-1">
                {galleryImages.map((img) => {
                  const isActive = img.url === activeImage.url;
                  return (
                    <button
                      key={img.key}
                      type="button"
                      onClick={() => setSelectedImageUrl(img.url)}
                      aria-label={img.alt}
                      className={`h-16 w-16 shrink-0 overflow-hidden rounded-lg border transition ${
                        isActive
                          ? 'border-slate-900 ring-1 ring-slate-900'
                          : 'border-slate-200 opacity-80 hover:border-slate-400 hover:opacity-100'
                      }`}
                    >
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={img.url}
                        alt={img.alt}
                        className="h-full w-full object-cover"
                      />
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          {/* প্রোডাক্টের বিস্তারিত তথ্য */}
          <div className="flex flex-col">
            <div className="flex flex-wrap items-center gap-2">
              <span className="w-fit rounded-md bg-slate-100 px-2.5 py-1 text-xs font-medium text-slate-600">
                {categoryLabel}
              </span>
              {product.brandRef && (
                <span className="w-fit rounded-md bg-indigo-50 px-2.5 py-1 text-xs font-medium text-indigo-700">
                  {product.brandRef.name}
                </span>
              )}
            </div>

            <h1 className="mt-4 text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">
              {product.name}
            </h1>

            <p className="mt-4 text-3xl font-bold text-slate-900">
              {formatCurrency(displayPrice)}
            </p>

            <div className="mt-4">
              <span
                className={`inline-flex rounded-full px-3 py-1 text-xs font-medium ${
                  inStock
                    ? 'bg-emerald-50 text-emerald-700'
                    : 'bg-rose-50 text-rose-700'
                }`}
              >
                {hasVariantMode && !selectedVariant && activeVariants.length > 0
                  ? st.productDetail.selectVariantBadge
                  : inStock
                    ? st.productDetail.inStock(availableStock)
                    : st.productDetail.outOfStock}
              </span>
            </div>

            {/* ভ্যারিয়েন্ট সিলেক্টর */}
            {hasVariantMode && (
              <div className="mt-6 border-t border-slate-100 pt-5">
                <div className="mb-2.5 flex items-center justify-between gap-2">
                  <h2 className="text-sm font-semibold text-slate-900">
                    {st.productDetail.selectVariantHeading}
                  </h2>
                  {selectedVariant && (
                    <span className="text-xs text-slate-500">
                      {getVariantLabel(selectedVariant)}
                    </span>
                  )}
                </div>

                {activeVariants.length === 0 ? (
                  <p className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-800">
                    {st.productDetail.noActiveVariants}
                  </p>
                ) : (
                  <div className="flex flex-wrap gap-2">
                    {activeVariants.map((variant) => {
                      const isSelected = selectedVariant?.id === variant.id;
                      const outOfStock = variant.stock <= 0;
                      const label = getVariantLabel(variant);
                      const hasDifferentPrice =
                        variant.priceOverride !== null &&
                        variant.priceOverride !== product.price;

                      return (
                        <button
                          key={variant.id}
                          type="button"
                          onClick={() => handleSelectVariant(variant)}
                          className={`inline-flex items-center gap-2 rounded-lg border px-3 py-2 text-xs font-medium transition ${
                            isSelected
                              ? 'border-slate-900 bg-slate-900 text-white'
                              : outOfStock
                                ? 'border-slate-200 bg-slate-50 text-slate-400 hover:border-slate-300'
                                : 'border-slate-200 bg-white text-slate-700 hover:border-slate-400'
                          }`}
                        >
                          {variant.colorHex && (
                            <span
                              className={`h-3.5 w-3.5 shrink-0 rounded-full border ${
                                isSelected
                                  ? 'border-white/70'
                                  : 'border-slate-300'
                              }`}
                              style={{ backgroundColor: variant.colorHex }}
                            />
                          )}
                          <span className={outOfStock ? 'line-through' : ''}>
                            {label}
                          </span>
                          {hasDifferentPrice &&
                            variant.priceOverride !== null && (
                              <span
                                className={`text-[11px] ${
                                  isSelected
                                    ? 'text-slate-200'
                                    : 'text-slate-500'
                                }`}
                              >
                                {formatCurrency(variant.priceOverride)}
                              </span>
                            )}
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>
            )}

            <div className="mt-6 border-t border-slate-100 pt-6">
              <h2 className="text-sm font-semibold text-slate-900">
                {st.productDetail.descriptionHeading}
              </h2>
              <p className="mt-2 text-sm leading-relaxed text-slate-600">
                {product.description || st.productDetail.noDescription}
              </p>
            </div>

            <div className="mt-8 border-t border-slate-100 pt-6">
              <AddToCartButton product={product} variant={selectedVariant} />
            </div>

            <div className="mt-auto flex flex-wrap items-center gap-x-3 gap-y-1 pt-6 text-xs text-slate-500">
              <span>{st.productDetail.productCode(product.id)}</span>
              {selectedVariant && (
                <span>
                  · {st.productDetail.skuPrefix}{' '}
                  <code className="rounded bg-slate-100 px-1 py-0.5 text-slate-700">
                    {selectedVariant.sku}
                  </code>
                </span>
              )}
            </div>
          </div>
        </div>
      </div>
    </main>
  );
}
