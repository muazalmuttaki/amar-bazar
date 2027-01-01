'use client';

import { FormEvent, useState } from 'react';
import Link from 'next/link';
import { getCartItemKey, useCart } from '@/context/CartContext';
import { formatCurrency, useLanguage } from '@/context/LanguageContext';
import { storeTranslations } from '@/lib/storeTranslations';
import {
  CreateOrderPayload,
  CreateOrderResponse,
  Order,
} from '@/types/order';

const API_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:5000';
const DELIVERY_FEE = 60;

type CheckoutError =
  | { kind: 'emptyCart' }
  | { kind: 'submitFailed' }
  | { kind: 'invalidResponse' }
  | { kind: 'connectionError' }
  | { kind: 'server'; message: string }
  | null;

export default function CheckoutPage() {
  const { items, totalItems, subtotal, clearCart } = useCart();
  const { locale } = useLanguage();
  const st = storeTranslations[locale];

  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [address, setAddress] = useState('');
  const [note, setNote] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorState, setErrorState] = useState<CheckoutError>(null);
  const [confirmedOrder, setConfirmedOrder] = useState<Order | null>(null);

  const total = subtotal + DELIVERY_FEE;

  const errorMessage = errorState
    ? errorState.kind === 'server'
      ? errorState.message
      : st.checkout.errors[errorState.kind]
    : '';

  const handleSubmit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setErrorState(null);

    if (items.length === 0) {
      setErrorState({ kind: 'emptyCart' });
      return;
    }

    const payload: CreateOrderPayload = {
      customer: {
        name: name.trim(),
        phone: phone.trim(),
        address: address.trim(),
        note: note.trim(),
      },
      items: items.map((item) => ({
        productId: item.id,
        quantity: item.quantity,
        ...(typeof item.variantId === 'number'
          ? { variantId: item.variantId }
          : {}),
      })),
    };

    try {
      setIsSubmitting(true);

      const response = await fetch(`${API_URL}/api/orders`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(payload),
      });

      const result: unknown = await response.json().catch(() => null);

      if (!response.ok) {
        if (
          result &&
          typeof result === 'object' &&
          'message' in result &&
          typeof (result as { message: unknown }).message === 'string'
        ) {
          setErrorState({
            kind: 'server',
            message: (result as { message: string }).message,
          });
        } else {
          setErrorState({ kind: 'submitFailed' });
        }
        return;
      }

      const createdOrder = (result as CreateOrderResponse | null)?.data;
      if (!createdOrder) {
        setErrorState({ kind: 'invalidResponse' });
        return;
      }

      setConfirmedOrder(createdOrder);
      clearCart();
    } catch {
      setErrorState({ kind: 'connectionError' });
    } finally {
      setIsSubmitting(false);
    }
  };

  // অর্ডার কনফার্ম হওয়ার পর রসিদ দেখানো (clearCart() হলেও এটি থাকবে)
  if (confirmedOrder) {
    return (
      <main className="min-h-[calc(100vh-4rem)] bg-slate-50 px-4 py-12 text-slate-900 sm:px-6 lg:px-8">
        <div className="mx-auto max-w-2xl rounded-2xl border border-slate-200 bg-white p-6 sm:p-8">
          <div className="flex flex-col items-start gap-2 border-b border-slate-100 pb-6">
            <span className="rounded-full bg-emerald-50 px-3 py-1 text-xs font-semibold text-emerald-700">
              {st.checkout.receipt.badge}
            </span>
            <h1 className="mt-1 text-2xl font-bold text-slate-900">
              {st.checkout.receipt.thankYou(confirmedOrder.customer.name)}
            </h1>
            <p className="text-sm text-slate-600">
              {st.checkout.receipt.acceptedText}{' '}
              <span className="font-semibold text-slate-900">
                {confirmedOrder.orderNumber}
              </span>
            </p>
          </div>

          <div className="mt-6 grid grid-cols-1 gap-4 border-b border-slate-100 pb-6 text-sm sm:grid-cols-2">
            <div>
              <p className="text-xs font-medium text-slate-500">
                {st.checkout.receipt.phoneLabel}
              </p>
              <p className="mt-1 font-medium text-slate-900">
                {confirmedOrder.customer.phone}
              </p>
            </div>
            <div>
              <p className="text-xs font-medium text-slate-500">
                {st.checkout.receipt.paymentMethodLabel}
              </p>
              <p className="mt-1 font-medium text-slate-900">
                {st.checkout.receipt.paymentMethodValue}
              </p>
            </div>
            <div className="sm:col-span-2">
              <p className="text-xs font-medium text-slate-500">
                {st.checkout.receipt.addressLabel}
              </p>
              <p className="mt-1 font-medium text-slate-900">
                {confirmedOrder.customer.address}
              </p>
            </div>
            {confirmedOrder.customer.note && (
              <div className="sm:col-span-2">
                <p className="text-xs font-medium text-slate-500">
                  {st.checkout.receipt.noteLabel}
                </p>
                <p className="mt-1 text-slate-700">
                  {confirmedOrder.customer.note}
                </p>
              </div>
            )}
          </div>

          <div className="mt-6 space-y-3 border-b border-slate-100 pb-6 text-sm">
            <h2 className="font-semibold text-slate-900">
              {st.checkout.receipt.itemsHeading}
            </h2>
            {confirmedOrder.items.map((item, idx) => (
              <div
                key={`${item.productId ?? 'deleted'}-${item.variantId ?? 'base'}-${idx}`}
                className="flex items-start justify-between gap-3 text-slate-700"
              >
                <div className="min-w-0">
                  <p>
                    {item.name}{' '}
                    <span className="text-slate-400">× {item.quantity}</span>
                  </p>
                  {(item.variantLabel || item.sku) && (
                    <p className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-slate-500">
                      {item.variantLabel && (
                        <span>
                          {st.checkout.variantPrefix}{' '}
                          <span className="font-medium text-slate-700">
                            {item.variantLabel}
                          </span>
                        </span>
                      )}
                      {item.sku && (
                        <span>
                          {st.checkout.skuPrefix}{' '}
                          <code className="rounded bg-slate-100 px-1 py-0.5 text-[11px] text-slate-700">
                            {item.sku}
                          </code>
                        </span>
                      )}
                    </p>
                  )}
                </div>
                <span className="shrink-0 font-medium text-slate-900">
                  {formatCurrency(item.lineTotal)}
                </span>
              </div>
            ))}
          </div>

          <div className="mt-5 space-y-2 text-sm">
            <div className="flex justify-between text-slate-600">
              <span>{st.checkout.receipt.subtotal}</span>
              <span>{formatCurrency(confirmedOrder.subtotal)}</span>
            </div>
            <div className="flex justify-between text-slate-600">
              <span>{st.checkout.receipt.deliveryFee}</span>
              <span>{formatCurrency(confirmedOrder.deliveryFee)}</span>
            </div>
            <div className="flex justify-between border-t border-slate-100 pt-3 text-base font-bold text-slate-900">
              <span>{st.checkout.receipt.grandTotal}</span>
              <span>{formatCurrency(confirmedOrder.total)}</span>
            </div>
          </div>

          <div className="mt-8 flex flex-wrap gap-3">
            <Link
              href="/"
              className="rounded-lg bg-slate-900 px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-slate-800"
            >
              {st.checkout.receipt.shopMore}
            </Link>
          </div>
        </div>
      </main>
    );
  }

  // কার্ট খালি থাকলে চেকআউট ফর্ম দেখানো হবে না
  if (items.length === 0) {
    return (
      <main className="min-h-[calc(100vh-4rem)] bg-slate-50 px-4 py-20 text-slate-900">
        <div className="mx-auto max-w-md rounded-xl border border-slate-200 bg-white p-8 text-center">
          <h1 className="text-xl font-bold text-slate-900">
            {st.checkout.emptyTitle}
          </h1>
          <p className="mt-2 text-sm text-slate-600">{st.checkout.emptyBody}</p>
          <Link
            href="/"
            className="mt-6 inline-block rounded-lg bg-slate-900 px-5 py-2.5 text-sm font-medium text-white transition-colors hover:bg-slate-800"
          >
            {st.checkout.browseProducts}
          </Link>
        </div>
      </main>
    );
  }

  return (
    <main className="min-h-[calc(100vh-4rem)] bg-slate-50 text-slate-900">
      <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6 lg:px-8">
        <div className="mb-8 border-b border-slate-200 pb-5">
          <Link
            href="/cart"
            className="text-sm font-medium text-slate-600 hover:text-slate-900"
          >
            {st.checkout.backToCart}
          </Link>
          <h1 className="mt-3 text-2xl font-bold tracking-tight text-slate-900">
            {st.checkout.title}
          </h1>
          <p className="mt-1 text-sm text-slate-600">{st.checkout.subtitle}</p>
        </div>

        <div className="grid grid-cols-1 gap-8 lg:grid-cols-3">
          {/* ডেলিভারি ফর্ম */}
          <form
            onSubmit={handleSubmit}
            className="space-y-5 rounded-xl border border-slate-200 bg-white p-6 lg:col-span-2"
          >
            <h2 className="text-lg font-semibold text-slate-900">
              {st.checkout.deliveryInfoTitle}
            </h2>

            {errorMessage && (
              <div className="rounded-lg border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
                {errorMessage}
              </div>
            )}

            <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
              <div>
                <label
                  htmlFor="name"
                  className="mb-1.5 block text-sm font-medium text-slate-700"
                >
                  {st.checkout.nameLabel}{' '}
                  <span className="text-rose-600">*</span>
                </label>
                <input
                  id="name"
                  type="text"
                  required
                  minLength={2}
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder={st.checkout.namePlaceholder}
                  className="w-full rounded-lg border border-slate-200 bg-white px-4 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-slate-400 focus:outline-none"
                />
              </div>

              <div>
                <label
                  htmlFor="phone"
                  className="mb-1.5 block text-sm font-medium text-slate-700"
                >
                  {st.checkout.phoneLabel}{' '}
                  <span className="text-rose-600">*</span>
                </label>
                <input
                  id="phone"
                  type="tel"
                  required
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder={st.checkout.phonePlaceholder}
                  className="w-full rounded-lg border border-slate-200 bg-white px-4 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-slate-400 focus:outline-none"
                />
              </div>
            </div>

            <div>
              <label
                htmlFor="address"
                className="mb-1.5 block text-sm font-medium text-slate-700"
              >
                {st.checkout.addressLabel}{' '}
                <span className="text-rose-600">*</span>
              </label>
              <textarea
                id="address"
                required
                minLength={8}
                rows={3}
                value={address}
                onChange={(e) => setAddress(e.target.value)}
                placeholder={st.checkout.addressPlaceholder}
                className="w-full rounded-lg border border-slate-200 bg-white px-4 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-slate-400 focus:outline-none"
              />
            </div>

            <div>
              <label
                htmlFor="note"
                className="mb-1.5 block text-sm font-medium text-slate-700"
              >
                {st.checkout.noteLabel}
              </label>
              <input
                id="note"
                type="text"
                value={note}
                onChange={(e) => setNote(e.target.value)}
                placeholder={st.checkout.notePlaceholder}
                className="w-full rounded-lg border border-slate-200 bg-white px-4 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-slate-400 focus:outline-none"
              />
            </div>

            <div className="rounded-lg border border-slate-200 bg-slate-50 p-4">
              <p className="text-sm font-semibold text-slate-900">
                {st.checkout.codHeading}
              </p>
              <p className="mt-1 text-xs text-slate-600">
                {st.checkout.codDescription}
              </p>
            </div>

            <button
              type="submit"
              disabled={isSubmitting}
              className="w-full rounded-lg bg-slate-900 px-6 py-3 text-sm font-semibold text-white transition-colors hover:bg-slate-800 disabled:cursor-not-allowed disabled:opacity-60"
            >
              {isSubmitting
                ? st.checkout.submitting
                : st.checkout.confirmButton(formatCurrency(total))}
            </button>
          </form>

          {/* অর্ডার সারাংশ */}
          <aside className="h-fit rounded-xl border border-slate-200 bg-white p-6">
            <h2 className="text-lg font-semibold text-slate-900">
              {st.checkout.summaryTitle(totalItems)}
            </h2>

            <div className="mt-5 space-y-3 border-b border-slate-100 pb-5 text-sm">
              {items.map((item) => (
                <div
                  key={getCartItemKey(item)}
                  className="flex items-start justify-between gap-3"
                >
                  <div className="min-w-0 text-slate-700">
                    <p className="font-medium text-slate-900">{item.name}</p>
                    {(item.variantLabel || item.sku) && (
                      <p className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-slate-500">
                        {item.variantLabel && (
                          <span>
                            {st.checkout.variantPrefix}{' '}
                            <span className="font-medium text-slate-700">
                              {item.variantLabel}
                            </span>
                          </span>
                        )}
                        {item.sku && (
                          <span>
                            {st.checkout.skuPrefix}{' '}
                            <code className="rounded bg-slate-100 px-1 py-0.5 text-[11px] text-slate-700">
                              {item.sku}
                            </code>
                          </span>
                        )}
                      </p>
                    )}
                    <p className="mt-0.5 text-xs text-slate-500">
                      {formatCurrency(item.price)} × {item.quantity}
                    </p>
                  </div>
                  <span className="shrink-0 font-medium text-slate-900">
                    {formatCurrency(item.price * item.quantity)}
                  </span>
                </div>
              ))}
            </div>

            <div className="mt-5 space-y-2.5 border-b border-slate-100 pb-5 text-sm">
              <div className="flex items-center justify-between text-slate-600">
                <span>{st.checkout.subtotal}</span>
                <span className="font-medium text-slate-900">
                  {formatCurrency(subtotal)}
                </span>
              </div>
              <div className="flex items-center justify-between text-slate-600">
                <span>{st.checkout.deliveryFee}</span>
                <span className="font-medium text-slate-900">
                  {formatCurrency(DELIVERY_FEE)}
                </span>
              </div>
            </div>

            <div className="mt-5 flex items-center justify-between">
              <span className="text-base font-semibold text-slate-900">
                {st.checkout.total}
              </span>
              <span className="text-xl font-bold text-slate-900">
                {formatCurrency(total)}
              </span>
            </div>
          </aside>
        </div>
      </div>
    </main>
  );
}
