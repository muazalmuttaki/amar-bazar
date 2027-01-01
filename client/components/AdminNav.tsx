'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useLanguage } from '@/context/LanguageContext';
import { adminTranslations } from '@/lib/adminTranslations';
import {
  AdminSession,
  ROLE_STYLES,
  canEditProducts,
  canManageUsers,
  canReadAuditLogs,
  canReadOrders,
} from '@/lib/adminAuth';

interface AdminNavProps {
  session: AdminSession;
  title: string;
  subtitle: string;
  onLogout: () => void;
  onRefresh?: () => void;
  refreshDisabled?: boolean;
  refreshing?: boolean;
  ordersCount?: number;
  productsCount?: number;
  categoriesCount?: number;
  brandsCount?: number;
  usersCount?: number;
}

export default function AdminNav({
  session,
  title,
  subtitle,
  onLogout,
  onRefresh,
  refreshDisabled = false,
  refreshing = false,
  ordersCount,
  productsCount,
  categoriesCount,
  brandsCount,
  usersCount,
}: AdminNavProps) {
  const { locale, t } = useLanguage();
  const at = adminTranslations[locale];
  const pathname = usePathname();

  const tabs: Array<{
    href: string;
    label: string;
    active: boolean;
    visible: boolean;
  }> = [
    {
      href: '/admin',
      label:
        ordersCount !== undefined
          ? `${t.adminNav.ordersTab} (${ordersCount})`
          : t.adminNav.ordersTab,
      active: pathname === '/admin',
      visible: canReadOrders(session.role),
    },
    {
      href: '/admin/products',
      label:
        productsCount !== undefined
          ? `${t.adminNav.productsTab} (${productsCount})`
          : t.adminNav.productsTab,
      active: pathname.startsWith('/admin/products'),
      visible: true,
    },
    {
      href: '/admin/categories',
      label:
        categoriesCount !== undefined
          ? `${at.nav.categoriesTab} (${categoriesCount})`
          : at.nav.categoriesTab,
      active: pathname.startsWith('/admin/categories'),
      visible: canEditProducts(session.role),
    },
    {
      href: '/admin/brands',
      label:
        brandsCount !== undefined
          ? `${at.nav.brandsTab} (${brandsCount})`
          : at.nav.brandsTab,
      active: pathname.startsWith('/admin/brands'),
      visible: canEditProducts(session.role),
    },
    {
      href: '/admin/users',
      label:
        usersCount !== undefined
          ? `${t.adminNav.teamTab} (${usersCount})`
          : t.adminNav.teamTab,
      active: pathname.startsWith('/admin/users'),
      visible: canManageUsers(session.role),
    },
    {
      href: '/admin/logs',
      label: t.adminNav.logsTab,
      active: pathname.startsWith('/admin/logs'),
      visible: canReadAuditLogs(session.role),
    },
  ];

  return (
    <>
      <div className="mb-6 flex flex-col gap-4 border-b border-slate-200 pb-6 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <Link
            href="/"
            className="mb-2 inline-block text-sm text-slate-500 hover:text-slate-900"
          >
            {t.common.backToStore}
          </Link>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">
            {title}
          </h1>
          <p className="mt-1 text-sm text-slate-500">{subtitle}</p>
          <div className="mt-2.5 flex flex-wrap items-center gap-2 text-xs">
            <span className="font-medium text-slate-700">{session.name}</span>
            <span className="text-slate-400">({session.email})</span>
            <span
              className={`rounded-full border px-2.5 py-0.5 font-medium ${ROLE_STYLES[session.role]}`}
            >
              {t.roles[session.role]}
            </span>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {onRefresh && (
            <button
              type="button"
              onClick={onRefresh}
              disabled={refreshDisabled || refreshing}
              className="inline-flex items-center justify-center rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-60"
            >
              {refreshing ? t.common.refreshing : t.common.refreshList}
            </button>
          )}

          <button
            type="button"
            onClick={onLogout}
            className="inline-flex items-center justify-center rounded-lg border border-rose-200 bg-rose-50 px-4 py-2 text-sm font-medium text-rose-700 transition hover:bg-rose-100"
          >
            {t.common.logout}
          </button>
        </div>
      </div>

      <nav className="mb-6 flex flex-wrap gap-2">
        {tabs
          .filter((tab) => tab.visible)
          .map((tab) => (
            <Link
              key={tab.href}
              href={tab.href}
              className={`rounded-full px-4 py-1.5 text-sm font-medium transition ${
                tab.active
                  ? 'bg-slate-900 text-white'
                  : 'border border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
              }`}
            >
              {tab.label}
            </Link>
          ))}
      </nav>
    </>
  );
}
