'use client';

import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import AdminLoginForm from '@/components/AdminLoginForm';
import AdminNav from '@/components/AdminNav';
import {
  formatCurrency,
  formatDateTime,
  useLanguage,
} from '@/context/LanguageContext';
import { adminTranslations } from '@/lib/adminTranslations';
import type { Locale } from '@/lib/translations';
import type { Order, OrderStatus } from '@/types/order';
import {
  API_BASE,
  AdminSession,
  ForbiddenError,
  UnauthorizedError,
  canManageOrders,
  canReadOrders,
  clearAdminSession,
  getAdminAuthHeaders,
  getDefaultAdminPath,
  getStoredAdminSession,
  verifyStaffSession,
} from '@/lib/adminAuth';

type OrderNotice = {
  orderNumber: string;
  status: OrderStatus;
} | null;

const ORDER_STATUSES: OrderStatus[] = [
  'pending',
  'confirmed',
  'shipped',
  'delivered',
  'cancelled',
];

const STATUS_STYLES: Record<OrderStatus, string> = {
  pending: 'bg-amber-50 text-amber-700 border-amber-200',
  confirmed: 'bg-sky-50 text-sky-700 border-sky-200',
  shipped: 'bg-indigo-50 text-indigo-700 border-indigo-200',
  delivered: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  cancelled: 'bg-rose-50 text-rose-700 border-rose-200',
};

async function fetchOrdersFromApi(
  token: string,
  messages: {
    sessionExpired: string;
    noPermission: string;
    loadError: string;
  },
  signal?: AbortSignal
): Promise<Order[]> {
  const response = await fetch(`${API_BASE}/orders`, {
    cache: 'no-store',
    headers: getAdminAuthHeaders(token),
    signal,
  });

  const payload = (await response.json().catch(() => null)) as {
    data?: Order[];
    message?: string;
  } | null;

  if (response.status === 401) {
    throw new UnauthorizedError(payload?.message ?? messages.sessionExpired);
  }

  if (response.status === 403) {
    throw new ForbiddenError(payload?.message ?? messages.noPermission);
  }

  if (!response.ok || !Array.isArray(payload?.data)) {
    throw new Error(payload?.message ?? messages.loadError);
  }

  return payload.data;
}

export default function AdminOrdersPage() {
  const router = useRouter();
  const { locale, t } = useLanguage();
  const at = adminTranslations[locale];

  const localeRef = useRef<Locale>(locale);
  useEffect(() => {
    localeRef.current = locale;
  }, [locale]);

  const [authChecked, setAuthChecked] = useState(false);
  const [session, setSession] = useState<AdminSession | null>(null);
  const [sessionMessage, setSessionMessage] = useState<string | null>(null);

  const [orders, setOrders] = useState<Order[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<OrderNotice>(null);
  const [filterStatus, setFilterStatus] = useState<'all' | OrderStatus>('all');
  const [updatingId, setUpdatingId] = useState<number | null>(null);

  function handleUnauthorized(message: string) {
    clearAdminSession();
    setSession(null);
    setOrders([]);
    setNotice(null);
    setError(null);
    setSessionMessage(message);
  }

  useEffect(() => {
    const controller = new AbortController();
    const stored = getStoredAdminSession();

    if (!stored) {
      queueMicrotask(() => {
        if (!controller.signal.aborted) {
          setAuthChecked(true);
          setLoading(false);
        }
      });
      return () => controller.abort();
    }

    (async () => {
      const currentAt = adminTranslations[localeRef.current];
      try {
        const verified = await verifyStaffSession(stored, controller.signal);
        if (controller.signal.aborted) return;
        setSession(verified);

        if (!canReadOrders(verified.role)) {
          setOrders([]);
          setError(null);
          return;
        }

        const data = await fetchOrdersFromApi(
          verified.token,
          {
            sessionExpired: currentAt.common.sessionExpired,
            noPermission: currentAt.orders.noPermissionError,
            loadError: currentAt.orders.loadError,
          },
          controller.signal
        );
        if (controller.signal.aborted) return;
        setOrders(data);
        setError(null);
      } catch (err: unknown) {
        if (controller.signal.aborted) return;
        if (err instanceof UnauthorizedError) {
          clearAdminSession();
          setSession(null);
          setOrders([]);
          setSessionMessage(err.message);
          return;
        }
        setSession(stored);
        setError(
          err instanceof Error ? err.message : currentAt.common.connectionError
        );
      } finally {
        if (!controller.signal.aborted) {
          setAuthChecked(true);
          setLoading(false);
        }
      }
    })();

    return () => controller.abort();
  }, []);

  async function handleLoginSuccess(newSession: AdminSession) {
    setSession(newSession);
    setSessionMessage(null);
    setError(null);
    setNotice(null);

    if (!canReadOrders(newSession.role)) {
      setLoading(false);
      router.replace(getDefaultAdminPath(newSession.role));
      return;
    }

    setLoading(true);

    try {
      const data = await fetchOrdersFromApi(newSession.token, {
        sessionExpired: at.common.sessionExpired,
        noPermission: at.orders.noPermissionError,
        loadError: at.orders.loadError,
      });
      setOrders(data);
    } catch (err: unknown) {
      if (err instanceof UnauthorizedError) {
        handleUnauthorized(err.message);
        return;
      }
      setError(err instanceof Error ? err.message : at.orders.loadError);
    } finally {
      setLoading(false);
    }
  }

  function handleLogout() {
    clearAdminSession();
    setSession(null);
    setOrders([]);
    setFilterStatus('all');
    setNotice(null);
    setError(null);
    setSessionMessage(at.common.loggedOut);
  }

  async function handleRefresh() {
    if (!session || !canReadOrders(session.role)) return;

    setRefreshing(true);
    setError(null);
    setNotice(null);

    try {
      const data = await fetchOrdersFromApi(session.token, {
        sessionExpired: at.common.sessionExpired,
        noPermission: at.orders.noPermissionError,
        loadError: at.orders.refreshError,
      });
      setOrders(data);
    } catch (err: unknown) {
      if (err instanceof UnauthorizedError) {
        handleUnauthorized(err.message);
        return;
      }
      setError(err instanceof Error ? err.message : at.orders.refreshError);
    } finally {
      setRefreshing(false);
    }
  }

  async function handleStatusChange(order: Order, nextStatus: OrderStatus) {
    if (
      !session ||
      !canManageOrders(session.role) ||
      nextStatus === order.status
    ) {
      return;
    }

    if (nextStatus === 'cancelled') {
      const ok = window.confirm(at.orders.confirmCancel(order.orderNumber));
      if (!ok) return;
    }

    setUpdatingId(order.id);
    setError(null);
    setNotice(null);

    try {
      const response = await fetch(`${API_BASE}/orders/${order.id}/status`, {
        method: 'PATCH',
        headers: getAdminAuthHeaders(session.token, true),
        body: JSON.stringify({ status: nextStatus }),
      });

      const payload = (await response.json().catch(() => null)) as {
        data?: Order;
        message?: string;
      } | null;

      if (response.status === 401) {
        handleUnauthorized(payload?.message ?? at.common.sessionExpired);
        return;
      }

      if (!response.ok || !payload?.data) {
        throw new Error(payload?.message ?? at.orders.updateError);
      }

      const updatedOrder = payload.data;
      setOrders((prev) =>
        prev.map((item) => (item.id === updatedOrder.id ? updatedOrder : item))
      );
      setNotice({
        orderNumber: updatedOrder.orderNumber,
        status: updatedOrder.status,
      });
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : at.orders.updateError);
    } finally {
      setUpdatingId(null);
    }
  }

  if (!authChecked) {
    return (
      <main className="mx-auto max-w-6xl px-4 py-16 text-center text-sm text-slate-500">
        {at.common.checkingSession}
      </main>
    );
  }

  if (!session) {
    return (
      <AdminLoginForm
        onSuccess={handleLoginSuccess}
        sessionMessage={sessionMessage}
        subtitle={at.orders.loginSubtitle}
      />
    );
  }

  const allowReadOrders = canReadOrders(session.role);
  const allowManageOrders = canManageOrders(session.role);

  if (!allowReadOrders) {
    return (
      <main className="mx-auto max-w-6xl px-4 py-8 sm:px-6">
        <AdminNav
          session={session}
          title={at.orders.title}
          subtitle={at.orders.deniedSubtitle}
          onLogout={handleLogout}
        />

        <div className="rounded-xl border border-amber-200 bg-amber-50 p-6 text-sm text-amber-900">
          <p className="font-medium">{at.orders.deniedTitle}</p>
          <p className="mt-1 text-amber-800">{at.orders.deniedBody}</p>
          <Link
            href="/admin/products"
            className="mt-4 inline-flex rounded-lg bg-slate-900 px-4 py-2 text-sm font-medium text-white hover:bg-slate-800"
          >
            {at.orders.goToProducts}
          </Link>
        </div>
      </main>
    );
  }

  const countsByStatus = orders.reduce(
    (acc, order) => {
      acc[order.status] += 1;
      return acc;
    },
    {
      pending: 0,
      confirmed: 0,
      shipped: 0,
      delivered: 0,
      cancelled: 0,
    } satisfies Record<OrderStatus, number>
  );

  const activeRevenue = orders
    .filter((order) => order.status !== 'cancelled')
    .reduce((sum, order) => sum + order.total, 0);

  const filteredOrders =
    filterStatus === 'all'
      ? orders
      : orders.filter((order) => order.status === filterStatus);

  return (
    <main className="mx-auto max-w-6xl px-4 py-8 sm:px-6">
      <AdminNav
        session={session}
        title={at.orders.title}
        subtitle={at.orders.subtitle}
        onLogout={handleLogout}
        onRefresh={handleRefresh}
        refreshDisabled={loading}
        refreshing={refreshing}
        ordersCount={orders.length}
      />

      {!allowManageOrders && (
        <div className="mb-5 rounded-lg border border-sky-200 bg-sky-50 px-4 py-3 text-sm text-sky-800">
          {at.orders.readOnlyNotice}
        </div>
      )}

      {/* সংক্ষিপ্ত পরিসংখ্যান */}
      <section className="mb-6 grid grid-cols-2 gap-4 sm:grid-cols-4">
        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <p className="text-xs font-medium text-slate-500">
            {at.orders.stats.totalOrders}
          </p>
          <p className="mt-1 text-2xl font-semibold text-slate-900">
            {orders.length}
          </p>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <p className="text-xs font-medium text-slate-500">
            {at.orders.stats.pending}
          </p>
          <p className="mt-1 text-2xl font-semibold text-amber-600">
            {countsByStatus.pending}
          </p>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <p className="text-xs font-medium text-slate-500">
            {at.orders.stats.delivered}
          </p>
          <p className="mt-1 text-2xl font-semibold text-emerald-600">
            {countsByStatus.delivered}
          </p>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <p className="text-xs font-medium text-slate-500">
            {at.orders.stats.activeRevenue}
          </p>
          <p className="mt-1 text-2xl font-semibold text-slate-900">
            {formatCurrency(activeRevenue)}
          </p>
        </div>
      </section>

      {/* ফিল্টার ট্যাব */}
      <div className="mb-6 flex flex-wrap gap-2">
        <button
          type="button"
          onClick={() => setFilterStatus('all')}
          className={`rounded-full px-3.5 py-1.5 text-sm font-medium transition ${
            filterStatus === 'all'
              ? 'bg-slate-900 text-white'
              : 'border border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
          }`}
        >
          {at.orders.filterAll} ({orders.length})
        </button>

        {ORDER_STATUSES.map((status) => (
          <button
            key={status}
            type="button"
            onClick={() => setFilterStatus(status)}
            className={`rounded-full px-3.5 py-1.5 text-sm font-medium transition ${
              filterStatus === status
                ? 'bg-slate-900 text-white'
                : 'border border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
            }`}
          >
            {t.orderStatus[status]} ({countsByStatus[status]})
          </button>
        ))}
      </div>

      {/* নোটিস / এরর */}
      {notice && (
        <div className="mb-5 rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800">
          {at.orders.statusUpdatedNotice(
            notice.orderNumber,
            t.orderStatus[notice.status]
          )}
        </div>
      )}

      {error && (
        <div className="mb-5 rounded-lg border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
          {error}
        </div>
      )}

      {/* অর্ডার তালিকা */}
      {loading ? (
        <div className="rounded-xl border border-slate-200 bg-white p-10 text-center text-sm text-slate-500">
          {at.orders.loading}
        </div>
      ) : filteredOrders.length === 0 ? (
        <div className="rounded-xl border border-dashed border-slate-300 bg-white p-10 text-center text-sm text-slate-500">
          {at.orders.empty}
        </div>
      ) : (
        <div className="space-y-4">
          {filteredOrders.map((order) => {
            const isUpdating = updatingId === order.id;
            const isLocked = order.status === 'cancelled';

            return (
              <article
                key={order.id}
                className="rounded-xl border border-slate-200 bg-white p-5"
              >
                <div className="flex flex-col gap-4 border-b border-slate-100 pb-4 sm:flex-row sm:items-center sm:justify-between">
                  <div>
                    <div className="flex flex-wrap items-center gap-2.5">
                      <h2 className="text-base font-semibold text-slate-900">
                        {order.orderNumber}
                      </h2>
                      <span
                        className={`rounded-full border px-2.5 py-0.5 text-xs font-medium ${STATUS_STYLES[order.status]}`}
                      >
                        {t.orderStatus[order.status]}
                      </span>
                    </div>
                    <p className="mt-1 text-xs text-slate-500">
                      {formatDateTime(order.createdAt, locale)} ·{' '}
                      {at.orders.codLabel}
                    </p>
                  </div>

                  {allowManageOrders && (
                    <div className="flex items-center gap-2">
                      <label
                        htmlFor={`status-${order.id}`}
                        className="text-xs font-medium text-slate-500"
                      >
                        {at.orders.statusLabel}
                      </label>
                      <select
                        id={`status-${order.id}`}
                        value={order.status}
                        disabled={isUpdating || isLocked}
                        onChange={(e) =>
                          handleStatusChange(
                            order,
                            e.target.value as OrderStatus
                          )
                        }
                        className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm text-slate-800 focus:border-slate-500 focus:outline-none disabled:cursor-not-allowed disabled:bg-slate-100 disabled:text-slate-400"
                      >
                        {ORDER_STATUSES.map((status) => (
                          <option
                            key={status}
                            value={status}
                            disabled={
                              order.status === 'delivered' &&
                              status === 'cancelled'
                            }
                          >
                            {t.orderStatus[status]}
                          </option>
                        ))}
                      </select>
                      {isUpdating && (
                        <span className="text-xs text-slate-500">
                          {at.orders.savingStatus}
                        </span>
                      )}
                    </div>
                  )}
                </div>

                <div className="mt-4 grid gap-5 md:grid-cols-2">
                  {/* ক্রেতার তথ্য */}
                  <div className="text-sm text-slate-700">
                    <p className="mb-1.5 text-xs font-semibold uppercase tracking-wide text-slate-400">
                      {at.orders.customerSection}
                    </p>
                    <p className="font-medium text-slate-900">
                      {order.customer.name}
                    </p>
                    <p className="mt-0.5">{order.customer.phone}</p>
                    <p className="mt-0.5 text-slate-600">
                      {order.customer.address}
                    </p>
                    {order.customer.note && (
                      <p className="mt-2 rounded-md bg-slate-50 px-3 py-2 text-xs text-slate-600">
                        {at.orders.notePrefix} {order.customer.note}
                      </p>
                    )}
                  </div>

                  {/* পণ্যের তালিকা ও হিসাব */}
                  <div className="text-sm">
                    <p className="mb-1.5 text-xs font-semibold uppercase tracking-wide text-slate-400">
                      {at.orders.itemsSection}
                    </p>
                    <ul className="space-y-2 text-slate-700">
                      {order.items.map((item, idx) => (
                        <li
                          key={`${order.id}-${item.productId ?? 'deleted'}-${item.variantId ?? 'base'}-${idx}`}
                          className="flex items-start justify-between gap-3"
                        >
                          <div className="min-w-0">
                            <p>
                              {item.name}{' '}
                              <span className="text-slate-400">
                                × {item.quantity}
                              </span>
                            </p>
                            {(item.variantLabel || item.sku) && (
                              <p className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-slate-500">
                                {item.variantLabel && (
                                  <span>
                                    {at.orders.variantPrefix}{' '}
                                    {item.variantLabel}
                                  </span>
                                )}
                                {item.sku && (
                                  <span>
                                    {at.orders.skuPrefix}{' '}
                                    <code className="rounded bg-slate-100 px-1 py-0.5 text-[11px] text-slate-700">
                                      {item.sku}
                                    </code>
                                  </span>
                                )}
                              </p>
                            )}
                          </div>
                          <span className="shrink-0 font-medium text-slate-800">
                            {formatCurrency(item.lineTotal)}
                          </span>
                        </li>
                      ))}
                    </ul>

                    <div className="mt-3 space-y-1 border-t border-slate-100 pt-2.5 text-xs text-slate-500">
                      <div className="flex justify-between">
                        <span>{at.orders.subtotal}</span>
                        <span>{formatCurrency(order.subtotal)}</span>
                      </div>
                      <div className="flex justify-between">
                        <span>{at.orders.deliveryFee}</span>
                        <span>{formatCurrency(order.deliveryFee)}</span>
                      </div>
                      <div className="flex justify-between pt-1 text-sm font-semibold text-slate-900">
                        <span>{at.orders.total}</span>
                        <span>{formatCurrency(order.total)}</span>
                      </div>
                    </div>
                  </div>
                </div>

                {isLocked && (
                  <p className="mt-3 text-xs text-rose-600">
                    {at.orders.cancelledLockedNote}
                  </p>
                )}
              </article>
            );
          })}
        </div>
      )}
    </main>
  );
}
