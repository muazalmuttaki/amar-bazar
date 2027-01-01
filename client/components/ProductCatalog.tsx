'use client';

import { useEffect, useState } from 'react';
import ProductCard from './ProductCard';
import { useLanguage } from '@/context/LanguageContext';
import {
  getCategoryLabel,
  storeTranslations,
} from '@/lib/storeTranslations';
import {
  Brand,
  BrandsResponse,
  CategoriesResponse,
  Category,
  Product,
  ProductsResponse,
} from '@/types/product';

const API_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:5000';

const FALLBACK_CATEGORY_VALUES = ['electronics', 'fashion', 'home'] as const;

type CatalogErrorKind = '' | 'load' | 'connection';

export default function ProductCatalog() {
  const { locale } = useLanguage();
  const st = storeTranslations[locale];

  const [products, setProducts] = useState<Product[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [brands, setBrands] = useState<Brand[]>([]);

  const [selectedCategory, setSelectedCategory] = useState('all');
  const [selectedBrandId, setSelectedBrandId] = useState('all');
  const [searchInput, setSearchInput] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [errorKind, setErrorKind] = useState<CatalogErrorKind>('');
  const [reloadKey, setReloadKey] = useState(0);

  // ডায়নামিক ক্যাটাগরি ও ব্র্যান্ড তালিকা আনা
  useEffect(() => {
    const controller = new AbortController();

    async function fetchFilters() {
      const [catRes, brandRes] = await Promise.all([
        fetch(`${API_URL}/api/categories`, { signal: controller.signal }).catch(
          () => null
        ),
        fetch(`${API_URL}/api/brands`, { signal: controller.signal }).catch(
          () => null
        ),
      ]);

      if (controller.signal.aborted) return;

      if (catRes?.ok) {
        const catPayload = (await catRes
          .json()
          .catch(() => null)) as CategoriesResponse | null;
        if (
          !controller.signal.aborted &&
          Array.isArray(catPayload?.data) &&
          catPayload.data.length > 0
        ) {
          setCategories(catPayload.data);
        }
      }

      if (brandRes?.ok) {
        const brandPayload = (await brandRes
          .json()
          .catch(() => null)) as BrandsResponse | null;
        if (!controller.signal.aborted && Array.isArray(brandPayload?.data)) {
          setBrands(brandPayload.data);
        }
      }
    }

    void fetchFilters();

    return () => controller.abort();
  }, [reloadKey]);

  // সার্চ টাইপ করার ৩০০ms পর API কল হবে (debounce)
  useEffect(() => {
    if (searchInput === debouncedSearch) return;

    const timer = setTimeout(() => {
      setLoading(true);
      setDebouncedSearch(searchInput);
    }, 300);

    return () => clearTimeout(timer);
  }, [searchInput, debouncedSearch]);

  // ব্যাকএন্ড API থেকে প্রোডাক্ট আনা
  useEffect(() => {
    const controller = new AbortController();

    async function fetchProducts() {
      try {
        const params = new URLSearchParams();
        if (selectedCategory !== 'all') {
          params.set('category', selectedCategory);
        }
        if (debouncedSearch.trim() !== '') {
          params.set('search', debouncedSearch.trim());
        }

        const query = params.toString();
        const url = `${API_URL}/api/products${query ? `?${query}` : ''}`;

        const response = await fetch(url, { signal: controller.signal });
        if (!response.ok) {
          setErrorKind('load');
          setProducts([]);
          setLoading(false);
          return;
        }

        const result: ProductsResponse = await response.json();
        setProducts(Array.isArray(result.data) ? result.data : []);
        setErrorKind('');
        setLoading(false);
      } catch (err: unknown) {
        if (err instanceof Error && err.name === 'AbortError') return;

        setErrorKind('connection');
        setProducts([]);
        setLoading(false);
      }
    }

    void fetchProducts();

    return () => controller.abort();
  }, [selectedCategory, debouncedSearch, reloadKey]);

  const handleCategoryChange = (category: string) => {
    if (category === selectedCategory) return;
    setLoading(true);
    setSelectedCategory(category);
  };

  const handleReset = () => {
    const willRefetch = selectedCategory !== 'all' || debouncedSearch !== '';
    setSelectedCategory('all');
    setSelectedBrandId('all');
    setSearchInput('');
    setDebouncedSearch('');
    if (willRefetch) {
      setLoading(true);
    }
  };

  const handleRetry = () => {
    setLoading(true);
    setErrorKind('');
    setReloadKey((prev) => prev + 1);
  };

  const categoryOptions =
    categories.length > 0
      ? categories.map((cat) => ({
          value: cat.slug,
          label:
            locale === 'bn'
              ? cat.nameBn || cat.nameEn
              : cat.nameEn || cat.nameBn,
        }))
      : FALLBACK_CATEGORY_VALUES.map((slug) => ({
          value: slug,
          label: getCategoryLabel(slug, locale),
        }));

  const visibleProducts =
    selectedBrandId === 'all'
      ? products
      : products.filter(
          (product) => String(product.brandId ?? '') === selectedBrandId
        );

  const errorMessage =
    errorKind === 'load'
      ? st.catalog.loadError
      : errorKind === 'connection'
        ? st.catalog.connectionError
        : '';

  return (
    <section className="space-y-8">
      {/* সার্চ, ক্যাটাগরি ও ব্র্যান্ড ফিল্টার বার */}
      <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => handleCategoryChange('all')}
            className={`rounded-lg px-4 py-2 text-sm font-medium transition-colors ${
              selectedCategory === 'all'
                ? 'bg-slate-900 text-white'
                : 'border border-slate-200 bg-white text-slate-700 hover:bg-slate-100'
            }`}
          >
            {getCategoryLabel('all', locale)}
          </button>

          {categoryOptions.map((option) => {
            const isActive = selectedCategory === option.value;
            return (
              <button
                key={option.value}
                type="button"
                onClick={() => handleCategoryChange(option.value)}
                className={`rounded-lg px-4 py-2 text-sm font-medium transition-colors ${
                  isActive
                    ? 'bg-slate-900 text-white'
                    : 'border border-slate-200 bg-white text-slate-700 hover:bg-slate-100'
                }`}
              >
                {option.label}
              </button>
            );
          })}
        </div>

        <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
          {brands.length > 0 && (
            <select
              aria-label={st.catalog.brandFilterLabel}
              value={selectedBrandId}
              onChange={(e) => setSelectedBrandId(e.target.value)}
              className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 focus:border-slate-400 focus:outline-none sm:w-44"
            >
              <option value="all">{st.catalog.allBrands}</option>
              {brands.map((brand) => (
                <option key={brand.id} value={String(brand.id)}>
                  {brand.name}
                </option>
              ))}
            </select>
          )}

          <div className="w-full sm:w-64">
            <input
              type="search"
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
              placeholder={st.catalog.searchPlaceholder}
              className="w-full rounded-lg border border-slate-200 bg-white px-4 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-slate-400 focus:outline-none"
            />
          </div>
        </div>
      </div>

      {/* ফলাফল সংখ্যা */}
      {!loading && !errorKind && (
        <p className="text-sm text-slate-500">
          {st.catalog.resultsBefore}{' '}
          <span className="font-semibold text-slate-900">
            {visibleProducts.length}
          </span>
          {locale === 'bn'
            ? st.catalog.resultsAfter(visibleProducts.length)
            : ` ${st.catalog.resultsAfter(visibleProducts.length)}`}
        </p>
      )}

      {/* লোডিং স্টেট */}
      {loading && (
        <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {[1, 2, 3, 4, 5, 6].map((item) => (
            <div
              key={item}
              className="overflow-hidden rounded-xl border border-slate-200 bg-white"
            >
              <div className="aspect-3/2 animate-pulse bg-slate-200" />
              <div className="space-y-3 p-5">
                <div className="h-5 w-20 animate-pulse rounded bg-slate-200" />
                <div className="h-5 w-2/3 animate-pulse rounded bg-slate-200" />
                <div className="h-4 w-full animate-pulse rounded bg-slate-100" />
              </div>
            </div>
          ))}
        </div>
      )}

      {/* এরর স্টেট */}
      {!loading && errorKind && (
        <div className="rounded-xl border border-rose-200 bg-rose-50 p-6 text-center">
          <p className="text-sm text-rose-700">{errorMessage}</p>
          <button
            type="button"
            onClick={handleRetry}
            className="mt-4 rounded-lg bg-slate-900 px-4 py-2 text-sm font-medium text-white hover:bg-slate-800"
          >
            {st.catalog.retry}
          </button>
        </div>
      )}

      {/* খালি ফলাফল স্টেট */}
      {!loading && !errorKind && visibleProducts.length === 0 && (
        <div className="rounded-xl border border-slate-200 bg-white p-10 text-center">
          <p className="text-sm text-slate-600">{st.catalog.empty}</p>
          <button
            type="button"
            onClick={handleReset}
            className="mt-4 rounded-lg border border-slate-300 px-4 py-2 text-sm font-medium text-slate-800 hover:bg-slate-100"
          >
            {st.catalog.resetFilter}
          </button>
        </div>
      )}

      {/* প্রোডাক্ট গ্রিড */}
      {!loading && !errorKind && visibleProducts.length > 0 && (
        <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {visibleProducts.map((product) => (
            <ProductCard key={product.id} product={product} />
          ))}
        </div>
      )}
    </section>
  );
}
