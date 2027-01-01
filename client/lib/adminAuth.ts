export type UserRole =
  | 'SUPER_ADMIN'
  | 'ADMIN'
  | 'ORDER_MANAGER'
  | 'INVENTORY_MANAGER'
  | 'SUPPORT'
  | 'CUSTOMER';

export type StaffRole = Exclude<UserRole, 'CUSTOMER'>;

export interface AdminSession {
  id: number;
  name: string;
  email: string;
  role: StaffRole;
  token: string;
  expiresAt: string;
}

const RAW_API_URL = (
  process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:5000'
).replace(/\/+$/, '');

export const API_BASE = RAW_API_URL.endsWith('/api')
  ? RAW_API_URL
  : `${RAW_API_URL}/api`;

const ADMIN_SESSION_KEY = 'amar_bazar_admin_session';

export const STAFF_ROLES: StaffRole[] = [
  'SUPER_ADMIN',
  'ADMIN',
  'ORDER_MANAGER',
  'INVENTORY_MANAGER',
  'SUPPORT',
];

export const ORDER_READ_ROLES: StaffRole[] = [
  'SUPER_ADMIN',
  'ADMIN',
  'ORDER_MANAGER',
  'SUPPORT',
];

export const ORDER_MANAGE_ROLES: StaffRole[] = [
  'SUPER_ADMIN',
  'ADMIN',
  'ORDER_MANAGER',
];

export const PRODUCT_EDIT_ROLES: StaffRole[] = [
  'SUPER_ADMIN',
  'ADMIN',
  'INVENTORY_MANAGER',
];

export const PRODUCT_DELETE_ROLES: StaffRole[] = ['SUPER_ADMIN', 'ADMIN'];

export const USER_MANAGE_ROLES: StaffRole[] = ['SUPER_ADMIN'];

export const AUDIT_LOG_READ_ROLES: StaffRole[] = ['SUPER_ADMIN', 'ADMIN'];

export const ROLE_LABELS: Record<UserRole, string> = {
  SUPER_ADMIN: 'সুপার অ্যাডমিন',
  ADMIN: 'অ্যাডমিন',
  ORDER_MANAGER: 'অর্ডার ম্যানেজার',
  INVENTORY_MANAGER: 'ইনভেন্টরি ম্যানেজার',
  SUPPORT: 'সাপোর্ট',
  CUSTOMER: 'ক্রেতা',
};

export const ROLE_DESCRIPTIONS: Record<StaffRole, string> = {
  SUPER_ADMIN: 'সকল অধিকার (টিম, রোল, অডিট লগ, অর্ডার ও প্রোডাক্ট ডিলিটসহ)',
  ADMIN: 'অর্ডার, প্রোডাক্ট (ডিলিটসহ) ও অডিট লগ দেখা',
  ORDER_MANAGER: 'অর্ডার দেখা ও স্ট্যাটাস পরিবর্তন, প্রোডাক্ট শুধু দেখা',
  INVENTORY_MANAGER: 'প্রোডাক্ট যোগ ও এডিট (ডিলিট ও অর্ডার ছাড়া)',
  SUPPORT: 'অর্ডার ও প্রোডাক্ট শুধু দেখা (পরিবর্তন ছাড়া)',
};

export const ROLE_STYLES: Record<UserRole, string> = {
  SUPER_ADMIN: 'border-slate-900 bg-slate-900 text-white',
  ADMIN: 'border-indigo-200 bg-indigo-50 text-indigo-700',
  ORDER_MANAGER: 'border-sky-200 bg-sky-50 text-sky-700',
  INVENTORY_MANAGER: 'border-amber-200 bg-amber-50 text-amber-700',
  SUPPORT: 'border-emerald-200 bg-emerald-50 text-emerald-700',
  CUSTOMER: 'border-slate-200 bg-slate-100 text-slate-600',
};

export function isStaffRole(value: unknown): value is StaffRole {
  return (
    typeof value === 'string' && STAFF_ROLES.includes(value as StaffRole)
  );
}

export function canReadOrders(role: StaffRole): boolean {
  return ORDER_READ_ROLES.includes(role);
}

export function canManageOrders(role: StaffRole): boolean {
  return ORDER_MANAGE_ROLES.includes(role);
}

export function canEditProducts(role: StaffRole): boolean {
  return PRODUCT_EDIT_ROLES.includes(role);
}

export function canDeleteProducts(role: StaffRole): boolean {
  return PRODUCT_DELETE_ROLES.includes(role);
}

export function canManageUsers(role: StaffRole): boolean {
  return USER_MANAGE_ROLES.includes(role);
}

export function canReadAuditLogs(role: StaffRole): boolean {
  return AUDIT_LOG_READ_ROLES.includes(role);
}

export function getDefaultAdminPath(role: StaffRole): string {
  return canReadOrders(role) ? '/admin' : '/admin/products';
}

export class UnauthorizedError extends Error {
  constructor(
    message = 'লগইনের মেয়াদ শেষ বা টোকেন সঠিক নয়। আবার লগইন করুন।'
  ) {
    super(message);
    this.name = 'UnauthorizedError';
  }
}

export class ForbiddenError extends Error {
  constructor(message = 'এই কাজটি করার অনুমতি আপনার অ্যাকাউন্টে নেই।') {
    super(message);
    this.name = 'ForbiddenError';
  }
}

export function getStoredAdminSession(): AdminSession | null {
  if (typeof window === 'undefined') return null;

  try {
    const raw = window.localStorage.getItem(ADMIN_SESSION_KEY);
    if (!raw) return null;

    const parsed = JSON.parse(raw) as Partial<AdminSession>;
    if (
      typeof parsed.id !== 'number' ||
      !Number.isInteger(parsed.id) ||
      parsed.id <= 0 ||
      typeof parsed.name !== 'string' ||
      !parsed.name.trim() ||
      typeof parsed.email !== 'string' ||
      !parsed.email.trim() ||
      !isStaffRole(parsed.role) ||
      typeof parsed.token !== 'string' ||
      !parsed.token ||
      typeof parsed.expiresAt !== 'string'
    ) {
      window.localStorage.removeItem(ADMIN_SESSION_KEY);
      return null;
    }

    const expiresMs = Date.parse(parsed.expiresAt);
    if (!Number.isFinite(expiresMs) || expiresMs <= Date.now()) {
      window.localStorage.removeItem(ADMIN_SESSION_KEY);
      return null;
    }

    return {
      id: parsed.id,
      name: parsed.name,
      email: parsed.email,
      role: parsed.role,
      token: parsed.token,
      expiresAt: parsed.expiresAt,
    };
  } catch {
    try {
      window.localStorage.removeItem(ADMIN_SESSION_KEY);
    } catch {
      // ব্রাউজার স্টোরেজ ব্লক থাকলে উপেক্ষা করা হলো
    }
    return null;
  }
}

export function saveAdminSession(session: AdminSession): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(ADMIN_SESSION_KEY, JSON.stringify(session));
  } catch {
    // ব্রাউজার স্টোরেজ ব্লক থাকলে উপেক্ষা করা হলো
  }
}

export function clearAdminSession(): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.removeItem(ADMIN_SESSION_KEY);
  } catch {
    // ব্রাউজার স্টোরেজ ব্লক থাকলে উপেক্ষা করা হলো
  }
}

export function getAdminAuthHeaders(
  token: string,
  includeJson = false
): Record<string, string> {
  const headers: Record<string, string> = {
    Authorization: `Bearer ${token}`,
  };

  if (includeJson) {
    headers['Content-Type'] = 'application/json';
  }

  return headers;
}

export async function verifyStaffSession(
  stored: AdminSession,
  signal?: AbortSignal
): Promise<AdminSession> {
  const response = await fetch(`${API_BASE}/auth/me`, {
    cache: 'no-store',
    headers: getAdminAuthHeaders(stored.token),
    signal,
  });

  const payload = (await response.json().catch(() => null)) as {
    data?: {
      user?: {
        id?: number;
        name?: string;
        email?: string;
        role?: string;
      };
    };
    message?: string;
  } | null;

  if (response.status === 401) {
    throw new UnauthorizedError(
      payload?.message ?? 'লগইনের মেয়াদ শেষ হয়েছে। আবার লগইন করুন।'
    );
  }

  if (response.status === 403) {
    throw new UnauthorizedError(
      payload?.message ?? 'এই অ্যাকাউন্টের অ্যাডমিন প্যানেলে প্রবেশের অনুমতি নেই।'
    );
  }

  const user = payload?.data?.user;
  if (
    !response.ok ||
    !user ||
    typeof user.id !== 'number' ||
    typeof user.name !== 'string' ||
    typeof user.email !== 'string' ||
    !isStaffRole(user.role)
  ) {
    throw new Error(payload?.message ?? 'অ্যাডমিন সেশন যাচাই করা যায়নি।');
  }

  const refreshed: AdminSession = {
    id: user.id,
    name: user.name,
    email: user.email,
    role: user.role,
    token: stored.token,
    expiresAt: stored.expiresAt,
  };

  saveAdminSession(refreshed);
  return refreshed;
}
