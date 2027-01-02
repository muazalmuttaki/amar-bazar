'use client';

import Link from 'next/link';
import { getCartItemKey, useCart } from '@/context/CartContext';
import { formatCurrency, useLanguage } from '@/context/LanguageContext';
import {
  getCategoryLabel,
  storeTranslations,
} from '@/lib/storeTranslations';

const DELIVERY_FEE = 60;

export default function CartPage() {
  const {
    items,
    totalItems,
    subtotal,
    updateQuantity,
    removeFromCart,
    clearCart,
  } = useCart();
  const { locale } = useLanguage();
  const st = storeTranslations[locale];

  const total = subtotal + DELIVERY_FEE;

  if (items.length === 0) {
    return (
      <main className="min-h-[calc(100vh-4rem)] bg-slate-50 px-4 py-20 text-slate-900">
        <div className="mx-auto max-w-md rounded-xl border border-slate-200 bg-white p-8 text-center">
          <h1 className="text-xl font-bold text-slate-900">
            {st.cart.emptyTitle}
          </h1>
          <p className="mt-2 text-sm text-slate-600">{st.cart.emptyBody}</p>
          <Link
            href="/"
            className="mt-6 inline-block rounded-lg bg-slate-900 px-5 py-2.5 text-sm font-medium text-white transition-colors hover:bg-slate-800"
          >
            {st.cart.browseProducts}
          </Link>
        </div>
      </main>
    );
  }

  return (
    <main className="min-h-[calc(100vh-4rem)] bg-slate-50 text-slate-900">
      <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6 lg:px-8">
        <div className="mb-8 flex flex-wrap items-center justify-between gap-4 border-b border-slate-200 pb-5">
          <div>
            <h1 className="text-2xl font-bold tracking-tight text-slate-900">
              {st.cart.title}
            </h1>
            <p className="mt-1 text-sm text-slate-600">
              {st.cart.totalItemsText(totalItems)}
            </p>
          </div>

          <button
            type="button"
            onClick={clearCart}
            className="text-sm font-medium text-rose-600 transition-colors hover:text-rose-700"
          >
            {st.cart.clearCart}
          </button>
        </div>

        <div className="grid grid-cols-1 gap-8 lg:grid-cols-3">
          {/* কার্ট আইটেম লিস্ট */}
          <div className="space-y-4 lg:col-span-2">
            {items.map((item) => {
              const itemKey = getCartItemKey(item);
              const categoryLabel = getCategoryLabel(item.category, locale);
              const lineTotal = item.price * item.quantity;
              const productHref = `/products/${encodeURIComponent(
                item.slug?.trim() || String(item.id)
              )}`;

              return (
                <article
                  key={itemKey}
                  className="flex flex-col gap-4 rounded-xl border border-slate-200 bg-white p-4 sm:flex-row sm:items-center"
                >
                  <Link
                    href={productHref}
                    className="aspect-3/2 w-full shrink-0 overflow-hidden rounded-lg bg-slate-100 sm:w-32"
                  >
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={item.image}
                      alt={item.name}
                      className="h-full w-full object-cover"
                    />
                  </Link>

                  <div className="flex flex-1 flex-col gap-1">
                    <span className="text-xs font-medium text-slate-500">
                      {categoryLabel}
                    </span>
                    <Link
                      href={productHref}
                      className="text-base font-semibold text-slate-900 hover:text-slate-700"
                    >
                      {item.name}
                    </Link>

                    {(item.variantLabel || item.sku) && (
                      <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-slate-500">
                        {item.variantLabel && (
                          <span>
                            {st.cart.variantPrefix}{' '}
                            <span className="font-medium text-slate-700">
                              {item.variantLabel}
                            </span>
                          </span>
                        )}
                        {item.sku && (
                          <span>
                            {st.cart.skuPrefix}{' '}
                            <code className="rounded bg-slate-100 px-1 py-0.5 text-[11px] text-slate-700">
                              {item.sku}
                            </code>
                          </span>
                        )}
                      </div>
                    )}

                    <p className="text-sm text-slate-600">
                      {formatCurrency(item.price)} × {item.quantity}
                    </p>
                  </div>

                  <div className="flex items-center justify-between gap-4 sm:flex-col sm:items-end">
                    <span className="text-base font-bold text-slate-900">
                      {formatCurrency(lineTotal)}
                    </span>

                    <div className="flex items-center gap-3">
                      <div className="inline-flex items-center rounded-lg border border-slate-200">
                        <button
                          type="button"
                          onClick={() =>
                            updateQuantity(itemKey, item.quantity - 1)
                          }
                          aria-label={st.cart.decreaseQty}
                          className="px-2.5 py-1 text-sm font-medium text-slate-700 hover:bg-slate-100"
                        >
                          −
                        </button>
                        <span className="min-w-8 text-center text-sm font-semibold text-slate-900">
                          {item.quantity}
                        </span>
                        <button
                          type="button"
                          onClick={() =>
                            updateQuantity(itemKey, item.quantity + 1)
                          }
                          disabled={item.quantity >= item.stock}
                          aria-label={st.cart.increaseQty}
                          className="px-2.5 py-1 text-sm font-medium text-slate-700 hover:bg-slate-100 disabled:cursor-not-allowed disabled:opacity-40"
                        >
                          +
                        </button>
                      </div>

                      <button
                        type="button"
                        onClick={() => removeFromCart(itemKey)}
                        className="text-xs font-medium text-rose-600 hover:text-rose-700"
                      >
                        {st.cart.remove}
                      </button>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>

          {/* অর্ডার সারাংশ */}
          <aside className="h-fit rounded-xl border border-slate-200 bg-white p-6">
            <h2 className="text-lg font-semibold text-slate-900">
              {st.cart.summaryTitle}
            </h2>

            <div className="mt-5 space-y-3 border-b border-slate-100 pb-5 text-sm">
              <div className="flex items-center justify-between text-slate-600">
                <span>{st.cart.subtotalLabel(totalItems)}</span>
                <span className="font-medium text-slate-900">
                  {formatCurrency(subtotal)}
                </span>
              </div>
              <div className="flex items-center justify-between text-slate-600">
                <span>{st.cart.deliveryFeeLabel}</span>
                <span className="font-medium text-slate-900">
                  {formatCurrency(DELIVERY_FEE)}
                </span>
              </div>
            </div>

            <div className="mt-5 flex items-center justify-between">
              <span className="text-base font-semibold text-slate-900">
                {st.cart.totalLabel}
              </span>
              <span className="text-xl font-bold text-slate-900">
                {formatCurrency(total)}
              </span>
            </div>

            <Link
              href="/checkout"
              className="mt-6 block w-full rounded-lg bg-slate-900 px-4 py-3 text-center text-sm font-semibold text-white transition-colors hover:bg-slate-800"
            >
              {st.cart.proceedToCheckout}
            </Link>

            <Link
              href="/"
              className="mt-3 block w-full rounded-lg border border-slate-200 px-4 py-2.5 text-center text-sm font-medium text-slate-800 transition-colors hover:bg-slate-100"
            >
              {st.cart.continueShopping}
            </Link>
          </aside>
        </div>
      </div>
    </main>
  );
}
