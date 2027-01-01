'use client';

import { FormEvent, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import AdminLoginForm from '@/components/AdminLoginForm';
import AdminNav from '@/components/AdminNav';
import { formatDateTime, useLanguage } from '@/context/LanguageContext';
import { adminTranslations } from '@/lib/adminTranslations';
import type { Locale } from '@/lib/translations';
import {
  API_BASE,
  AdminSession,
  ForbiddenError,
  ROLE_STYLES,
  STAFF_ROLES,
  StaffRole,
  UnauthorizedError,
  UserRole,
  canManageUsers,
  clearAdminSession,
  getAdminAuthHeaders,
  getDefaultAdminPath,
  getStoredAdminSession,
  isStaffRole,
  saveAdminSession,
  verifyStaffSession,
} from '@/lib/adminAuth';

interface StaffUser {
  id: number;
  name: string;
  email: string;
  role: UserRole;
  isActive: boolean;
  lastLoginAt: string | null;
  createdAt: string;
  updatedAt: string;
}

interface CreateUserFormState {
  name: string;
  email: string;
  role: StaffRole;
  password: string;
}

type UserNotice =
  | { kind: 'created'; name: string; role: UserRole }
  | { kind: 'updated'; name: string; roleChanged: boolean }
  | { kind: 'passwordReset'; name: string }
  | { kind: 'activated'; name: string }
  | { kind: 'deactivated'; name: string }
  | { kind: 'noChanges' }
  | null;

type SessionNotice =
  | { kind: 'loggedOut' }
  | { kind: 'selfPasswordReset' }
  | { kind: 'custom'; text: string }
  | null;

const EMPTY_CREATE_FORM: CreateUserFormState = {
  name: '',
  email: '',
  role: 'ORDER_MANAGER',
  password: '',
};

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

async function fetchUsersFromApi(
  token: string,
  messages: {
    sessionExpired: string;
    noPermission: string;
    loadError: string;
  },
  signal?: AbortSignal
): Promise<StaffUser[]> {
  const response = await fetch(`${API_BASE}/admin/users`, {
    cache: 'no-store',
    headers: getAdminAuthHeaders(token),
    signal,
  });

  const payload = (await response.json().catch(() => null)) as {
    data?: StaffUser[];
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

export default function AdminUsersPage() {
  const router = useRouter();
  const { locale, t } = useLanguage();
  const at = adminTranslations[locale];

  const localeRef = useRef<Locale>(locale);
  useEffect(() => {
    localeRef.current = locale;
  }, [locale]);

  const [authChecked, setAuthChecked] = useState(false);
  const [session, setSession] = useState<AdminSession | null>(null);
  const [sessionNotice, setSessionNotice] = useState<SessionNotice>(null);

  const [users, setUsers] = useState<StaffUser[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<UserNotice>(null);

  // নতুন স্টাফ তৈরির ফর্ম
  const [createForm, setCreateForm] =
    useState<CreateUserFormState>(EMPTY_CREATE_FORM);
  const [showCreatePassword, setShowCreatePassword] = useState(false);
  const [creating, setCreating] = useState(false);

  // নাম ও রোল এডিট স্টেট
  const [editingUserId, setEditingUserId] = useState<number | null>(null);
  const [editName, setEditName] = useState('');
  const [editRole, setEditRole] = useState<StaffRole>('ORDER_MANAGER');
  const [savingUserId, setSavingUserId] = useState<number | null>(null);

  // পাসওয়ার্ড রিসেট স্টেট
  const [resetUserId, setResetUserId] = useState<number | null>(null);
  const [newPassword, setNewPassword] = useState('');
  const [showResetPassword, setShowResetPassword] = useState(false);
  const [resettingUserId, setResettingUserId] = useState<number | null>(null);

  // সক্রিয়/নিষ্ক্রিয় টগল স্টেট
  const [togglingUserId, setTogglingUserId] = useState<number | null>(null);

  function closePanels() {
    setEditingUserId(null);
    setEditName('');
    setResetUserId(null);
    setNewPassword('');
    setShowResetPassword(false);
  }

  function handleUnauthorized(nextSessionNotice: SessionNotice) {
    clearAdminSession();
    setSession(null);
    setUsers([]);
    closePanels();
    setNotice(null);
    setError(null);
    setSessionNotice(nextSessionNotice);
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

        if (!canManageUsers(verified.role)) {
          setUsers([]);
          setError(null);
          return;
        }

        const data = await fetchUsersFromApi(
          verified.token,
          {
            sessionExpired: currentAt.common.sessionExpired,
            noPermission: currentAt.users.errors.noPermission,
            loadError: currentAt.users.errors.load,
          },
          controller.signal
        );
        if (controller.signal.aborted) return;
        setUsers(data);
        setError(null);
      } catch (err: unknown) {
        if (controller.signal.aborted) return;
        if (err instanceof UnauthorizedError) {
          clearAdminSession();
          setSession(null);
          setUsers([]);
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

    return () => controller.abort();
  }, []);

  async function handleLoginSuccess(newSession: AdminSession) {
    setSession(newSession);
    setSessionNotice(null);
    setError(null);
    setNotice(null);

    if (!canManageUsers(newSession.role)) {
      setLoading(false);
      router.replace(getDefaultAdminPath(newSession.role));
      return;
    }

    setLoading(true);

    try {
      const data = await fetchUsersFromApi(newSession.token, {
        sessionExpired: at.common.sessionExpired,
        noPermission: at.users.errors.noPermission,
        loadError: at.users.errors.load,
      });
      setUsers(data);
    } catch (err: unknown) {
      if (err instanceof UnauthorizedError) {
        handleUnauthorized({ kind: 'custom', text: err.message });
        return;
      }
      setError(err instanceof Error ? err.message : at.users.errors.load);
    } finally {
      setLoading(false);
    }
  }

  function handleLogout() {
    clearAdminSession();
    setSession(null);
    setUsers([]);
    setCreateForm(EMPTY_CREATE_FORM);
    closePanels();
    setNotice(null);
    setError(null);
    setSessionNotice({ kind: 'loggedOut' });
  }

  async function handleRefresh() {
    if (!session || !canManageUsers(session.role)) return;

    setRefreshing(true);
    setError(null);
    setNotice(null);

    try {
      const data = await fetchUsersFromApi(session.token, {
        sessionExpired: at.common.sessionExpired,
        noPermission: at.users.errors.noPermission,
        loadError: at.users.errors.refresh,
      });
      setUsers(data);
    } catch (err: unknown) {
      if (err instanceof UnauthorizedError) {
        handleUnauthorized({ kind: 'custom', text: err.message });
        return;
      }
      setError(err instanceof Error ? err.message : at.users.errors.refresh);
    } finally {
      setRefreshing(false);
    }
  }

  async function handleCreateSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!session || !canManageUsers(session.role)) return;

    setError(null);
    setNotice(null);

    const name = createForm.name.trim();
    const email = createForm.email.trim().toLowerCase();
    const password = createForm.password;
    const role = createForm.role;

    if (name.length < 2 || name.length > 100) {
      setError(at.users.errors.invalidName);
      return;
    }

    if (!EMAIL_REGEX.test(email)) {
      setError(at.users.errors.invalidEmail);
      return;
    }

    if (password.length < 8 || password.length > 128) {
      setError(at.users.errors.invalidPassword);
      return;
    }

    setCreating(true);

    try {
      const response = await fetch(`${API_BASE}/admin/users`, {
        method: 'POST',
        headers: getAdminAuthHeaders(session.token, true),
        body: JSON.stringify({ name, email, password, role }),
      });

      const payload = (await response.json().catch(() => null)) as {
        data?: StaffUser;
        message?: string;
      } | null;

      if (response.status === 401) {
        handleUnauthorized({
          kind: 'custom',
          text: payload?.message ?? at.common.sessionExpired,
        });
        return;
      }

      if (!response.ok || !payload?.data) {
        throw new Error(payload?.message ?? at.users.errors.create);
      }

      const created = payload.data;
      setUsers((prev) => [...prev, created]);
      setCreateForm(EMPTY_CREATE_FORM);
      setShowCreatePassword(false);
      setNotice({ kind: 'created', name: created.name, role: created.role });
    } catch (err: unknown) {
      setError(
        err instanceof Error ? err.message : at.users.errors.genericCreate
      );
    } finally {
      setCreating(false);
    }
  }

  function openEditPanel(user: StaffUser) {
    setResetUserId(null);
    setNewPassword('');
    setShowResetPassword(false);

    if (editingUserId === user.id) {
      setEditingUserId(null);
      setEditName('');
      return;
    }

    setEditingUserId(user.id);
    setEditName(user.name);
    setEditRole(isStaffRole(user.role) ? user.role : 'ORDER_MANAGER');
    setError(null);
    setNotice(null);
  }

  function openResetPanel(user: StaffUser) {
    setEditingUserId(null);
    setEditName('');

    if (resetUserId === user.id) {
      setResetUserId(null);
      setNewPassword('');
      setShowResetPassword(false);
      return;
    }

    setResetUserId(user.id);
    setNewPassword('');
    setShowResetPassword(false);
    setError(null);
    setNotice(null);
  }

  async function handleSaveEdit(
    e: FormEvent<HTMLFormElement>,
    user: StaffUser
  ) {
    e.preventDefault();
    if (!session || !canManageUsers(session.role)) return;

    const trimmedName = editName.trim();
    if (trimmedName.length < 2 || trimmedName.length > 100) {
      setError(at.users.errors.invalidName);
      return;
    }

    const isSelf = user.id === session.id;
    const body: { name?: string; role?: StaffRole } = {};

    if (trimmedName !== user.name) {
      body.name = trimmedName;
    }
    if (!isSelf && editRole !== user.role) {
      body.role = editRole;
    }

    if (Object.keys(body).length === 0) {
      setEditingUserId(null);
      setNotice({ kind: 'noChanges' });
      setError(null);
      return;
    }

    setSavingUserId(user.id);
    setError(null);
    setNotice(null);

    try {
      const response = await fetch(`${API_BASE}/admin/users/${user.id}`, {
        method: 'PATCH',
        headers: getAdminAuthHeaders(session.token, true),
        body: JSON.stringify(body),
      });

      const payload = (await response.json().catch(() => null)) as {
        data?: StaffUser;
        message?: string;
      } | null;

      if (response.status === 401) {
        handleUnauthorized({
          kind: 'custom',
          text: payload?.message ?? at.common.sessionExpired,
        });
        return;
      }

      if (!response.ok || !payload?.data) {
        throw new Error(payload?.message ?? at.users.errors.update);
      }

      const updated = payload.data;
      setUsers((prev) =>
        prev.map((item) => (item.id === updated.id ? updated : item))
      );

      if (updated.id === session.id) {
        const refreshedSession: AdminSession = {
          ...session,
          name: updated.name,
          role: isStaffRole(updated.role) ? updated.role : session.role,
        };
        saveAdminSession(refreshedSession);
        setSession(refreshedSession);
      }

      setEditingUserId(null);
      setEditName('');
      setNotice({
        kind: 'updated',
        name: updated.name,
        roleChanged: Boolean(body.role),
      });
    } catch (err: unknown) {
      setError(
        err instanceof Error ? err.message : at.users.errors.genericUpdate
      );
    } finally {
      setSavingUserId(null);
    }
  }

  async function handleResetPassword(
    e: FormEvent<HTMLFormElement>,
    user: StaffUser
  ) {
    e.preventDefault();
    if (!session || !canManageUsers(session.role)) return;

    if (newPassword.length < 8 || newPassword.length > 128) {
      setError(at.users.errors.invalidPassword);
      return;
    }

    const isSelf = user.id === session.id;
    if (isSelf) {
      const confirmed = window.confirm(at.users.confirms.selfPasswordReset);
      if (!confirmed) return;
    }

    setResettingUserId(user.id);
    setError(null);
    setNotice(null);

    try {
      const response = await fetch(
        `${API_BASE}/admin/users/${user.id}/password`,
        {
          method: 'PATCH',
          headers: getAdminAuthHeaders(session.token, true),
          body: JSON.stringify({ newPassword }),
        }
      );

      const payload = (await response.json().catch(() => null)) as {
        data?: StaffUser;
        message?: string;
      } | null;

      if (response.status === 401) {
        handleUnauthorized({
          kind: 'custom',
          text: payload?.message ?? at.common.sessionExpired,
        });
        return;
      }

      if (!response.ok || !payload?.data) {
        throw new Error(payload?.message ?? at.users.errors.resetPassword);
      }

      if (isSelf) {
        handleUnauthorized({ kind: 'selfPasswordReset' });
        return;
      }

      const updated = payload.data;
      setUsers((prev) =>
        prev.map((item) => (item.id === updated.id ? updated : item))
      );
      setResetUserId(null);
      setNewPassword('');
      setShowResetPassword(false);
      setNotice({ kind: 'passwordReset', name: updated.name });
    } catch (err: unknown) {
      setError(
        err instanceof Error ? err.message : at.users.errors.genericReset
      );
    } finally {
      setResettingUserId(null);
    }
  }

  async function handleToggleActive(user: StaffUser) {
    if (!session || !canManageUsers(session.role)) return;
    if (user.id === session.id) return;

    const nextActive = !user.isActive;
    const confirmText = nextActive
      ? at.users.confirms.activate(user.name)
      : at.users.confirms.deactivate(user.name);

    if (!window.confirm(confirmText)) return;

    setTogglingUserId(user.id);
    setError(null);
    setNotice(null);

    try {
      const response = await fetch(`${API_BASE}/admin/users/${user.id}`, {
        method: 'PATCH',
        headers: getAdminAuthHeaders(session.token, true),
        body: JSON.stringify({ isActive: nextActive }),
      });

      const payload = (await response.json().catch(() => null)) as {
        data?: StaffUser;
        message?: string;
      } | null;

      if (response.status === 401) {
        handleUnauthorized({
          kind: 'custom',
          text: payload?.message ?? at.common.sessionExpired,
        });
        return;
      }

      if (!response.ok || !payload?.data) {
        throw new Error(payload?.message ?? at.users.errors.toggleStatus);
      }

      const updated = payload.data;
      setUsers((prev) =>
        prev.map((item) => (item.id === updated.id ? updated : item))
      );
      setNotice({
        kind: updated.isActive ? 'activated' : 'deactivated',
        name: updated.name,
      });
    } catch (err: unknown) {
      setError(
        err instanceof Error ? err.message : at.users.errors.genericToggle
      );
    } finally {
      setTogglingUserId(null);
    }
  }

  const sessionMessageText = sessionNotice
    ? sessionNotice.kind === 'loggedOut'
      ? at.common.loggedOut
      : sessionNotice.kind === 'selfPasswordReset'
        ? at.users.notices.selfPasswordReset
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
        subtitle={at.users.loginSubtitle}
      />
    );
  }

  if (!canManageUsers(session.role)) {
    const fallbackPath = getDefaultAdminPath(session.role);
    return (
      <main className="mx-auto max-w-6xl px-4 py-8 sm:px-6">
        <AdminNav
          session={session}
          title={at.users.title}
          subtitle={at.users.deniedSubtitle}
          onLogout={handleLogout}
        />

        <div className="rounded-xl border border-amber-200 bg-amber-50 p-6 text-sm text-amber-900">
          <p className="font-medium">{at.users.deniedTitle}</p>
          <p className="mt-1 text-amber-800">{at.users.deniedBody}</p>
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

  const activeCount = users.filter((u) => u.isActive).length;
  const inactiveCount = users.length - activeCount;
  const activeSuperAdminCount = users.filter(
    (u) => u.role === 'SUPER_ADMIN' && u.isActive
  ).length;

  const noticeMessage = notice
    ? notice.kind === 'created'
      ? at.users.notices.created(notice.name, t.roles[notice.role])
      : notice.kind === 'updated'
        ? at.users.notices.updated(notice.name, notice.roleChanged)
        : notice.kind === 'passwordReset'
          ? at.users.notices.passwordReset(notice.name)
          : notice.kind === 'activated'
            ? at.users.notices.activated(notice.name)
            : notice.kind === 'deactivated'
              ? at.users.notices.deactivated(notice.name)
              : at.common.noChanges
    : null;

  return (
    <main className="mx-auto max-w-6xl px-4 py-8 sm:px-6">
      <AdminNav
        session={session}
        title={at.users.title}
        subtitle={at.users.subtitle}
        onLogout={handleLogout}
        onRefresh={handleRefresh}
        refreshDisabled={loading}
        refreshing={refreshing}
        usersCount={users.length}
      />

      {/* সংক্ষিপ্ত পরিসংখ্যান */}
      <section className="mb-6 grid grid-cols-2 gap-4 sm:grid-cols-4">
        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <p className="text-xs font-medium text-slate-500">
            {at.users.stats.totalStaff}
          </p>
          <p className="mt-1 text-2xl font-semibold text-slate-900">
            {users.length}
          </p>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <p className="text-xs font-medium text-slate-500">
            {at.users.stats.active}
          </p>
          <p className="mt-1 text-2xl font-semibold text-emerald-600">
            {activeCount}
          </p>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <p className="text-xs font-medium text-slate-500">
            {at.users.stats.inactive}
          </p>
          <p className="mt-1 text-2xl font-semibold text-rose-600">
            {inactiveCount}
          </p>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <p className="text-xs font-medium text-slate-500">
            {at.users.stats.activeSuperAdmins}
          </p>
          <p className="mt-1 text-2xl font-semibold text-slate-900">
            {activeSuperAdminCount}
          </p>
        </div>
      </section>

      {/* নোটিস / এরর */}
      {noticeMessage && (
        <div className="mb-5 rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800">
          {noticeMessage}
        </div>
      )}

      {error && (
        <div className="mb-5 rounded-lg border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
          {error}
        </div>
      )}

      <div className="grid gap-6 lg:grid-cols-12">
        {/* বাম পাশে: নতুন স্টাফ ফর্ম */}
        <section className="lg:col-span-4">
          <form
            onSubmit={handleCreateSubmit}
            className="rounded-xl border border-slate-200 bg-white p-5"
          >
            <h2 className="mb-4 text-base font-semibold text-slate-900">
              {at.users.createForm.heading}
            </h2>

            <div className="space-y-4">
              <div>
                <label
                  htmlFor="staff-name"
                  className="mb-1 block text-xs font-medium text-slate-700"
                >
                  {at.users.createForm.nameLabel}
                </label>
                <input
                  id="staff-name"
                  type="text"
                  required
                  minLength={2}
                  maxLength={100}
                  value={createForm.name}
                  onChange={(e) =>
                    setCreateForm({ ...createForm, name: e.target.value })
                  }
                  placeholder={at.users.createForm.namePlaceholder}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-slate-500 focus:outline-none"
                />
              </div>

              <div>
                <label
                  htmlFor="staff-email"
                  className="mb-1 block text-xs font-medium text-slate-700"
                >
                  {at.users.createForm.emailLabel}
                </label>
                <input
                  id="staff-email"
                  type="email"
                  required
                  value={createForm.email}
                  onChange={(e) =>
                    setCreateForm({ ...createForm, email: e.target.value })
                  }
                  placeholder={at.users.createForm.emailPlaceholder}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-slate-500 focus:outline-none"
                />
              </div>

              <div>
                <label
                  htmlFor="staff-role"
                  className="mb-1 block text-xs font-medium text-slate-700"
                >
                  {at.users.createForm.roleLabel}
                </label>
                <select
                  id="staff-role"
                  value={createForm.role}
                  onChange={(e) =>
                    setCreateForm({
                      ...createForm,
                      role: e.target.value as StaffRole,
                    })
                  }
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-slate-500 focus:outline-none"
                >
                  {STAFF_ROLES.map((role) => (
                    <option key={role} value={role}>
                      {t.roles[role]} ({role})
                    </option>
                  ))}
                </select>
                <p className="mt-1.5 text-xs text-slate-500">
                  {at.roleDescriptions[createForm.role]}
                </p>
              </div>

              <div>
                <div className="mb-1 flex items-center justify-between">
                  <label
                    htmlFor="staff-password"
                    className="text-xs font-medium text-slate-700"
                  >
                    {at.users.createForm.passwordLabel}
                  </label>
                  <button
                    type="button"
                    onClick={() => setShowCreatePassword((prev) => !prev)}
                    className="text-xs font-medium text-slate-500 hover:text-slate-900"
                  >
                    {showCreatePassword ? at.common.hide : at.common.show}
                  </button>
                </div>
                <input
                  id="staff-password"
                  type={showCreatePassword ? 'text' : 'password'}
                  required
                  minLength={8}
                  maxLength={128}
                  autoComplete="new-password"
                  value={createForm.password}
                  onChange={(e) =>
                    setCreateForm({ ...createForm, password: e.target.value })
                  }
                  placeholder={at.users.createForm.passwordPlaceholder}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-slate-500 focus:outline-none"
                />
              </div>

              <button
                type="submit"
                disabled={creating}
                className="w-full rounded-lg bg-slate-900 px-4 py-2.5 text-sm font-medium text-white transition hover:bg-slate-800 disabled:cursor-not-allowed disabled:opacity-60"
              >
                {creating
                  ? at.users.createForm.submitting
                  : at.users.createForm.submit}
              </button>
            </div>
          </form>
        </section>

        {/* ডান পাশে: স্টাফ তালিকা */}
        <section className="lg:col-span-8">
          {loading ? (
            <div className="rounded-xl border border-slate-200 bg-white p-10 text-center text-sm text-slate-500">
              {at.users.loading}
            </div>
          ) : users.length === 0 ? (
            <div className="rounded-xl border border-dashed border-slate-300 bg-white p-10 text-center text-sm text-slate-500">
              {at.users.empty}
            </div>
          ) : (
            <div className="space-y-3">
              {users.map((user) => {
                const isSelf = user.id === session.id;
                const isLastActiveSuperAdmin =
                  user.role === 'SUPER_ADMIN' &&
                  user.isActive &&
                  activeSuperAdminCount <= 1;
                const isEditing = editingUserId === user.id;
                const isResetting = resetUserId === user.id;
                const isBusy =
                  savingUserId === user.id ||
                  resettingUserId === user.id ||
                  togglingUserId === user.id;

                return (
                  <article
                    key={user.id}
                    className={`rounded-xl border bg-white p-4 sm:p-5 ${
                      isEditing || isResetting
                        ? 'border-slate-900'
                        : 'border-slate-200'
                    }`}
                  >
                    <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <h3 className="text-sm font-semibold text-slate-900">
                            {user.name}
                          </h3>
                          {isSelf && (
                            <span className="rounded-full bg-slate-100 px-2 py-0.5 text-xs font-medium text-slate-600">
                              {at.common.youBadge}
                            </span>
                          )}
                          <span
                            className={`rounded-full border px-2.5 py-0.5 text-xs font-medium ${ROLE_STYLES[user.role]}`}
                          >
                            {t.roles[user.role]}
                          </span>
                          <span
                            className={`rounded-full border px-2 py-0.5 text-xs font-medium ${
                              user.isActive
                                ? 'border-emerald-200 bg-emerald-50 text-emerald-700'
                                : 'border-rose-200 bg-rose-50 text-rose-700'
                            }`}
                          >
                            {user.isActive
                              ? at.common.active
                              : at.common.inactive}
                          </span>
                        </div>

                        <p className="mt-1 break-all text-xs text-slate-600">
                          {user.email}{' '}
                          <span className="text-slate-400">· #{user.id}</span>
                        </p>
                        <p className="mt-1 text-xs text-slate-500">
                          {at.users.labels.lastLogin}{' '}
                          {user.lastLoginAt
                            ? formatDateTime(user.lastLoginAt, locale)
                            : at.users.labels.neverLoggedIn}{' '}
                          · {at.users.labels.createdAt}{' '}
                          {formatDateTime(user.createdAt, locale)}
                        </p>
                      </div>

                      <div className="flex shrink-0 flex-wrap items-center gap-2">
                        <button
                          type="button"
                          onClick={() => openEditPanel(user)}
                          disabled={isBusy}
                          className={`rounded-lg border px-3 py-1.5 text-xs font-medium transition disabled:opacity-60 ${
                            isEditing
                              ? 'border-slate-900 bg-slate-900 text-white'
                              : 'border-slate-300 bg-white text-slate-700 hover:bg-slate-50'
                          }`}
                        >
                          {at.users.actions.edit}
                        </button>

                        <button
                          type="button"
                          onClick={() => openResetPanel(user)}
                          disabled={isBusy}
                          className={`rounded-lg border px-3 py-1.5 text-xs font-medium transition disabled:opacity-60 ${
                            isResetting
                              ? 'border-slate-900 bg-slate-900 text-white'
                              : 'border-slate-300 bg-white text-slate-700 hover:bg-slate-50'
                          }`}
                        >
                          {at.users.actions.password}
                        </button>

                        <button
                          type="button"
                          onClick={() => handleToggleActive(user)}
                          disabled={isBusy || isSelf || isLastActiveSuperAdmin}
                          title={
                            isSelf
                              ? at.users.hints.selfDeactivateTooltip
                              : isLastActiveSuperAdmin
                                ? at.users.hints.lastSuperAdminTooltip
                                : undefined
                          }
                          className={`rounded-lg border px-3 py-1.5 text-xs font-medium transition disabled:cursor-not-allowed disabled:opacity-50 ${
                            user.isActive
                              ? 'border-rose-200 bg-rose-50 text-rose-700 hover:bg-rose-100'
                              : 'border-emerald-200 bg-emerald-50 text-emerald-700 hover:bg-emerald-100'
                          }`}
                        >
                          {togglingUserId === user.id
                            ? at.users.actions.updating
                            : user.isActive
                              ? at.users.actions.deactivate
                              : at.users.actions.activate}
                        </button>
                      </div>
                    </div>

                    {/* নাম ও রোল এডিট ফর্ম */}
                    {isEditing && (
                      <form
                        onSubmit={(e) => handleSaveEdit(e, user)}
                        className="mt-4 grid gap-3 border-t border-slate-100 pt-4 sm:grid-cols-12 sm:items-end"
                      >
                        <div className="sm:col-span-5">
                          <label
                            htmlFor={`edit-name-${user.id}`}
                            className="mb-1 block text-xs font-medium text-slate-700"
                          >
                            {at.users.labels.nameLabel}
                          </label>
                          <input
                            id={`edit-name-${user.id}`}
                            type="text"
                            required
                            minLength={2}
                            maxLength={100}
                            value={editName}
                            onChange={(e) => setEditName(e.target.value)}
                            className="w-full rounded-lg border border-slate-300 px-3 py-1.5 text-sm text-slate-900 focus:border-slate-500 focus:outline-none"
                          />
                        </div>

                        <div className="sm:col-span-4">
                          <label
                            htmlFor={`edit-role-${user.id}`}
                            className="mb-1 block text-xs font-medium text-slate-700"
                          >
                            {at.users.labels.roleLabel}
                          </label>
                          <select
                            id={`edit-role-${user.id}`}
                            value={editRole}
                            disabled={isSelf}
                            onChange={(e) =>
                              setEditRole(e.target.value as StaffRole)
                            }
                            className="w-full rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm text-slate-900 focus:border-slate-500 focus:outline-none disabled:cursor-not-allowed disabled:bg-slate-100 disabled:text-slate-500"
                          >
                            {STAFF_ROLES.map((role) => (
                              <option
                                key={role}
                                value={role}
                                disabled={
                                  isLastActiveSuperAdmin &&
                                  role !== 'SUPER_ADMIN'
                                }
                              >
                                {t.roles[role]}
                              </option>
                            ))}
                          </select>
                        </div>

                        <div className="flex gap-2 sm:col-span-3">
                          <button
                            type="submit"
                            disabled={savingUserId === user.id}
                            className="flex-1 rounded-lg bg-slate-900 px-3 py-1.5 text-xs font-medium text-white hover:bg-slate-800 disabled:opacity-60"
                          >
                            {savingUserId === user.id
                              ? at.users.actions.saving
                              : at.users.actions.save}
                          </button>
                          <button
                            type="button"
                            onClick={() => setEditingUserId(null)}
                            className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-600 hover:bg-slate-50"
                          >
                            {at.users.actions.cancel}
                          </button>
                        </div>

                        {isSelf ? (
                          <p className="text-xs text-slate-500 sm:col-span-12">
                            {at.users.hints.selfRoleLocked}
                          </p>
                        ) : (
                          <p className="text-xs text-slate-500 sm:col-span-12">
                            {at.roleDescriptions[editRole]} —{' '}
                            {at.users.hints.roleChangeRevokes}
                          </p>
                        )}
                      </form>
                    )}

                    {/* পাসওয়ার্ড রিসেট ফর্ম */}
                    {isResetting && (
                      <form
                        onSubmit={(e) => handleResetPassword(e, user)}
                        className="mt-4 grid gap-3 border-t border-slate-100 pt-4 sm:grid-cols-12 sm:items-end"
                      >
                        <div className="sm:col-span-8">
                          <div className="mb-1 flex items-center justify-between">
                            <label
                              htmlFor={`reset-password-${user.id}`}
                              className="text-xs font-medium text-slate-700"
                            >
                              {at.users.labels.newPasswordLabel}
                            </label>
                            <button
                              type="button"
                              onClick={() =>
                                setShowResetPassword((prev) => !prev)
                              }
                              className="text-xs font-medium text-slate-500 hover:text-slate-900"
                            >
                              {showResetPassword
                                ? at.common.hide
                                : at.common.show}
                            </button>
                          </div>
                          <input
                            id={`reset-password-${user.id}`}
                            type={showResetPassword ? 'text' : 'password'}
                            required
                            minLength={8}
                            maxLength={128}
                            autoComplete="new-password"
                            value={newPassword}
                            onChange={(e) => setNewPassword(e.target.value)}
                            placeholder={at.users.labels.newPasswordPlaceholder}
                            className="w-full rounded-lg border border-slate-300 px-3 py-1.5 text-sm text-slate-900 focus:border-slate-500 focus:outline-none"
                          />
                        </div>

                        <div className="flex gap-2 sm:col-span-4">
                          <button
                            type="submit"
                            disabled={resettingUserId === user.id}
                            className="flex-1 rounded-lg bg-slate-900 px-3 py-1.5 text-xs font-medium text-white hover:bg-slate-800 disabled:opacity-60"
                          >
                            {resettingUserId === user.id
                              ? at.users.actions.resetting
                              : at.users.actions.reset}
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setResetUserId(null);
                              setNewPassword('');
                            }}
                            className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-600 hover:bg-slate-50"
                          >
                            {at.users.actions.cancel}
                          </button>
                        </div>

                        <p className="text-xs text-amber-700 sm:col-span-12">
                          {at.users.hints.passwordResetRevokes}
                        </p>
                      </form>
                    )}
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
