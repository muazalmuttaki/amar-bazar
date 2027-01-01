'use client';

import {
  ChangeEvent,
  FormEvent,
  useCallback,
  useEffect,
  useRef,
  useState,
} from 'react';
import Link from 'next/link';
import AdminLoginForm from '@/components/AdminLoginForm';
import AdminNav from '@/components/AdminNav';
import { useLanguage } from '@/context/LanguageContext';
import { adminTranslations } from '@/lib/adminTranslations';
import {
  API_BASE,
  AdminSession,
  UnauthorizedError,
  canDeleteProducts,
  canEditProducts,
  clearAdminSession,
  getAdminAuthHeaders,
  getDefaultAdminPath,
  getStoredAdminSession,
  verifyStaffSession,
} from '@/lib/adminAuth';
import { Brand, BrandsResponse, UploadImageResponse } from '@/types/product';

function isValidHttpUrl(value: string): boolean {
  try {
    const parsed = new URL(value);
    return parsed.protocol === 'http:' || parsed.protocol === 'https:';
  } catch {
    return false;
  }
}

export default function AdminBrandsPage() {
  const { locale } = useLanguage();
  const at = adminTranslations[locale];

  const [session, setSession] = useState<AdminSession | null>(null);
  const [checkingSession, setCheckingSession] = useState(true);
  const [sessionMessage, setSessionMessage] = useState<string | null>(null);

  const [brands, setBrands] = useState<Brand[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const [editingId, setEditingId] = useState<number | null>(null);
  const [name, setName] = useState('');
  const [slug, setSlug] = useState('');
  const [logo, setLogo] = useState('');
  const [isActive, setIsActive] = useState(true);
  const [pendingPublicId, setPendingPublicId] = useState<string | null>(null);

  const [uploading, setUploading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [busyId, setBusyId] = useState<number | null>(null);

  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const cleanupUploadedLogo = useCallback(
    async (publicId: string | null, token: string) => {
      if (!publicId) return;
      try {
        await fetch(`${API_BASE}/uploads/image`, {
          method: 'DELETE',
          headers: getAdminAuthHeaders(token, true),
          body: JSON.stringify({ publicId }),
        });
      } catch {
        // অস্থায়ী লোগোর ক্লিনআপ ব্যর্থ হলেও UI ফ্লো থামবে না
      }
    },
    []
  );

  const resetForm = useCallback(
    (cleanupPending = false) => {
      if (cleanupPending && pendingPublicId && session) {
        void cleanupUploadedLogo(pendingPublicId, session.token);
      }
      setEditingId(null);
      setName('');
      setSlug('');
      setLogo('');
      setIsActive(true);
      setPendingPublicId(null);
      if (fileInputRef.current) {
        fileInputRef.current.value = '';
      }
    },
    [cleanupUploadedLogo, pendingPublicId, session]
  );

  const handleSessionExpired = useCallback(
    (message?: string) => {
      clearAdminSession();
      setSession(null);
      setBrands([]);
      setEditingId(null);
      setPendingPublicId(null);
      setError(null);
      setNotice(null);
      setSessionMessage(message ?? at.common.sessionExpired);
    },
    [at.common.sessionExpired]
  );

  const handleLogout = useCallback(() => {
    clearAdminSession();
    setSession(null);
    setBrands([]);
    setEditingId(null);
    setPendingPublicId(null);
    setError(null);
    setNotice(null);
    setSessionMessage(at.common.loggedOut);
  }, [at.common.loggedOut]);

  const loadBrands = useCallback(
    async (activeSession: AdminSession, isRefresh = false) => {
      if (!canEditProducts(activeSession.role)) return;

      setLoading(true);
      setError(null);
      if (isRefresh) setNotice(null);

      try {
        const response = await fetch(`${API_BASE}/brands/admin`, {
          cache: 'no-store',
          headers: getAdminAuthHeaders(activeSession.token),
        });

        const payload = (await response.json().catch(() => null)) as
          | (BrandsResponse & { message?: string })
          | null;

        if (response.status === 401) {
          throw new UnauthorizedError(
            payload?.message ?? at.common.sessionExpired
          );
        }

        if (response.status === 403) {
          throw new Error(payload?.message ?? at.brands.errors.noPermission);
        }

        if (!response.ok || !Array.isArray(payload?.data)) {
          throw new Error(
            payload?.message ??
              (isRefresh ? at.brands.errors.refresh : at.brands.errors.load)
          );
        }

        setBrands(payload.data);
      } catch (err: unknown) {
        if (err instanceof UnauthorizedError) {
          handleSessionExpired(err.message);
          return;
        }
        setError(
          err instanceof Error
            ? err.message
            : isRefresh
              ? at.brands.errors.refresh
              : at.brands.errors.load
        );
      } finally {
        setLoading(false);
      }
    },
    [
      at.brands.errors.load,
      at.brands.errors.noPermission,
      at.brands.errors.refresh,
      at.common.sessionExpired,
      handleSessionExpired,
    ]
  );

  useEffect(() => {
    let active = true;
    const controller = new AbortController();

    async function initSession() {
      await Promise.resolve();
      const stored = getStoredAdminSession();
      if (!stored) {
        if (active) {
          setSession(null);
          setCheckingSession(false);
        }
        return;
      }

      try {
        const verified = await verifyStaffSession(stored, controller.signal);
        if (!active) return;
        setSession(verified);
        setSessionMessage(null);
        await loadBrands(verified);
      } catch (err: unknown) {
        if (!active || controller.signal.aborted) return;
        if (err instanceof UnauthorizedError) {
          handleSessionExpired(err.message);
        } else {
          setSession(stored);
          setError(
            err instanceof Error ? err.message : at.common.connectionError
          );
        }
      } finally {
        if (active) setCheckingSession(false);
      }
    }

    void initSession();

    return () => {
      active = false;
      controller.abort();
    };
  }, [at.common.connectionError, handleSessionExpired, loadBrands]);

  function handleLoginSuccess(nextSession: AdminSession) {
    setSession(nextSession);
    setSessionMessage(null);
    setError(null);
    setNotice(null);
    if (canEditProducts(nextSession.role)) {
      void loadBrands(nextSession);
    }
  }

  function startEdit(brand: Brand) {
    if (pendingPublicId && session) {
      void cleanupUploadedLogo(pendingPublicId, session.token);
    }
    setEditingId(brand.id);
    setName(brand.name);
    setSlug(brand.slug);
    setLogo(brand.logo ?? '');
    setIsActive(brand.isActive);
    setPendingPublicId(null);
    setError(null);
    setNotice(null);
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  async function handleLogoUpload(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    if (!file || !session) return;

    setUploading(true);
    setError(null);
    setNotice(null);

    try {
      const formData = new FormData();
      formData.append('folder', 'brands');
      formData.append('image', file);

      const response = await fetch(`${API_BASE}/uploads/image`, {
        method: 'POST',
        headers: getAdminAuthHeaders(session.token),
        body: formData,
      });

      const payload = (await response.json().catch(() => null)) as
        | (Partial<UploadImageResponse> & { message?: string })
        | null;

      if (response.status === 401) {
        throw new UnauthorizedError(
          payload?.message ?? at.common.sessionExpired
        );
      }

      if (!response.ok || !payload?.data?.url) {
        throw new Error(payload?.message ?? at.brands.errors.uploadError);
      }

      if (pendingPublicId && pendingPublicId !== payload.data.publicId) {
        void cleanupUploadedLogo(pendingPublicId, session.token);
      }

      setLogo(payload.data.url);
      setPendingPublicId(payload.data.publicId);
      setNotice(at.brands.notices.logoUploaded);
    } catch (err: unknown) {
      if (err instanceof UnauthorizedError) {
        handleSessionExpired(err.message);
        return;
      }
      setError(
        err instanceof Error ? err.message : at.brands.errors.uploadError
      );
    } finally {
      setUploading(false);
      if (fileInputRef.current) {
        fileInputRef.current.value = '';
      }
    }
  }

  function handleRemoveLogo() {
    if (pendingPublicId && session) {
      void cleanupUploadedLogo(pendingPublicId, session.token);
    }
    setPendingPublicId(null);
    setLogo('');
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!session) return;

    setError(null);
    setNotice(null);

    const trimmedName = name.trim();
    const trimmedSlug = slug.trim();
    const trimmedLogo = logo.trim();

    if (!trimmedName || trimmedName.length > 80) {
      setError(at.brands.errors.invalidName);
      return;
    }

    if (trimmedLogo && !isValidHttpUrl(trimmedLogo)) {
      setError(at.brands.errors.invalidLogoUrl);
      return;
    }

    const body: Record<string, unknown> = {
      name: trimmedName,
      logo: trimmedLogo || null,
      isActive,
    };

    if (trimmedSlug) {
      body.slug = trimmedSlug;
    }

    setSaving(true);

    try {
      const isEditing = editingId !== null;
      const endpoint = isEditing
        ? `${API_BASE}/brands/${editingId}`
        : `${API_BASE}/brands`;

      const response = await fetch(endpoint, {
        method: isEditing ? 'PATCH' : 'POST',
        headers: getAdminAuthHeaders(session.token, true),
        body: JSON.stringify(body),
      });

      const payload = (await response.json().catch(() => null)) as {
        message?: string;
        data?: Brand;
      } | null;

      if (response.status === 401) {
        throw new UnauthorizedError(
          payload?.message ?? at.common.sessionExpired
        );
      }

      if (!response.ok || !payload?.data) {
        throw new Error(payload?.message ?? at.brands.errors.save);
      }

      const saved = payload.data;
      resetForm(false);
      await loadBrands(session);

      if (isEditing) {
        setNotice(at.brands.notices.updated(saved.name));
      } else {
        setNotice(at.brands.notices.created(saved.name));
      }
    } catch (err: unknown) {
      if (err instanceof UnauthorizedError) {
        handleSessionExpired(err.message);
        return;
      }
      setError(err instanceof Error ? err.message : at.brands.errors.save);
    } finally {
      setSaving(false);
    }
  }

  async function handleToggleActive(brand: Brand) {
    if (!session) return;

    setBusyId(brand.id);
    setError(null);
    setNotice(null);

    try {
      const response = await fetch(`${API_BASE}/brands/${brand.id}`, {
        method: 'PATCH',
        headers: getAdminAuthHeaders(session.token, true),
        body: JSON.stringify({ isActive: !brand.isActive }),
      });

      const payload = (await response.json().catch(() => null)) as {
        message?: string;
        data?: Brand;
      } | null;

      if (response.status === 401) {
        throw new UnauthorizedError(
          payload?.message ?? at.common.sessionExpired
        );
      }

      if (!response.ok || !payload?.data) {
        throw new Error(payload?.message ?? at.brands.errors.save);
      }

      const saved = payload.data;
      setBrands((prev) =>
        prev.map((item) =>
          item.id === saved.id
            ? { ...item, ...saved, _count: item._count }
            : item
        )
      );
      if (editingId === saved.id) {
        setIsActive(saved.isActive);
      }
      setNotice(at.brands.notices.updated(saved.name));
    } catch (err: unknown) {
      if (err instanceof UnauthorizedError) {
        handleSessionExpired(err.message);
        return;
      }
      setError(err instanceof Error ? err.message : at.brands.errors.save);
    } finally {
      setBusyId(null);
    }
  }

  async function handleDelete(brand: Brand) {
    if (!session || !canDeleteProducts(session.role)) return;

    if (!window.confirm(at.brands.confirmDelete(brand.name))) return;

    setBusyId(brand.id);
    setError(null);
    setNotice(null);

    try {
      const response = await fetch(`${API_BASE}/brands/${brand.id}`, {
        method: 'DELETE',
        headers: getAdminAuthHeaders(session.token),
      });

      const payload = (await response.json().catch(() => null)) as {
        message?: string;
      } | null;

      if (response.status === 401) {
        throw new UnauthorizedError(
          payload?.message ?? at.common.sessionExpired
        );
      }

      if (!response.ok) {
        throw new Error(payload?.message ?? at.brands.errors.delete);
      }

      setBrands((prev) => prev.filter((item) => item.id !== brand.id));
      if (editingId === brand.id) {
        resetForm(true);
      }
      setNotice(at.brands.notices.deleted(brand.name));
    } catch (err: unknown) {
      if (err instanceof UnauthorizedError) {
        handleSessionExpired(err.message);
        return;
      }
      setError(err instanceof Error ? err.message : at.brands.errors.delete);
    } finally {
      setBusyId(null);
    }
  }

  if (checkingSession) {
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
        subtitle={at.brands.loginSubtitle}
        sessionMessage={sessionMessage}
      />
    );
  }

  const canManage = canEditProducts(session.role);
  const canDelete = canDeleteProducts(session.role);

  if (!canManage) {
    return (
      <main className="mx-auto max-w-6xl px-4 py-8">
        <AdminNav
          session={session}
          title={at.brands.title}
          subtitle={at.brands.subtitle}
          onLogout={handleLogout}
        />
        <div className="rounded-xl border border-amber-200 bg-amber-50 p-6 text-center">
          <h2 className="text-base font-semibold text-amber-900">
            {at.brands.deniedTitle}
          </h2>
          <p className="mt-1.5 text-sm text-amber-800">
            {at.brands.deniedBody}
          </p>
          <Link
            href={getDefaultAdminPath(session.role)}
            className="mt-4 inline-flex items-center justify-center rounded-lg bg-slate-900 px-4 py-2 text-sm font-medium text-white transition hover:bg-slate-800"
          >
            {at.common.goToAuthorizedPage}
          </Link>
        </div>
      </main>
    );
  }

  const activeCount = brands.filter((b) => b.isActive).length;
  const inactiveCount = brands.length - activeCount;
  const linkedProductsCount = brands.reduce(
    (sum, b) => sum + (b._count?.products ?? 0),
    0
  );

  return (
    <main className="mx-auto max-w-6xl px-4 py-8">
      <AdminNav
        session={session}
        title={at.brands.title}
        subtitle={at.brands.subtitle}
        onLogout={handleLogout}
        onRefresh={() => void loadBrands(session, true)}
        refreshing={loading}
        brandsCount={brands.length}
      />

      {!canDelete && (
        <div className="mb-5 rounded-lg border border-sky-200 bg-sky-50 px-4 py-3 text-sm text-sky-800">
          {at.brands.noDeleteNotice}
        </div>
      )}

      {error && (
        <div className="mb-5 rounded-lg border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
          {error}
        </div>
      )}

      {notice && (
        <div className="mb-5 rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-700">
          {notice}
        </div>
      )}

      <div className="mb-6 grid grid-cols-2 gap-3 sm:grid-cols-4">
        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <p className="text-xs text-slate-500">{at.brands.stats.total}</p>
          <p className="mt-1 text-2xl font-bold text-slate-900">
            {brands.length}
          </p>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <p className="text-xs text-slate-500">{at.brands.stats.active}</p>
          <p className="mt-1 text-2xl font-bold text-emerald-700">
            {activeCount}
          </p>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <p className="text-xs text-slate-500">{at.brands.stats.inactive}</p>
          <p className="mt-1 text-2xl font-bold text-amber-700">
            {inactiveCount}
          </p>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <p className="text-xs text-slate-500">
            {at.brands.stats.linkedProducts}
          </p>
          <p className="mt-1 text-2xl font-bold text-slate-900">
            {linkedProductsCount}
          </p>
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-12">
        <section className="rounded-xl border border-slate-200 bg-white p-5 lg:col-span-5">
          <div className="mb-4 flex items-center justify-between gap-2">
            <h2 className="text-base font-semibold text-slate-900">
              {editingId !== null
                ? at.brands.form.editTitle(editingId)
                : at.brands.form.addTitle}
            </h2>
            {editingId !== null && (
              <button
                type="button"
                onClick={() => resetForm(true)}
                className="text-xs font-medium text-slate-500 hover:text-slate-900"
              >
                {at.brands.form.cancelEdit}
              </button>
            )}
          </div>

          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label
                htmlFor="brand-name"
                className="mb-1 block text-xs font-medium text-slate-700"
              >
                {at.brands.form.nameLabel}
              </label>
              <input
                id="brand-name"
                type="text"
                required
                maxLength={80}
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder={at.brands.form.namePlaceholder}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-slate-500 focus:outline-none"
              />
            </div>

            <div>
              <label
                htmlFor="brand-slug"
                className="mb-1 block text-xs font-medium text-slate-700"
              >
                {at.brands.form.slugLabel}
              </label>
              <input
                id="brand-slug"
                type="text"
                maxLength={80}
                value={slug}
                onChange={(e) => setSlug(e.target.value)}
                placeholder={at.brands.form.slugPlaceholder}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-slate-500 focus:outline-none"
              />
              <p className="mt-1 text-xs text-slate-400">
                {at.brands.form.slugHint}
              </p>
            </div>

            <div>
              <label
                htmlFor="brand-logo"
                className="mb-1 block text-xs font-medium text-slate-700"
              >
                {at.brands.form.logoLabel}
              </label>
              <input
                id="brand-logo"
                type="url"
                value={logo}
                onChange={(e) => {
                  setLogo(e.target.value);
                  setPendingPublicId(null);
                }}
                placeholder={at.brands.form.logoPlaceholder}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-slate-500 focus:outline-none"
              />

              <div className="mt-2 flex flex-wrap items-center gap-2">
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/jpeg,image/png,image/webp,image/gif"
                  onChange={handleLogoUpload}
                  className="hidden"
                />
                <button
                  type="button"
                  disabled={uploading || saving}
                  onClick={() => fileInputRef.current?.click()}
                  className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-60"
                >
                  {uploading
                    ? at.brands.form.uploading
                    : at.brands.form.uploadButton}
                </button>
                {logo.trim() && (
                  <button
                    type="button"
                    onClick={handleRemoveLogo}
                    className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-1.5 text-xs font-medium text-rose-700 transition hover:bg-rose-100"
                  >
                    {at.brands.form.removeLogo}
                  </button>
                )}
              </div>

              {logo.trim() && isValidHttpUrl(logo.trim()) && (
                <div className="mt-3 flex items-center justify-center rounded-lg border border-slate-200 bg-slate-50 p-3">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={logo.trim()}
                    alt={name || 'Brand logo preview'}
                    className="max-h-20 w-auto object-contain"
                  />
                </div>
              )}
            </div>

            <label className="flex items-center gap-2 text-sm text-slate-700">
              <input
                type="checkbox"
                checked={isActive}
                onChange={(e) => setIsActive(e.target.checked)}
                className="h-4 w-4 rounded border-slate-300 text-slate-900"
              />
              {at.brands.form.activeLabel}
            </label>

            <div className="flex items-center gap-2 pt-1">
              <button
                type="submit"
                disabled={saving || uploading}
                className="flex-1 rounded-lg bg-slate-900 px-4 py-2.5 text-sm font-medium text-white transition hover:bg-slate-800 disabled:cursor-not-allowed disabled:opacity-60"
              >
                {saving
                  ? at.brands.form.saving
                  : editingId !== null
                    ? at.brands.form.submitEdit
                    : at.brands.form.submitAdd}
              </button>
              {editingId !== null && (
                <button
                  type="button"
                  onClick={() => resetForm(true)}
                  className="rounded-lg border border-slate-300 bg-white px-4 py-2.5 text-sm font-medium text-slate-700 transition hover:bg-slate-50"
                >
                  {at.brands.form.cancelEdit}
                </button>
              )}
            </div>
          </form>
        </section>

        <section className="lg:col-span-7">
          {loading && brands.length === 0 ? (
            <div className="rounded-xl border border-slate-200 bg-white p-10 text-center text-sm text-slate-500">
              {at.brands.loading}
            </div>
          ) : brands.length === 0 ? (
            <div className="rounded-xl border border-slate-200 bg-white p-10 text-center text-sm text-slate-500">
              {at.brands.empty}
            </div>
          ) : (
            <div className="space-y-3">
              {brands.map((brand) => {
                const count = brand._count?.products ?? 0;
                const isBusy = busyId === brand.id;

                return (
                  <article
                    key={brand.id}
                    className={`rounded-xl border bg-white p-4 transition ${
                      editingId === brand.id
                        ? 'border-slate-900 ring-1 ring-slate-900'
                        : 'border-slate-200'
                    }`}
                  >
                    <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                      <div className="flex min-w-0 items-center gap-3.5">
                        <div className="flex h-14 w-14 shrink-0 items-center justify-center overflow-hidden rounded-lg border border-slate-200 bg-slate-50 p-1">
                          {brand.logo ? (
                            // eslint-disable-next-line @next/next/no-img-element
                            <img
                              src={brand.logo}
                              alt={brand.name}
                              className="h-full w-full object-contain"
                            />
                          ) : (
                            <span className="text-center text-[10px] text-slate-400">
                              {at.brands.labels.noLogo}
                            </span>
                          )}
                        </div>

                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-2">
                            <h3 className="text-sm font-semibold text-slate-900">
                              {brand.name}
                            </h3>
                            <span
                              className={`rounded-full border px-2 py-0.5 text-[11px] font-medium ${
                                brand.isActive
                                  ? 'border-emerald-200 bg-emerald-50 text-emerald-700'
                                  : 'border-amber-200 bg-amber-50 text-amber-700'
                              }`}
                            >
                              {brand.isActive
                                ? at.common.active
                                : at.common.inactive}
                            </span>
                          </div>

                          <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-500">
                            <span>
                              {at.brands.labels.slugPrefix}{' '}
                              <code className="rounded bg-slate-100 px-1 py-0.5 text-slate-700">
                                {brand.slug}
                              </code>
                            </span>
                            <span>{at.brands.labels.productsCount(count)}</span>
                          </div>
                        </div>
                      </div>

                      <div className="flex shrink-0 flex-wrap items-center gap-2">
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => startEdit(brand)}
                          className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 transition hover:bg-slate-50 disabled:opacity-60"
                        >
                          {at.brands.actions.edit}
                        </button>
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => void handleToggleActive(brand)}
                          className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 transition hover:bg-slate-50 disabled:opacity-60"
                        >
                          {brand.isActive
                            ? at.brands.actions.deactivate
                            : at.brands.actions.activate}
                        </button>
                        {canDelete && (
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => void handleDelete(brand)}
                            className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-1.5 text-xs font-medium text-rose-700 transition hover:bg-rose-100 disabled:opacity-60"
                          >
                            {at.brands.actions.delete}
                          </button>
                        )}
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </section>
      </div>
    </main>
  );
}
