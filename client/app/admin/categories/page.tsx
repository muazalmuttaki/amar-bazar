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
import {
  CategoriesResponse,
  Category,
  UploadImageResponse,
} from '@/types/product';

function isValidHttpUrl(value: string): boolean {
  try {
    const parsed = new URL(value);
    return parsed.protocol === 'http:' || parsed.protocol === 'https:';
  } catch {
    return false;
  }
}

export default function AdminCategoriesPage() {
  const { locale } = useLanguage();
  const at = adminTranslations[locale];

  const [session, setSession] = useState<AdminSession | null>(null);
  const [checkingSession, setCheckingSession] = useState(true);
  const [sessionMessage, setSessionMessage] = useState<string | null>(null);

  const [categories, setCategories] = useState<Category[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const [editingId, setEditingId] = useState<number | null>(null);
  const [nameBn, setNameBn] = useState('');
  const [nameEn, setNameEn] = useState('');
  const [slug, setSlug] = useState('');
  const [sortOrder, setSortOrder] = useState('0');
  const [image, setImage] = useState('');
  const [description, setDescription] = useState('');
  const [isActive, setIsActive] = useState(true);
  const [pendingPublicId, setPendingPublicId] = useState<string | null>(null);

  const [uploading, setUploading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [busyId, setBusyId] = useState<number | null>(null);

  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const cleanupUploadedImage = useCallback(
    async (publicId: string | null, token: string) => {
      if (!publicId) return;
      try {
        await fetch(`${API_BASE}/uploads/image`, {
          method: 'DELETE',
          headers: getAdminAuthHeaders(token, true),
          body: JSON.stringify({ publicId }),
        });
      } catch {
        // অস্থায়ী ছবির ক্লিনআপ ব্যর্থ হলেও UI ফ্লো থামবে না
      }
    },
    []
  );

  const resetForm = useCallback(
    (cleanupPending = false) => {
      if (cleanupPending && pendingPublicId && session) {
        void cleanupUploadedImage(pendingPublicId, session.token);
      }
      setEditingId(null);
      setNameBn('');
      setNameEn('');
      setSlug('');
      setSortOrder('0');
      setImage('');
      setDescription('');
      setIsActive(true);
      setPendingPublicId(null);
      if (fileInputRef.current) {
        fileInputRef.current.value = '';
      }
    },
    [cleanupUploadedImage, pendingPublicId, session]
  );

  const handleSessionExpired = useCallback((message?: string) => {
    clearAdminSession();
    setSession(null);
    setCategories([]);
    setEditingId(null);
    setPendingPublicId(null);
    setError(null);
    setNotice(null);
    setSessionMessage(message ?? at.common.sessionExpired);
  }, [at.common.sessionExpired]);

  const handleLogout = useCallback(() => {
    clearAdminSession();
    setSession(null);
    setCategories([]);
    setEditingId(null);
    setPendingPublicId(null);
    setError(null);
    setNotice(null);
    setSessionMessage(at.common.loggedOut);
  }, [at.common.loggedOut]);

  const loadCategories = useCallback(
    async (activeSession: AdminSession, isRefresh = false) => {
      if (!canEditProducts(activeSession.role)) return;

      setLoading(true);
      setError(null);
      if (isRefresh) setNotice(null);

      try {
        const response = await fetch(`${API_BASE}/categories/admin`, {
          cache: 'no-store',
          headers: getAdminAuthHeaders(activeSession.token),
        });

        const payload = (await response.json().catch(() => null)) as
          | (CategoriesResponse & { message?: string })
          | null;

        if (response.status === 401) {
          throw new UnauthorizedError(
            payload?.message ?? at.common.sessionExpired
          );
        }

        if (response.status === 403) {
          throw new Error(payload?.message ?? at.categories.errors.noPermission);
        }

        if (!response.ok || !Array.isArray(payload?.data)) {
          throw new Error(
            payload?.message ??
              (isRefresh
                ? at.categories.errors.refresh
                : at.categories.errors.load)
          );
        }

        setCategories(payload.data);
      } catch (err: unknown) {
        if (err instanceof UnauthorizedError) {
          handleSessionExpired(err.message);
          return;
        }
        setError(
          err instanceof Error
            ? err.message
            : isRefresh
              ? at.categories.errors.refresh
              : at.categories.errors.load
        );
      } finally {
        setLoading(false);
      }
    },
    [
      at.categories.errors.load,
      at.categories.errors.noPermission,
      at.categories.errors.refresh,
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
        await loadCategories(verified);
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
  }, [at.common.connectionError, handleSessionExpired, loadCategories]);

  function handleLoginSuccess(nextSession: AdminSession) {
    setSession(nextSession);
    setSessionMessage(null);
    setError(null);
    setNotice(null);
    if (canEditProducts(nextSession.role)) {
      void loadCategories(nextSession);
    }
  }

  function startEdit(category: Category) {
    if (pendingPublicId && session) {
      void cleanupUploadedImage(pendingPublicId, session.token);
    }
    setEditingId(category.id);
    setNameBn(category.nameBn);
    setNameEn(category.nameEn);
    setSlug(category.slug);
    setSortOrder(String(category.sortOrder));
    setImage(category.image ?? '');
    setDescription(category.description ?? '');
    setIsActive(category.isActive);
    setPendingPublicId(null);
    setError(null);
    setNotice(null);
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  async function handleImageUpload(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    if (!file || !session) return;

    setUploading(true);
    setError(null);
    setNotice(null);

    try {
      const formData = new FormData();
      formData.append('folder', 'categories');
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
        throw new Error(payload?.message ?? at.categories.errors.uploadError);
      }

      if (pendingPublicId && pendingPublicId !== payload.data.publicId) {
        void cleanupUploadedImage(pendingPublicId, session.token);
      }

      setImage(payload.data.url);
      setPendingPublicId(payload.data.publicId);
      setNotice(at.categories.notices.imageUploaded);
    } catch (err: unknown) {
      if (err instanceof UnauthorizedError) {
        handleSessionExpired(err.message);
        return;
      }
      setError(
        err instanceof Error ? err.message : at.categories.errors.uploadError
      );
    } finally {
      setUploading(false);
      if (fileInputRef.current) {
        fileInputRef.current.value = '';
      }
    }
  }

  function handleRemoveImage() {
    if (pendingPublicId && session) {
      void cleanupUploadedImage(pendingPublicId, session.token);
    }
    setPendingPublicId(null);
    setImage('');
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!session) return;

    setError(null);
    setNotice(null);

    const trimmedNameBn = nameBn.trim();
    const trimmedNameEn = nameEn.trim();
    const trimmedSlug = slug.trim();
    const trimmedSort = sortOrder.trim() === '' ? '0' : sortOrder.trim();
    const trimmedImage = image.trim();
    const trimmedDescription = description.trim();

    if (!trimmedNameBn || trimmedNameBn.length > 80) {
      setError(at.categories.errors.invalidNameBn);
      return;
    }

    if (!trimmedNameEn || trimmedNameEn.length > 80) {
      setError(at.categories.errors.invalidNameEn);
      return;
    }

    if (!/^\d+$/.test(trimmedSort)) {
      setError(at.categories.errors.invalidSortOrder);
      return;
    }

    const parsedSortOrder = Number(trimmedSort);
    if (!Number.isInteger(parsedSortOrder) || parsedSortOrder > 9999) {
      setError(at.categories.errors.invalidSortOrder);
      return;
    }

    if (trimmedImage && !isValidHttpUrl(trimmedImage)) {
      setError(at.categories.errors.invalidImageUrl);
      return;
    }

    const body: Record<string, unknown> = {
      nameBn: trimmedNameBn,
      nameEn: trimmedNameEn,
      description: trimmedDescription,
      image: trimmedImage || null,
      sortOrder: parsedSortOrder,
      isActive,
    };

    if (trimmedSlug) {
      body.slug = trimmedSlug;
    }

    setSaving(true);

    try {
      const isEditing = editingId !== null;
      const endpoint = isEditing
        ? `${API_BASE}/categories/${editingId}`
        : `${API_BASE}/categories`;

      const response = await fetch(endpoint, {
        method: isEditing ? 'PATCH' : 'POST',
        headers: getAdminAuthHeaders(session.token, true),
        body: JSON.stringify(body),
      });

      const payload = (await response.json().catch(() => null)) as {
        message?: string;
        data?: Category;
        syncedProducts?: number;
      } | null;

      if (response.status === 401) {
        throw new UnauthorizedError(
          payload?.message ?? at.common.sessionExpired
        );
      }

      if (!response.ok || !payload?.data) {
        throw new Error(payload?.message ?? at.categories.errors.save);
      }

      const saved = payload.data;
      const displayName = locale === 'bn' ? saved.nameBn : saved.nameEn;

      resetForm(false);
      await loadCategories(session);

      if (isEditing) {
        setNotice(
          at.categories.notices.updated(displayName, payload.syncedProducts ?? 0)
        );
      } else {
        setNotice(at.categories.notices.created(displayName));
      }
    } catch (err: unknown) {
      if (err instanceof UnauthorizedError) {
        handleSessionExpired(err.message);
        return;
      }
      setError(err instanceof Error ? err.message : at.categories.errors.save);
    } finally {
      setSaving(false);
    }
  }

  async function handleToggleActive(category: Category) {
    if (!session) return;

    setBusyId(category.id);
    setError(null);
    setNotice(null);

    try {
      const response = await fetch(`${API_BASE}/categories/${category.id}`, {
        method: 'PATCH',
        headers: getAdminAuthHeaders(session.token, true),
        body: JSON.stringify({ isActive: !category.isActive }),
      });

      const payload = (await response.json().catch(() => null)) as {
        message?: string;
        data?: Category;
        syncedProducts?: number;
      } | null;

      if (response.status === 401) {
        throw new UnauthorizedError(
          payload?.message ?? at.common.sessionExpired
        );
      }

      if (!response.ok || !payload?.data) {
        throw new Error(payload?.message ?? at.categories.errors.save);
      }

      const saved = payload.data;
      const displayName = locale === 'bn' ? saved.nameBn : saved.nameEn;
      setCategories((prev) =>
        prev.map((item) =>
          item.id === saved.id
            ? { ...item, ...saved, _count: item._count }
            : item
        )
      );
      if (editingId === saved.id) {
        setIsActive(saved.isActive);
      }
      setNotice(
        at.categories.notices.updated(displayName, payload.syncedProducts ?? 0)
      );
    } catch (err: unknown) {
      if (err instanceof UnauthorizedError) {
        handleSessionExpired(err.message);
        return;
      }
      setError(err instanceof Error ? err.message : at.categories.errors.save);
    } finally {
      setBusyId(null);
    }
  }

  async function handleDelete(category: Category) {
    if (!session || !canDeleteProducts(session.role)) return;

    const displayName = locale === 'bn' ? category.nameBn : category.nameEn;
    if (!window.confirm(at.categories.confirmDelete(displayName))) return;

    setBusyId(category.id);
    setError(null);
    setNotice(null);

    try {
      const response = await fetch(`${API_BASE}/categories/${category.id}`, {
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
        throw new Error(payload?.message ?? at.categories.errors.delete);
      }

      setCategories((prev) => prev.filter((item) => item.id !== category.id));
      if (editingId === category.id) {
        resetForm(true);
      }
      setNotice(at.categories.notices.deleted(displayName));
    } catch (err: unknown) {
      if (err instanceof UnauthorizedError) {
        handleSessionExpired(err.message);
        return;
      }
      setError(
        err instanceof Error ? err.message : at.categories.errors.delete
      );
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
        subtitle={at.categories.loginSubtitle}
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
          title={at.categories.title}
          subtitle={at.categories.subtitle}
          onLogout={handleLogout}
        />
        <div className="rounded-xl border border-amber-200 bg-amber-50 p-6 text-center">
          <h2 className="text-base font-semibold text-amber-900">
            {at.categories.deniedTitle}
          </h2>
          <p className="mt-1.5 text-sm text-amber-800">
            {at.categories.deniedBody}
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

  const activeCount = categories.filter((c) => c.isActive).length;
  const inactiveCount = categories.length - activeCount;
  const linkedProductsCount = categories.reduce(
    (sum, c) => sum + (c._count?.products ?? 0),
    0
  );

  return (
    <main className="mx-auto max-w-6xl px-4 py-8">
      <AdminNav
        session={session}
        title={at.categories.title}
        subtitle={at.categories.subtitle}
        onLogout={handleLogout}
        onRefresh={() => void loadCategories(session, true)}
        refreshing={loading}
        categoriesCount={categories.length}
      />

      {!canDelete && (
        <div className="mb-5 rounded-lg border border-sky-200 bg-sky-50 px-4 py-3 text-sm text-sky-800">
          {at.categories.noDeleteNotice}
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
          <p className="text-xs text-slate-500">{at.categories.stats.total}</p>
          <p className="mt-1 text-2xl font-bold text-slate-900">
            {categories.length}
          </p>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <p className="text-xs text-slate-500">{at.categories.stats.active}</p>
          <p className="mt-1 text-2xl font-bold text-emerald-700">
            {activeCount}
          </p>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <p className="text-xs text-slate-500">
            {at.categories.stats.inactive}
          </p>
          <p className="mt-1 text-2xl font-bold text-amber-700">
            {inactiveCount}
          </p>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <p className="text-xs text-slate-500">
            {at.categories.stats.linkedProducts}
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
                ? at.categories.form.editTitle(editingId)
                : at.categories.form.addTitle}
            </h2>
            {editingId !== null && (
              <button
                type="button"
                onClick={() => resetForm(true)}
                className="text-xs font-medium text-slate-500 hover:text-slate-900"
              >
                {at.categories.form.cancelEdit}
              </button>
            )}
          </div>

          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label
                htmlFor="category-name-bn"
                className="mb-1 block text-xs font-medium text-slate-700"
              >
                {at.categories.form.nameBnLabel}
              </label>
              <input
                id="category-name-bn"
                type="text"
                required
                maxLength={80}
                value={nameBn}
                onChange={(e) => setNameBn(e.target.value)}
                placeholder={at.categories.form.nameBnPlaceholder}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-slate-500 focus:outline-none"
              />
            </div>

            <div>
              <label
                htmlFor="category-name-en"
                className="mb-1 block text-xs font-medium text-slate-700"
              >
                {at.categories.form.nameEnLabel}
              </label>
              <input
                id="category-name-en"
                type="text"
                required
                maxLength={80}
                value={nameEn}
                onChange={(e) => setNameEn(e.target.value)}
                placeholder={at.categories.form.nameEnPlaceholder}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-slate-500 focus:outline-none"
              />
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <div className="sm:col-span-2">
                <label
                  htmlFor="category-slug"
                  className="mb-1 block text-xs font-medium text-slate-700"
                >
                  {at.categories.form.slugLabel}
                </label>
                <input
                  id="category-slug"
                  type="text"
                  maxLength={80}
                  value={slug}
                  onChange={(e) => setSlug(e.target.value)}
                  placeholder={at.categories.form.slugPlaceholder}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-slate-500 focus:outline-none"
                />
                <p className="mt-1 text-xs text-slate-400">
                  {at.categories.form.slugHint}
                </p>
              </div>

              <div>
                <label
                  htmlFor="category-sort"
                  className="mb-1 block text-xs font-medium text-slate-700"
                >
                  {at.categories.form.sortOrderLabel}
                </label>
                <input
                  id="category-sort"
                  type="number"
                  min={0}
                  max={9999}
                  value={sortOrder}
                  onChange={(e) => setSortOrder(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-slate-500 focus:outline-none"
                />
              </div>
            </div>

            <div>
              <label
                htmlFor="category-image"
                className="mb-1 block text-xs font-medium text-slate-700"
              >
                {at.categories.form.imageLabel}
              </label>
              <input
                id="category-image"
                type="url"
                value={image}
                onChange={(e) => {
                  setImage(e.target.value);
                  setPendingPublicId(null);
                }}
                placeholder={at.categories.form.imagePlaceholder}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-slate-500 focus:outline-none"
              />

              <div className="mt-2 flex flex-wrap items-center gap-2">
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/jpeg,image/png,image/webp,image/gif"
                  onChange={handleImageUpload}
                  className="hidden"
                />
                <button
                  type="button"
                  disabled={uploading || saving}
                  onClick={() => fileInputRef.current?.click()}
                  className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-60"
                >
                  {uploading
                    ? at.categories.form.uploading
                    : at.categories.form.uploadButton}
                </button>
                {image.trim() && (
                  <button
                    type="button"
                    onClick={handleRemoveImage}
                    className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-1.5 text-xs font-medium text-rose-700 transition hover:bg-rose-100"
                  >
                    {at.categories.form.removeImage}
                  </button>
                )}
              </div>

              {image.trim() && isValidHttpUrl(image.trim()) && (
                <div className="mt-3 overflow-hidden rounded-lg border border-slate-200 bg-slate-50 p-2">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={image.trim()}
                    alt={nameEn || nameBn || 'Category preview'}
                    className="h-28 w-full rounded object-cover"
                  />
                </div>
              )}
            </div>

            <div>
              <label
                htmlFor="category-description"
                className="mb-1 block text-xs font-medium text-slate-700"
              >
                {at.categories.form.descriptionLabel}
              </label>
              <textarea
                id="category-description"
                rows={3}
                maxLength={500}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder={at.categories.form.descriptionPlaceholder}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-slate-500 focus:outline-none"
              />
            </div>

            <label className="flex items-center gap-2 text-sm text-slate-700">
              <input
                type="checkbox"
                checked={isActive}
                onChange={(e) => setIsActive(e.target.checked)}
                className="h-4 w-4 rounded border-slate-300 text-slate-900"
              />
              {at.categories.form.activeLabel}
            </label>

            <div className="flex items-center gap-2 pt-1">
              <button
                type="submit"
                disabled={saving || uploading}
                className="flex-1 rounded-lg bg-slate-900 px-4 py-2.5 text-sm font-medium text-white transition hover:bg-slate-800 disabled:cursor-not-allowed disabled:opacity-60"
              >
                {saving
                  ? at.categories.form.saving
                  : editingId !== null
                    ? at.categories.form.submitEdit
                    : at.categories.form.submitAdd}
              </button>
              {editingId !== null && (
                <button
                  type="button"
                  onClick={() => resetForm(true)}
                  className="rounded-lg border border-slate-300 bg-white px-4 py-2.5 text-sm font-medium text-slate-700 transition hover:bg-slate-50"
                >
                  {at.categories.form.cancelEdit}
                </button>
              )}
            </div>
          </form>
        </section>

        <section className="lg:col-span-7">
          {loading && categories.length === 0 ? (
            <div className="rounded-xl border border-slate-200 bg-white p-10 text-center text-sm text-slate-500">
              {at.categories.loading}
            </div>
          ) : categories.length === 0 ? (
            <div className="rounded-xl border border-slate-200 bg-white p-10 text-center text-sm text-slate-500">
              {at.categories.empty}
            </div>
          ) : (
            <div className="space-y-3">
              {categories.map((category) => {
                const count = category._count?.products ?? 0;
                const isBusy = busyId === category.id;
                const primaryName =
                  locale === 'bn' ? category.nameBn : category.nameEn;
                const secondaryName =
                  locale === 'bn' ? category.nameEn : category.nameBn;

                return (
                  <article
                    key={category.id}
                    className={`rounded-xl border bg-white p-4 transition ${
                      editingId === category.id
                        ? 'border-slate-900 ring-1 ring-slate-900'
                        : 'border-slate-200'
                    }`}
                  >
                    <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
                      <div className="flex min-w-0 items-start gap-3.5">
                        <div className="h-14 w-14 shrink-0 overflow-hidden rounded-lg border border-slate-200 bg-slate-50">
                          {category.image ? (
                            // eslint-disable-next-line @next/next/no-img-element
                            <img
                              src={category.image}
                              alt={primaryName}
                              className="h-full w-full object-cover"
                            />
                          ) : (
                            <div className="flex h-full w-full items-center justify-center px-1 text-center text-[10px] text-slate-400">
                              {at.categories.labels.noImage}
                            </div>
                          )}
                        </div>

                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-2">
                            <h3 className="text-sm font-semibold text-slate-900">
                              {primaryName}
                            </h3>
                            <span className="text-xs text-slate-500">
                              ({secondaryName})
                            </span>
                            <span
                              className={`rounded-full border px-2 py-0.5 text-[11px] font-medium ${
                                category.isActive
                                  ? 'border-emerald-200 bg-emerald-50 text-emerald-700'
                                  : 'border-amber-200 bg-amber-50 text-amber-700'
                              }`}
                            >
                              {category.isActive
                                ? at.common.active
                                : at.common.inactive}
                            </span>
                          </div>

                          <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-500">
                            <span>
                              {at.categories.labels.slugPrefix}{' '}
                              <code className="rounded bg-slate-100 px-1 py-0.5 text-slate-700">
                                {category.slug}
                              </code>
                            </span>
                            <span>
                              {at.categories.labels.sortPrefix}{' '}
                              {category.sortOrder}
                            </span>
                            <span>{at.categories.labels.productsCount(count)}</span>
                          </div>

                          {category.description && (
                            <p className="mt-1.5 text-xs text-slate-600">
                              {category.description}
                            </p>
                          )}
                        </div>
                      </div>

                      <div className="flex shrink-0 flex-wrap items-center gap-2">
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => startEdit(category)}
                          className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 transition hover:bg-slate-50 disabled:opacity-60"
                        >
                          {at.categories.actions.edit}
                        </button>
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => void handleToggleActive(category)}
                          className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 transition hover:bg-slate-50 disabled:opacity-60"
                        >
                          {category.isActive
                            ? at.categories.actions.deactivate
                            : at.categories.actions.activate}
                        </button>
                        {canDelete && (
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => void handleDelete(category)}
                            className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-1.5 text-xs font-medium text-rose-700 transition hover:bg-rose-100 disabled:opacity-60"
                          >
                            {at.categories.actions.delete}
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
