'use client';

import { useState } from 'react';
import Link from 'next/link';
import { getCartItemKey, useCart } from '@/context/CartContext';
import { useLanguage } from '@/context/LanguageContext';
import { storeTranslations } from '@/lib/storeTranslations';
import { Product, ProductVariant } from '@/types/product';

interface AddToCartButtonProps {
  product: Product;
  variant?: ProductVariant | null;
}

type CartFeedback =
  | { kind: 'selectVariant'; targetKey: string; tone: 'warning' }
  | { kind: 'max'; targetKey: string; count: number; tone: 'warning' }
  | { kind: 'limited'; targetKey: string; count: number; tone: 'warning' }
  | { kind: 'added'; targetKey: string; count: number; tone: 'success' }
  | null;

export default function AddToCartButton({
  product,
  variant = null,
}: AddToCartButtonProps) {
  const { items, addToCart } = useCart();
  const { locale } = useLanguage();
  const st = storeTranslations[locale];

  const [quantity, setQuantity] = useState(1);
  const [feedback, setFeedback] = useState<CartFeedback>(null);

  const requiresVariantSelection = Boolean(product.hasVariants && !variant);
  const availableStock = variant
    ? variant.isActive
      ? variant.stock
      : 0
    : product.stock;
  const inStock = !requiresVariantSelection && availableStock > 0;

  const selectionKey = variant
    ? `${product.id}:${variant.id}`
    : `${product.id}:base`;

  const cartItem = items.find(
    (item) => getCartItemKey(item) === selectionKey
  );
  const alreadyInCart = cartItem ? cartItem.quantity : 0;

  const effectiveQuantity = Math.min(quantity, Math.max(availableStock, 1));
  const activeFeedback =
    feedback && feedback.targetKey === selectionKey ? feedback : null;

  const handleDecrease = () => {
    setQuantity((prev) => Math.max(1, Math.min(prev, availableStock) - 1));
  };

  const handleIncrease = () => {
    setQuantity((prev) => Math.min(availableStock, prev + 1));
  };

  const handleAdd = () => {
    if (requiresVariantSelection) {
      setFeedback({
        kind: 'selectVariant',
        targetKey: selectionKey,
        tone: 'warning',
      });
      return;
    }

    const result = addToCart(product, effectiveQuantity, variant);

    if (result.requiresVariant) {
      setFeedback({
        kind: 'selectVariant',
        targetKey: selectionKey,
        tone: 'warning',
      });
      return;
    }

    if (result.added === 0) {
      setFeedback({
        kind: 'max',
        targetKey: selectionKey,
        count: availableStock,
        tone: 'warning',
      });
      return;
    }

    if (result.reachedStockLimit) {
      setFeedback({
        kind: 'limited',
        targetKey: selectionKey,
        count: result.added,
        tone: 'warning',
      });
    } else {
      setFeedback({
        kind: 'added',
        targetKey: selectionKey,
        count: result.added,
        tone: 'success',
      });
    }

    setQuantity(1);
  };

  if (requiresVariantSelection) {
    return (
      <button
        type="button"
        disabled
        className="w-full cursor-not-allowed rounded-lg bg-slate-200 px-5 py-3 text-sm font-medium text-slate-500"
      >
        {st.addToCart.selectVariantButton}
      </button>
    );
  }

  if (!inStock) {
    return (
      <button
        type="button"
        disabled
        className="w-full cursor-not-allowed rounded-lg bg-slate-200 px-5 py-3 text-sm font-medium text-slate-500"
      >
        {st.addToCart.outOfStock}
      </button>
    );
  }

  const feedbackText = activeFeedback
    ? activeFeedback.kind === 'selectVariant'
      ? st.addToCart.selectVariantFeedback
      : activeFeedback.kind === 'max'
        ? st.addToCart.maxInCart(activeFeedback.count)
        : activeFeedback.kind === 'limited'
          ? st.addToCart.limitedAdded(activeFeedback.count)
          : st.addToCart.addedSuccess(activeFeedback.count)
    : '';

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-3">
        <div className="inline-flex items-center rounded-lg border border-slate-200 bg-white">
          <button
            type="button"
            onClick={handleDecrease}
            disabled={effectiveQuantity <= 1}
            aria-label={st.addToCart.decreaseQty}
            className="px-3.5 py-2.5 text-base font-medium text-slate-700 transition-colors hover:bg-slate-100 disabled:cursor-not-allowed disabled:opacity-40"
          >
            −
          </button>
          <span className="min-w-10 text-center text-sm font-semibold text-slate-900">
            {effectiveQuantity}
          </span>
          <button
            type="button"
            onClick={handleIncrease}
            disabled={effectiveQuantity >= availableStock}
            aria-label={st.addToCart.increaseQty}
            className="px-3.5 py-2.5 text-base font-medium text-slate-700 transition-colors hover:bg-slate-100 disabled:cursor-not-allowed disabled:opacity-40"
          >
            +
          </button>
        </div>

        <button
          type="button"
          onClick={handleAdd}
          className="flex-1 rounded-lg bg-slate-900 px-6 py-3 text-sm font-semibold text-white transition-colors hover:bg-slate-800"
        >
          {st.addToCart.addButton}
        </button>
      </div>

      {alreadyInCart > 0 && (
        <p className="text-xs text-slate-500">
          {st.addToCart.alreadyInCartBefore}{' '}
          <span className="font-semibold text-slate-900">
            {st.addToCart.alreadyInCartCount(alreadyInCart)}
          </span>{' '}
          {st.addToCart.alreadyInCartAfter}
        </p>
      )}

      {activeFeedback && (
        <div
          className={`flex flex-wrap items-center justify-between gap-2 rounded-lg border px-3.5 py-2.5 text-xs font-medium ${
            activeFeedback.tone === 'success'
              ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
              : 'border-amber-200 bg-amber-50 text-amber-800'
          }`}
        >
          <span>{feedbackText}</span>
          <Link
            href="/cart"
            className="underline underline-offset-2 hover:opacity-80"
          >
            {st.addToCart.viewCart}
          </Link>
        </div>
      )}
    </div>
  );
}
