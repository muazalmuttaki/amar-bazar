'use client';

import { FormEvent, useState } from 'react';
import Link from 'next/link';
import { useLanguage } from '@/context/LanguageContext';
import {
  API_BASE,
  AdminSession,
  isStaffRole,
  saveAdminSession,
} from '@/lib/adminAuth';

interface AdminLoginFormProps {
  onSuccess: (session: AdminSession) => void;
  subtitle?: string;
  sessionMessage?: string | null;
}

interface LoginUserPayload {
  id?: number;
  name?: string;
  email?: string;
  role?: string;
}

export default function AdminLoginForm({
  onSuccess,
  subtitle,
  sessionMessage = null,
}: AdminLoginFormProps) {
  const { t } = useLanguage();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError(null);

    const trimmedEmail = email.trim();
    if (!trimmedEmail || !password) {
      setError(t.adminLogin.missingFieldsError);
      return;
    }

    setSubmitting(true);

    try {
      const response = await fetch(`${API_BASE}/auth/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email: trimmedEmail,
          password,
        }),
      });

      const payload = (await response.json().catch(() => null)) as {
        data?: {
          token?: string;
          expiresAt?: string;
          user?: LoginUserPayload;
          admin?: LoginUserPayload;
        };
        message?: string;
      } | null;

      const user = payload?.data?.user ?? payload?.data?.admin;

      if (
        !response.ok ||
        !payload?.data?.token ||
        !payload.data.expiresAt ||
        !user ||
        typeof user.id !== 'number' ||
        typeof user.name !== 'string' ||
        typeof user.email !== 'string' ||
        !isStaffRole(user.role)
      ) {
        throw new Error(payload?.message ?? t.adminLogin.genericError);
      }

      const session: AdminSession = {
        id: user.id,
        name: user.name,
        email: user.email,
        role: user.role,
        token: payload.data.token,
        expiresAt: payload.data.expiresAt,
      };

      saveAdminSession(session);
      setPassword('');
      onSuccess(session);
    } catch (err: unknown) {
      setError(
        err instanceof Error ? err.message : t.adminLogin.networkError
      );
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <main className="mx-auto flex min-h-[calc(100vh-4rem)] max-w-md flex-col justify-center px-4 py-12">
      <div className="rounded-xl border border-slate-200 bg-white p-6 sm:p-8">
        <Link
          href="/"
          className="mb-4 inline-block text-sm text-slate-500 hover:text-slate-900"
        >
          {t.common.backToStore}
        </Link>

        <h1 className="text-2xl font-bold tracking-tight text-slate-900">
          {t.adminLogin.title}
        </h1>
        <p className="mt-1.5 text-sm text-slate-500">
          {subtitle ?? t.adminLogin.defaultSubtitle}
        </p>

        {error ? (
          <div className="mt-5 rounded-lg border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
            {error}
          </div>
        ) : (
          sessionMessage && (
            <div className="mt-5 rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-800">
              {sessionMessage}
            </div>
          )
        )}

        <form onSubmit={handleSubmit} className="mt-6 space-y-4">
          <div>
            <label
              htmlFor="admin-email"
              className="mb-1 block text-xs font-medium text-slate-700"
            >
              {t.adminLogin.emailLabel}
            </label>
            <input
              id="admin-email"
              type="email"
              autoComplete="username"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="admin@amarbazar.local"
              className="w-full rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm text-slate-900 focus:border-slate-500 focus:outline-none"
            />
          </div>

          <div>
            <div className="mb-1 flex items-center justify-between">
              <label
                htmlFor="admin-password"
                className="text-xs font-medium text-slate-700"
              >
                {t.adminLogin.passwordLabel}
              </label>
              <button
                type="button"
                onClick={() => setShowPassword((prev) => !prev)}
                className="text-xs font-medium text-slate-500 hover:text-slate-900"
              >
                {showPassword
                  ? t.adminLogin.hidePassword
                  : t.adminLogin.showPassword}
              </button>
            </div>
            <input
              id="admin-password"
              type={showPassword ? 'text' : 'password'}
              autoComplete="current-password"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder={t.adminLogin.passwordPlaceholder}
              className="w-full rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm text-slate-900 focus:border-slate-500 focus:outline-none"
            />
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="w-full rounded-lg bg-slate-900 px-4 py-2.5 text-sm font-medium text-white transition hover:bg-slate-800 disabled:cursor-not-allowed disabled:opacity-60"
          >
            {submitting ? t.adminLogin.submitting : t.adminLogin.submit}
          </button>
        </form>

        <p className="mt-5 text-center text-xs text-slate-400">
          {t.adminLogin.sessionNote}
        </p>
      </div>
    </main>
  );
}
