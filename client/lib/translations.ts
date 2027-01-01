export type Locale = 'bn' | 'en';

export type StaffRoleKey =
  | 'SUPER_ADMIN'
  | 'ADMIN'
  | 'ORDER_MANAGER'
  | 'INVENTORY_MANAGER'
  | 'SUPPORT'
  | 'CUSTOMER';

export type OrderStatusKey =
  | 'pending'
  | 'confirmed'
  | 'shipped'
  | 'delivered'
  | 'cancelled';

export interface TranslationDictionary {
  nav: {
    products: string;
    admin: string;
    cart: string;
    switchLanguage: string;
  };
  footer: {
    copyright: string;
    codNote: string;
    developedBy: string;
  };
  common: {
    backToStore: string;
    refreshList: string;
    refreshing: string;
    logout: string;
    save: string;
    saving: string;
    cancel: string;
    edit: string;
    delete: string;
    deleting: string;
    reset: string;
    loading: string;
  };
  adminNav: {
    ordersTab: string;
    productsTab: string;
    teamTab: string;
    logsTab: string;
  };
  adminLogin: {
    title: string;
    defaultSubtitle: string;
    emailLabel: string;
    passwordLabel: string;
    passwordPlaceholder: string;
    showPassword: string;
    hidePassword: string;
    submit: string;
    submitting: string;
    sessionNote: string;
    missingFieldsError: string;
    genericError: string;
    networkError: string;
  };
  roles: Record<StaffRoleKey, string>;
  orderStatus: Record<OrderStatusKey, string>;
}

export const translations: Record<Locale, TranslationDictionary> = {
  bn: {
    nav: {
      products: 'প্রোডাক্ট',
      admin: 'অ্যাডমিন',
      cart: 'কার্ট',
      switchLanguage: 'ভাষা পরিবর্তন করুন',
    },
    footer: {
      copyright: '© 2026 Amar Bazar',
      codNote: 'ক্যাশ অন ডেলিভারি',
      developedBy: 'Developed by',
    },
    common: {
      backToStore: '← স্টোরে ফিরে যান',
      refreshList: 'তালিকা রিফ্রেশ করুন',
      refreshing: 'রিফ্রেশ হচ্ছে...',
      logout: 'লগআউট',
      save: 'সেভ',
      saving: 'সেভ হচ্ছে...',
      cancel: 'বাতিল',
      edit: 'এডিট',
      delete: 'ডিলিট',
      deleting: 'মুছছে...',
      reset: 'রিসেট',
      loading: 'লোড হচ্ছে...',
    },
    adminNav: {
      ordersTab: 'অর্ডারসমূহ',
      productsTab: 'প্রোডাক্টসমূহ',
      teamTab: 'টিম',
      logsTab: 'অডিট লগ',
    },
    adminLogin: {
      title: 'অ্যাডমিন ও স্টাফ লগইন',
      defaultSubtitle:
        'Amar Bazar অ্যাডমিন প্যানেলে প্রবেশ করতে আপনার স্টাফ অ্যাকাউন্ট দিয়ে লগইন করুন।',
      emailLabel: 'ইমেইল',
      passwordLabel: 'পাসওয়ার্ড',
      passwordPlaceholder: 'আপনার পাসওয়ার্ড লিখুন',
      showPassword: 'দেখুন',
      hidePassword: 'লুকান',
      submit: 'প্রবেশ করুন',
      submitting: 'লগইন হচ্ছে...',
      sessionNote: 'লগইন সেশন সাধারণত ২৪ ঘণ্টা সক্রিয় থাকে।',
      missingFieldsError: 'ইমেইল ও পাসওয়ার্ড দুটিই লিখুন।',
      genericError: 'লগইন করা যায়নি। তথ্য যাচাই করে আবার চেষ্টা করুন।',
      networkError: 'সার্ভারের সাথে সংযোগ করা যায়নি।',
    },
    roles: {
      SUPER_ADMIN: 'সুপার অ্যাডমিন',
      ADMIN: 'অ্যাডমিন',
      ORDER_MANAGER: 'অর্ডার ম্যানেজার',
      INVENTORY_MANAGER: 'ইনভেন্টরি ম্যানেজার',
      SUPPORT: 'সাপোর্ট',
      CUSTOMER: 'ক্রেতা',
    },
    orderStatus: {
      pending: 'পেন্ডিং',
      confirmed: 'কনফার্মড',
      shipped: 'শিপড',
      delivered: 'ডেলিভার্ড',
      cancelled: 'বাতিল',
    },
  },
  en: {
    nav: {
      products: 'Products',
      admin: 'Admin',
      cart: 'Cart',
      switchLanguage: 'Switch language',
    },
    footer: {
      copyright: '© 2026 Amar Bazar',
      codNote: 'Cash on Delivery',
      developedBy: 'Developed by',
    },
    common: {
      backToStore: '← Back to store',
      refreshList: 'Refresh list',
      refreshing: 'Refreshing...',
      logout: 'Log out',
      save: 'Save',
      saving: 'Saving...',
      cancel: 'Cancel',
      edit: 'Edit',
      delete: 'Delete',
      deleting: 'Deleting...',
      reset: 'Reset',
      loading: 'Loading...',
    },
    adminNav: {
      ordersTab: 'Orders',
      productsTab: 'Products',
      teamTab: 'Team',
      logsTab: 'Audit Logs',
    },
    adminLogin: {
      title: 'Admin & Staff Login',
      defaultSubtitle:
        'Sign in with your staff account to access the Amar Bazar admin panel.',
      emailLabel: 'Email',
      passwordLabel: 'Password',
      passwordPlaceholder: 'Enter your password',
      showPassword: 'Show',
      hidePassword: 'Hide',
      submit: 'Sign in',
      submitting: 'Signing in...',
      sessionNote: 'Login sessions typically remain active for 24 hours.',
      missingFieldsError: 'Please enter both your email and password.',
      genericError: 'Unable to sign in. Please check your credentials and try again.',
      networkError: 'Could not connect to the server.',
    },
    roles: {
      SUPER_ADMIN: 'Super Admin',
      ADMIN: 'Admin',
      ORDER_MANAGER: 'Order Manager',
      INVENTORY_MANAGER: 'Inventory Manager',
      SUPPORT: 'Support',
      CUSTOMER: 'Customer',
    },
    orderStatus: {
      pending: 'Pending',
      confirmed: 'Confirmed',
      shipped: 'Shipped',
      delivered: 'Delivered',
      cancelled: 'Cancelled',
    },
  },
};
