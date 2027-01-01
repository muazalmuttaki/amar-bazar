'use client';

import { FormEvent, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import AdminLoginForm from '@/components/AdminLoginForm';
import AdminNav from '@/components/AdminNav';
import {
  formatCurrency,
  formatDateTime,
  useLanguage,
} from '@/context/LanguageContext';
import {
  AdminTranslations,
  adminTranslations,
} from '@/lib/adminTranslations';
import type { Locale, TranslationDictionary } from '@/lib/translations';
import {
  API_BASE,
  AdminSession,
  ForbiddenError,
  ROLE_STYLES,
  STAFF_ROLES,
  UnauthorizedError,
  UserRole,
  canReadAuditLogs,
  clearAdminSession,
  getAdminAuthHeaders,
  getDefaultAdminPath,
  getStoredAdminSession,
  verifyStaffSession,
} from '@/lib/adminAuth';

interface AuditLogEntry {
  id: number;
  userId: number | null;
  userName: string | null;
  userEmail: string;
  userRole: UserRole;
  action: string;
  targetType: string;
  targetId: string | null;
  details: unknown;
  createdAt: string;
}

interface AuditLogsResponse {
  count: number;
  total: number;
  page: number;
  limit: number;
  totalPages: number;
  data: AuditLogEntry[];
}

interface LogFilters {
  search: string;
  action: string;
  targetType: string;
  role: string;
  limit: string;
}

type SessionNotice =
  | { kind: 'loggedOut' }
  | { kind: 'custom'; text: string }
  | null;

const DEFAULT_FILTERS: LogFilters = {
  search: '',
  action: 'all',
  targetType: 'all',
  role: 'all',
  limit: '25',
};

const TARGET_OPTION_VALUES = [
  'Order',
  'Product',
  'Category',
  'Brand',
  'Media',
  'User',
] as const;

const ACTION_OPTION_VALUES = [
  'STAFF_LOGIN',
  'ORDER_STATUS_UPDATED',
  'PRODUCT_CREATED',
  'PRODUCT_UPDATED',
  'PRODUCT_DELETED',
  'PRODUCT_IMAGE_ADDED',
  'PRODUCT_PRIMARY_IMAGE_UPDATED',
  'PRODUCT_IMAGE_DELETED',
  'PRODUCT_IMAGES_REORDERED',
  'PRODUCT_VARIANT_CREATED',
  'PRODUCT_VARIANT_UPDATED',
  'PRODUCT_VARIANT_DELETED',
  'CATEGORY_CREATED',
  'CATEGORY_UPDATED',
  'CATEGORY_DELETED',
  'BRAND_CREATED',
  'BRAND_UPDATED',
  'BRAND_DELETED',
  'IMAGE_UPLOADED',
  'IMAGE_BATCH_UPLOADED',
  'IMAGE_DELETED',
  'USER_CREATED',
  'USER_UPDATED',
  'USER_PASSWORD_RESET',
] as const;

const ACTION_STYLES: Record<string, string> = {
  STAFF_LOGIN: 'border-slate-200 bg-slate-50 text-slate-700',
  ORDER_STATUS_UPDATED: 'border-sky-200 bg-sky-50 text-sky-700',
  PRODUCT_CREATED: 'border-emerald-200 bg-emerald-50 text-emerald-700',
  PRODUCT_UPDATED: 'border-amber-200 bg-amber-50 text-amber-700',
  PRODUCT_DELETED: 'border-rose-200 bg-rose-50 text-rose-700',
  PRODUCT_IMAGE_ADDED: 'border-teal-200 bg-teal-50 text-teal-700',
  PRODUCT_PRIMARY_IMAGE_UPDATED: 'border-sky-200 bg-sky-50 text-sky-700',
  PRODUCT_IMAGE_DELETED: 'border-rose-200 bg-rose-50 text-rose-700',
  PRODUCT_IMAGES_REORDERED: 'border-slate-200 bg-slate-50 text-slate-700',
  PRODUCT_VARIANT_CREATED: 'border-emerald-200 bg-emerald-50 text-emerald-700',
  PRODUCT_VARIANT_UPDATED: 'border-amber-200 bg-amber-50 text-amber-700',
  PRODUCT_VARIANT_DELETED: 'border-rose-200 bg-rose-50 text-rose-700',
  CATEGORY_CREATED: 'border-emerald-200 bg-emerald-50 text-emerald-700',
  CATEGORY_UPDATED: 'border-amber-200 bg-amber-50 text-amber-700',
  CATEGORY_DELETED: 'border-rose-200 bg-rose-50 text-rose-700',
  BRAND_CREATED: 'border-emerald-200 bg-emerald-50 text-emerald-700',
  BRAND_UPDATED: 'border-amber-200 bg-amber-50 text-amber-700',
  BRAND_DELETED: 'border-rose-200 bg-rose-50 text-rose-700',
  IMAGE_UPLOADED: 'border-teal-200 bg-teal-50 text-teal-700',
  IMAGE_BATCH_UPLOADED: 'border-teal-200 bg-teal-50 text-teal-700',
  IMAGE_DELETED: 'border-rose-200 bg-rose-50 text-rose-700',
  USER_CREATED: 'border-emerald-200 bg-emerald-50 text-emerald-700',
  USER_UPDATED: 'border-indigo-200 bg-indigo-50 text-indigo-700',
  USER_PASSWORD_RESET: 'border-rose-200 bg-rose-50 text-rose-700',
};

function hasOwn<T extends object>(
  obj: T,
  key: string
): key is keyof T & string {
  return Object.prototype.hasOwnProperty.call(obj, key);
}

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function isChangePair(
  value: unknown
): value is { from: unknown; to: unknown } {
  return isPlainObject(value) && 'from' in value && 'to' in value;
}

function formatFieldLabel(key: string, at: AdminTranslations): string {
  return hasOwn(at.logs.fields, key) ? at.logs.fields[key] : key;
}

function formatDetailValue(
  key: string,
  value: unknown,
  locale: Locale,
  at: AdminTranslations,
  t: TranslationDictionary
): string {
  if (value === null || value === undefined || value === '') return '—';

  if (key === 'role' && typeof value === 'string' && hasOwn(t.roles, value)) {
    return t.roles[value];
  }

  if (
    (key === 'fromStatus' || key === 'toStatus') &&
    typeof value === 'string' &&
    hasOwn(t.orderStatus, value)
  ) {
    return t.orderStatus[value];
  }

  if (key === 'isActive' && typeof value === 'boolean') {
    return value ? at.common.active : at.common.inactive;
  }

  if (key === 'price' && typeof value === 'number') {
    return formatCurrency(value);
  }

  if (
    (key === 'stock' ||
      key === 'syncedTotalStock' ||
      key === 'restockedUnits') &&
    typeof value === 'number'
  ) {
    return locale === 'bn' ? `${value}টি` : String(value);
  }

  if (typeof value === 'boolean') {
    return value ? at.logs.yes : at.logs.no;
  }

  if (typeof value === 'string' || typeof value === 'number') {
    return String(value);
  }

  if (Array.isArray(value)) {
    if (value.length === 0) return '—';
    const allPrimitive = value.every(
      (item) => typeof item === 'string' || typeof item === 'number'
    );
    if (allPrimitive) {
      return value.join(', ');
    }
  }

  return JSON.stringify(value);
}

function renderAuditDetails(
  details: unknown,
  locale: Locale,
  at: AdminTranslations,
  t: TranslationDictionary
) {
  if (details === null || details === undefined) {
    return null;
  }

  if (!isPlainObject(details)) {
    return (
      <pre className="mt-3 overflow-x-auto rounded-lg bg-slate-50 px-3 py-2 text-xs text-slate-600">
        {JSON.stringify(details, null, 2)}
      </pre>
    );
  }

  const entries = Object.entries(details).filter(([key]) => key !== 'changes');
  const changesRaw = details.changes;
  const changeEntries = isPlainObject(changesRaw)
    ? Object.entries(changesRaw)
    : null;

  if (entries.length === 0 && !changeEntries) {
    return null;
  }

  return (
    <div className="mt-3 space-y-2 rounded-lg bg-slate-50 px-3.5 py-2.5 text-xs text-slate-700">
      {entries.length > 0 && (
        <div className="flex flex-wrap gap-x-4 gap-y-1">
          {entries.map(([key, value]) => (
            <span key={key} className="break-all">
              <span className="font-medium text-slate-500">
                {formatFieldLabel(key, at)}:
              </span>{' '}
              <span className="text-slate-900">
                {formatDetailValue(key, value, locale, at, t)}
              </span>
            </span>
          ))}
        </div>
      )}

      {changeEntries && (
        <div
          className={
            entries.length > 0 ? 'border-t border-slate-200 pt-2' : ''
          }
        >
          {changeEntries.length === 0 ? (
            <p className="text-slate-500">{at.logs.noFieldChanges}</p>
          ) : (
            <ul className="space-y-1">
              {changeEntries.map(([field, changeValue]) => (
                <li key={field} className="break-all">
                  <span className="font-medium text-slate-600">
                    {formatFieldLabel(field, at)}:
                  </span>{' '}
                  {isChangePair(changeValue) ? (
                    <>
                      <span className="text-slate-500">
                        {formatDetailValue(
                          field,
                          changeValue.from,
                          locale,
                          at,
                          t
                        )}
                      </span>{' '}
                      <span className="text-slate-400">→</span>{' '}
                      <span className="font-medium text-slate-900">
                        {formatDetailValue(
                          field,
                          changeValue.to,
                          locale,
                          at,
                          t
                        )}
                      </span>
                    </>
                  ) : (
                    <span className="text-slate-900">
                      {formatDetailValue(field, changeValue, locale, at, t)}
                    </span>
                  )}
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </div>
  );
}

async function fetchAuditLogsFromApi(
  token: string,
  filters: LogFilters,
  page: number,
  messages: {
    sessionExpired: string;
    noPermission: string;
    loadError: string;
  },
  signal?: AbortSignal
): Promise<AuditLogsResponse> {
  const params = new URLSearchParams();
  params.set('page', String(page));
  params.set('limit', filters.limit);

  const search = filters.search.trim();
  if (search) params.set('search', search);
  if (filters.action !== 'all') params.set('action', filters.action);
  if (filters.targetType !== 'all') params.set('targetType', filters.targetType);
  if (filters.role !== 'all') params.set('role', filters.role);

  const response = await fetch(
    `${API_BASE}/admin/audit-logs?${params.toString()}`,
    {
      cache: 'no-store',
      headers: getAdminAuthHeaders(token),
      signal,
    }
  );

  const payload = (await response.json().catch(() => null)) as
    | (Partial<AuditLogsResponse> & { message?: string })
    | null;

  if (response.status === 401) {
    throw new UnauthorizedError(payload?.message ?? messages.sessionExpired);
  }

  if (response.status === 403) {
    throw new ForbiddenError(payload?.message ?? messages.noPermission);
  }

  if (!response.ok || !Array.isArray(payload?.data)) {
    throw new Error(payload?.message ?? messages.loadError);
  }

  return {
    count:
      typeof payload.count === 'number' ? payload.count : payload.data.length,
    total:
      typeof payload.total === 'number' ? payload.total : payload.data.length,
    page: typeof payload.page === 'number' ? payload.page : page,
    limit:
      typeof payload.limit === 'number' ? payload.limit : Number(filters.limit),
    totalPages:
      typeof payload.totalPages === 'number' ? payload.totalPages : 1,
    data: payload.data,
  };
}

export default function AdminAuditLogsPage() {
  const router = useRouter();
  const { locale, t } = useLanguage();
  const at = adminTranslations[locale];

  const localeRef = useRef<Locale>(locale);
  useEffect(() => {
    localeRef.current = locale;
  }, [locale]);

  const activeFetchRef = useRef<AbortController | null>(null);

  const [authChecked, setAuthChecked] = useState(false);
  const [session, setSession] = useState<AdminSession | null>(null);
  const [sessionNotice, setSessionNotice] = useState<SessionNotice>(null);

  const [logs, setLogs] = useState<AuditLogEntry[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);

  const [draftFilters, setDraftFilters] = useState<LogFilters>(DEFAULT_FILTERS);
  const [appliedFilters, setAppliedFilters] =
    useState<LogFilters>(DEFAULT_FILTERS);

  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  function abortActiveFetch() {
    if (activeFetchRef.current) {
      activeFetchRef.current.abort();
      activeFetchRef.current = null;
    }
  }

  function handleUnauthorized(nextSessionNotice: SessionNotice) {
    abortActiveFetch();
    clearAdminSession();
    setSession(null);
    setLogs([]);
    setTotal(0);
    setPage(1);
    setTotalPages(1);
    setError(null);
    setSessionNotice(nextSessionNotice);
  }

  async function loadLogs(
    token: string,
    filters: LogFilters,
    targetPage: number,
    isRefresh = false
  ) {
    abortActiveFetch();
    const controller = new AbortController();
    activeFetchRef.current = controller;

    if (isRefresh) {
      setRefreshing(true);
    } else {
      setLoading(true);
    }
    setError(null);

    try {
      const result = await fetchAuditLogsFromApi(
        token,
        filters,
        targetPage,
        {
          sessionExpired: at.common.sessionExpired,
          noPermission: at.logs.errors.noPermission,
          loadError: at.logs.errors.load,
        },
        controller.signal
      );
      if (controller.signal.aborted) return;

      setLogs(result.data);
      setTotal(result.total);
      setPage(result.page);
      setTotalPages(result.totalPages);
      setAppliedFilters(filters);
    } catch (err: unknown) {
      if (controller.signal.aborted) return;
      if (err instanceof UnauthorizedError) {
        handleUnauthorized({ kind: 'custom', text: err.message });
        return;
      }
      setError(err instanceof Error ? err.message : at.logs.errors.load);
    } finally {
      if (activeFetchRef.current === controller) {
        activeFetchRef.current = null;
      }
      if (!controller.signal.aborted) {
        setLoading(false);
        setRefreshing(false);
      }
    }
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
      return () => {
        controller.abort();
        abortActiveFetch();
      };
    }

    (async () => {
      const currentAt = adminTranslations[localeRef.current];
      try {
        const verified = await verifyStaffSession(stored, controller.signal);
        if (controller.signal.aborted) return;
        setSession(verified);

        if (!canReadAuditLogs(verified.role)) {
          setLogs([]);
          setError(null);
          return;
        }

        const result = await fetchAuditLogsFromApi(
          verified.token,
          DEFAULT_FILTERS,
          1,
          {
            sessionExpired: currentAt.common.sessionExpired,
            noPermission: currentAt.logs.errors.noPermission,
            loadError: currentAt.logs.errors.load,
          },
          controller.signal
        );
        if (controller.signal.aborted) return;

        setLogs(result.data);
        setTotal(result.total);
        setPage(result.page);
        setTotalPages(result.totalPages);
        setError(null);
      } catch (err: unknown) {
        if (controller.signal.aborted) return;
        if (err instanceof UnauthorizedError) {
          clearAdminSession();
          setSession(null);
          setLogs([]);
          setSessionNotice({ kind: 'custom', text: err.message });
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

    return () => {
      controller.abort();
      abortActiveFetch();
    };
  }, []);

  async function handleLoginSuccess(newSession: AdminSession) {
    setSession(newSession);
    setSessionNotice(null);
    setError(null);

    if (!canReadAuditLogs(newSession.role)) {
      setLoading(false);
      router.replace(getDefaultAdminPath(newSession.role));
      return;
    }

    setDraftFilters(DEFAULT_FILTERS);
    await loadLogs(newSession.token, DEFAULT_FILTERS, 1);
  }

  function handleLogout() {
    abortActiveFetch();
    clearAdminSession();
    setSession(null);
    setLogs([]);
    setTotal(0);
    setPage(1);
    setTotalPages(1);
    setDraftFilters(DEFAULT_FILTERS);
    setAppliedFilters(DEFAULT_FILTERS);
    setError(null);
    setSessionNotice({ kind: 'loggedOut' });
  }

  function handleRefresh() {
    if (!session || !canReadAuditLogs(session.role)) return;
    void loadLogs(session.token, appliedFilters, page, true);
  }

  function handleFilterSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!session || !canReadAuditLogs(session.role)) return;
    void loadLogs(session.token, { ...draftFilters }, 1);
  }

  function handleResetFilters() {
    if (!session || !canReadAuditLogs(session.role)) return;
    setDraftFilters(DEFAULT_FILTERS);
    void loadLogs(session.token, DEFAULT_FILTERS, 1);
  }

  function handlePageChange(nextPage: number) {
    if (!session || !canReadAuditLogs(session.role)) return;
    if (nextPage < 1 || nextPage > totalPages || nextPage === page) return;
    void loadLogs(session.token, appliedFilters, nextPage);
  }

  const sessionMessageText = sessionNotice
    ? sessionNotice.kind === 'loggedOut'
      ? at.common.loggedOut
      : sessionNotice.text
    : null;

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
        sessionMessage={sessionMessageText}
        subtitle={at.logs.loginSubtitle}
      />
    );
  }

  if (!canReadAuditLogs(session.role)) {
    const fallbackPath = getDefaultAdminPath(session.role);
    return (
      <main className="mx-auto max-w-6xl px-4 py-8 sm:px-6">
        <AdminNav
          session={session}
          title={at.logs.title}
          subtitle={at.logs.deniedSubtitle}
          onLogout={handleLogout}
        />

        <div className="rounded-xl border border-amber-200 bg-amber-50 p-6 text-sm text-amber-900">
          <p className="font-medium">{at.logs.deniedTitle}</p>
          <p className="mt-1 text-amber-800">{at.logs.deniedBody}</p>
          <Link
            href={fallbackPath}
            className="mt-4 inline-flex rounded-lg bg-slate-900 px-4 py-2 text-sm font-medium text-white hover:bg-slate-800"
          >
            {at.common.goToAuthorizedPage}
          </Link>
        </div>
      </main>
    );
  }

  return (
    <main className="mx-auto max-w-6xl px-4 py-8 sm:px-6">
      <AdminNav
        session={session}
        title={at.logs.title}
        subtitle={at.logs.subtitle}
        onLogout={handleLogout}
        onRefresh={handleRefresh}
        refreshDisabled={loading}
        refreshing={refreshing}
      />

      {/* সংক্ষিপ্ত পরিসংখ্যান */}
      <section className="mb-6 grid grid-cols-3 gap-4">
        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <p className="text-xs font-medium text-slate-500">
            {at.logs.stats.totalRecords}
          </p>
          <p className="mt-1 text-2xl font-semibold text-slate-900">{total}</p>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <p className="text-xs font-medium text-slate-500">
            {at.logs.stats.onThisPage}
          </p>
          <p className="mt-1 text-2xl font-semibold text-slate-900">
            {logs.length}
          </p>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <p className="text-xs font-medium text-slate-500">
            {at.logs.stats.page}
          </p>
          <p className="mt-1 text-2xl font-semibold text-slate-900">
            {page} / {totalPages}
          </p>
        </div>
      </section>

      {/* ফিল্টার ফর্ম */}
      <form
        onSubmit={handleFilterSubmit}
        className="mb-6 rounded-xl border border-slate-200 bg-white p-4 sm:p-5"
      >
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
          <div className="sm:col-span-2 lg:col-span-1">
            <label
              htmlFor="log-search"
              className="mb-1 block text-xs font-medium text-slate-700"
            >
              {at.logs.filters.searchLabel}
            </label>
            <input
              id="log-search"
              type="text"
              value={draftFilters.search}
              onChange={(e) =>
                setDraftFilters({ ...draftFilters, search: e.target.value })
              }
              placeholder={at.logs.filters.searchPlaceholder}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-slate-500 focus:outline-none"
            />
          </div>

          <div>
            <label
              htmlFor="log-action"
              className="mb-1 block text-xs font-medium text-slate-700"
            >
              {at.logs.filters.actionLabel}
            </label>
            <select
              id="log-action"
              value={draftFilters.action}
              onChange={(e) =>
                setDraftFilters({ ...draftFilters, action: e.target.value })
              }
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-slate-500 focus:outline-none"
            >
              <option value="all">{at.logs.filters.allActions}</option>
              {ACTION_OPTION_VALUES.map((actionKey) => (
                <option key={actionKey} value={actionKey}>
                  {at.logs.actions[actionKey] ?? actionKey}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label
              htmlFor="log-target"
              className="mb-1 block text-xs font-medium text-slate-700"
            >
              {at.logs.filters.targetLabel}
            </label>
            <select
              id="log-target"
              value={draftFilters.targetType}
              onChange={(e) =>
                setDraftFilters({
                  ...draftFilters,
                  targetType: e.target.value,
                })
              }
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-slate-500 focus:outline-none"
            >
              <option value="all">{at.logs.filters.allTargets}</option>
              {TARGET_OPTION_VALUES.map((targetKey) => (
                <option key={targetKey} value={targetKey}>
                  {at.logs.targets[targetKey]}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label
              htmlFor="log-role"
              className="mb-1 block text-xs font-medium text-slate-700"
            >
              {at.logs.filters.roleLabel}
            </label>
            <select
              id="log-role"
              value={draftFilters.role}
              onChange={(e) =>
                setDraftFilters({ ...draftFilters, role: e.target.value })
              }
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-slate-500 focus:outline-none"
            >
              <option value="all">{at.logs.filters.allRoles}</option>
              {STAFF_ROLES.map((role) => (
                <option key={role} value={role}>
                  {t.roles[role]}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label
              htmlFor="log-limit"
              className="mb-1 block text-xs font-medium text-slate-700"
            >
              {at.logs.filters.limitLabel}
            </label>
            <select
              id="log-limit"
              value={draftFilters.limit}
              onChange={(e) =>
                setDraftFilters({ ...draftFilters, limit: e.target.value })
              }
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-slate-500 focus:outline-none"
            >
              <option value="25">{at.logs.filters.perPageOption(25)}</option>
              <option value="50">{at.logs.filters.perPageOption(50)}</option>
              <option value="100">{at.logs.filters.perPageOption(100)}</option>
            </select>
          </div>
        </div>

        <div className="mt-3 flex flex-wrap items-center gap-2">
          <button
            type="submit"
            disabled={loading || refreshing}
            className="rounded-lg bg-slate-900 px-4 py-2 text-sm font-medium text-white transition hover:bg-slate-800 disabled:opacity-60"
          >
            {at.logs.filters.apply}
          </button>
          <button
            type="button"
            onClick={handleResetFilters}
            disabled={loading || refreshing}
            className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 transition hover:bg-slate-50 disabled:opacity-60"
          >
            {at.logs.filters.reset}
          </button>
        </div>
      </form>

      {/* এরর */}
      {error && (
        <div className="mb-5 rounded-lg border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
          {error}
        </div>
      )}

      {/* লগ তালিকা */}
      {loading ? (
        <div className="rounded-xl border border-slate-200 bg-white p-10 text-center text-sm text-slate-500">
          {at.logs.loading}
        </div>
      ) : logs.length === 0 ? (
        <div className="rounded-xl border border-dashed border-slate-300 bg-white p-10 text-center text-sm text-slate-500">
          {at.logs.empty}
        </div>
      ) : (
        <div className="space-y-3">
          {logs.map((log) => {
            const actionLabel = hasOwn(at.logs.actions, log.action)
              ? at.logs.actions[log.action]
              : log.action;
            const actionStyle = hasOwn(ACTION_STYLES, log.action)
              ? ACTION_STYLES[log.action]
              : 'border-slate-200 bg-slate-50 text-slate-700';
            const targetLabel = hasOwn(at.logs.targets, log.targetType)
              ? at.logs.targets[log.targetType]
              : log.targetType;

            return (
              <article
                key={log.id}
                className="rounded-xl border border-slate-200 bg-white p-4 sm:p-5"
              >
                <div className="flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
                  <div className="flex flex-wrap items-center gap-2">
                    <span
                      className={`rounded-full border px-2.5 py-0.5 text-xs font-medium ${actionStyle}`}
                    >
                      {actionLabel}
                    </span>
                    <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-xs text-slate-600">
                      {targetLabel}
                      {log.targetId ? ` #${log.targetId}` : ''}
                    </span>
                    <span className="font-mono text-[11px] text-slate-400">
                      {log.action}
                    </span>
                  </div>

                  <time className="shrink-0 text-xs text-slate-500">
                    {formatDateTime(log.createdAt, locale)}
                  </time>
                </div>

                <div className="mt-2.5 flex flex-wrap items-center gap-2 text-xs">
                  <span className="font-medium text-slate-800">
                    {log.userName ?? at.logs.fallbackUser}
                  </span>
                  <span className="break-all text-slate-500">
                    ({log.userEmail})
                  </span>
                  <span
                    className={`rounded-full border px-2 py-0.5 font-medium ${ROLE_STYLES[log.userRole]}`}
                  >
                    {t.roles[log.userRole]}
                  </span>
                  <span className="text-slate-400">
                    {at.logs.logIdLabel(log.id)}
                  </span>
                </div>

                {renderAuditDetails(log.details, locale, at, t)}
              </article>
            );
          })}
        </div>
      )}

      {/* পেজিনেশন */}
      {totalPages > 1 && (
        <div className="mt-6 flex items-center justify-between rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm">
          <button
            type="button"
            onClick={() => handlePageChange(page - 1)}
            disabled={loading || refreshing || page <= 1}
            className="rounded-lg border border-slate-300 bg-white px-3.5 py-1.5 text-xs font-medium text-slate-700 transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50"
          >
            {at.logs.pagination.prev}
          </button>

          <span className="text-xs text-slate-600">
            {at.logs.pagination.pageLabel}{' '}
            <span className="font-semibold text-slate-900">{page}</span> /{' '}
            {totalPages} {at.logs.pagination.totalSuffix(total)}
          </span>

          <button
            type="button"
            onClick={() => handlePageChange(page + 1)}
            disabled={loading || refreshing || page >= totalPages}
            className="rounded-lg border border-slate-300 bg-white px-3.5 py-1.5 text-xs font-medium text-slate-700 transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50"
          >
            {at.logs.pagination.next}
          </button>
        </div>
      )}
    </main>
  );
}
