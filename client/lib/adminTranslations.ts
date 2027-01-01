import type { Locale, StaffRoleKey } from '@/lib/translations';

type StaffRoleOnly = Exclude<StaffRoleKey, 'CUSTOMER'>;

export interface AdminTranslations {
  common: {
    checkingSession: string;
    connectionError: string;
    sessionExpired: string;
    loggedOut: string;
    goToAuthorizedPage: string;
    noChanges: string;
    youBadge: string;
    active: string;
    inactive: string;
    show: string;
    hide: string;
  };
  roleDescriptions: Record<StaffRoleOnly, string>;
  nav: {
    categoriesTab: string;
    brandsTab: string;
  };
  orders: {
    title: string;
    subtitle: string;
    loginSubtitle: string;
    deniedSubtitle: string;
    deniedTitle: string;
    deniedBody: string;
    goToProducts: string;
    readOnlyNotice: string;
    stats: {
      totalOrders: string;
      pending: string;
      delivered: string;
      activeRevenue: string;
    };
    filterAll: string;
    loading: string;
    empty: string;
    loadError: string;
    refreshError: string;
    updateError: string;
    noPermissionError: string;
    codLabel: string;
    statusLabel: string;
    savingStatus: string;
    customerSection: string;
    notePrefix: string;
    itemsSection: string;
    variantPrefix: string;
    skuPrefix: string;
    subtotal: string;
    deliveryFee: string;
    total: string;
    cancelledLockedNote: string;
    confirmCancel: (orderNumber: string) => string;
    statusUpdatedNotice: (orderNumber: string, statusLabel: string) => string;
  };
  products: {
    title: string;
    subtitle: string;
    loginSubtitle: string;
    readOnlyNotice: string;
    noDeleteNotice: string;
    stats: {
      totalProducts: string;
      lowStock: string;
      outOfStock: string;
    };
    form: {
      addTitle: string;
      editTitle: (id: number) => string;
      nameLabel: string;
      namePlaceholder: string;
      categoryLabel: string;
      categoryPlaceholder: string;
      priceLabel: string;
      stockLabel: string;
      imageLabel: string;
      imagePlaceholder: string;
      imagePreviewAlt: string;
      descriptionLabel: string;
      descriptionPlaceholder: string;
      submitAdd: string;
      submitEdit: string;
    };
    catalog: {
      slugLabel: string;
      slugPlaceholder: string;
      slugHint: string;
      brandLabel: string;
      noBrandOption: string;
      statusLabel: string;
      activeOption: string;
      inactiveOption: string;
      stockAutoManagedNote: string;
      inactiveBadge: string;
      variantsCountBadge: (count: number) => string;
      imagesCountBadge: (count: number) => string;
    };
    gallery: {
      sectionTitle: string;
      uploadHint: string;
      uploadButton: string;
      uploading: string;
      setPrimary: string;
      primaryBadge: string;
      moveLeft: string;
      moveRight: string;
      remove: string;
      addUrlLabel: string;
      addUrlPlaceholder: string;
      addUrlButton: string;
      empty: string;
      limitReached: (max: number) => string;
      uploadedNotice: (count: number) => string;
      primaryUpdatedNotice: string;
      deletedNotice: string;
      reorderedNotice: string;
      uploadError: string;
      primaryError: string;
      deleteError: string;
      reorderError: string;
      confirmDelete: string;
    };
    variants: {
      sectionTitle: string;
      subtitle: string;
      addHeading: string;
      editHeading: (sku: string) => string;
      skuLabel: string;
      skuPlaceholder: string;
      sizeLabel: string;
      sizePlaceholder: string;
      colorLabel: string;
      colorPlaceholder: string;
      colorHexLabel: string;
      priceOverrideLabel: string;
      priceOverridePlaceholder: string;
      stockLabel: string;
      imageUrlLabel: string;
      imageUrlPlaceholder: string;
      uploadImageButton: string;
      activeLabel: string;
      addSubmit: string;
      saveSubmit: string;
      cancelEdit: string;
      editAction: string;
      deleteAction: string;
      empty: string;
      basePriceLabel: (price: number) => string;
      createdNotice: (sku: string) => string;
      updatedNotice: (sku: string) => string;
      deletedNotice: (sku: string) => string;
      confirmDelete: (sku: string) => string;
      saveError: string;
      deleteError: string;
      invalidSku: string;
      invalidStock: string;
      invalidPriceOverride: string;
      invalidColorHex: string;
    };
    errors: {
      load: string;
      refresh: string;
      saveNew: string;
      saveEdit: string;
      delete: string;
      missingFields: string;
      invalidPrice: string;
      invalidStock: string;
      invalidImageUrl: string;
      genericSave: string;
    };
    notices: {
      added: (name: string) => string;
      updated: (name: string) => string;
      deleted: (name: string) => string;
    };
    confirmDelete: (name: string) => string;
    loading: string;
    empty: string;
    stockBadge: (count: number) => string;
  };
  categories: {
    title: string;
    subtitle: string;
    loginSubtitle: string;
    deniedTitle: string;
    deniedBody: string;
    noDeleteNotice: string;
    stats: {
      total: string;
      active: string;
      inactive: string;
      linkedProducts: string;
    };
    form: {
      addTitle: string;
      editTitle: (id: number) => string;
      nameBnLabel: string;
      nameBnPlaceholder: string;
      nameEnLabel: string;
      nameEnPlaceholder: string;
      slugLabel: string;
      slugPlaceholder: string;
      slugHint: string;
      sortOrderLabel: string;
      imageLabel: string;
      imagePlaceholder: string;
      uploadButton: string;
      uploading: string;
      removeImage: string;
      descriptionLabel: string;
      descriptionPlaceholder: string;
      activeLabel: string;
      submitAdd: string;
      submitEdit: string;
      saving: string;
      cancelEdit: string;
    };
    actions: {
      edit: string;
      delete: string;
      activate: string;
      deactivate: string;
    };
    labels: {
      slugPrefix: string;
      sortPrefix: string;
      productsCount: (count: number) => string;
      noImage: string;
    };
    notices: {
      created: (name: string) => string;
      updated: (name: string, syncedProducts: number) => string;
      deleted: (name: string) => string;
      imageUploaded: string;
    };
    errors: {
      load: string;
      refresh: string;
      noPermission: string;
      invalidNameBn: string;
      invalidNameEn: string;
      invalidSortOrder: string;
      invalidImageUrl: string;
      uploadError: string;
      save: string;
      delete: string;
    };
    confirmDelete: (name: string) => string;
    loading: string;
    empty: string;
  };
  brands: {
    title: string;
    subtitle: string;
    loginSubtitle: string;
    deniedTitle: string;
    deniedBody: string;
    noDeleteNotice: string;
    stats: {
      total: string;
      active: string;
      inactive: string;
      linkedProducts: string;
    };
    form: {
      addTitle: string;
      editTitle: (id: number) => string;
      nameLabel: string;
      namePlaceholder: string;
      slugLabel: string;
      slugPlaceholder: string;
      slugHint: string;
      logoLabel: string;
      logoPlaceholder: string;
      uploadButton: string;
      uploading: string;
      removeLogo: string;
      activeLabel: string;
      submitAdd: string;
      submitEdit: string;
      saving: string;
      cancelEdit: string;
    };
    actions: {
      edit: string;
      delete: string;
      activate: string;
      deactivate: string;
    };
    labels: {
      slugPrefix: string;
      productsCount: (count: number) => string;
      noLogo: string;
    };
    notices: {
      created: (name: string) => string;
      updated: (name: string) => string;
      deleted: (name: string) => string;
      logoUploaded: string;
    };
    errors: {
      load: string;
      refresh: string;
      noPermission: string;
      invalidName: string;
      invalidLogoUrl: string;
      uploadError: string;
      save: string;
      delete: string;
    };
    confirmDelete: (name: string) => string;
    loading: string;
    empty: string;
  };
  users: {
    title: string;
    subtitle: string;
    loginSubtitle: string;
    deniedSubtitle: string;
    deniedTitle: string;
    deniedBody: string;
    stats: {
      totalStaff: string;
      active: string;
      inactive: string;
      activeSuperAdmins: string;
    };
    createForm: {
      heading: string;
      nameLabel: string;
      namePlaceholder: string;
      emailLabel: string;
      emailPlaceholder: string;
      roleLabel: string;
      passwordLabel: string;
      passwordPlaceholder: string;
      submit: string;
      submitting: string;
    };
    actions: {
      edit: string;
      password: string;
      deactivate: string;
      activate: string;
      updating: string;
      save: string;
      saving: string;
      reset: string;
      resetting: string;
      cancel: string;
    };
    labels: {
      lastLogin: string;
      neverLoggedIn: string;
      createdAt: string;
      nameLabel: string;
      roleLabel: string;
      newPasswordLabel: string;
      newPasswordPlaceholder: string;
    };
    hints: {
      selfRoleLocked: string;
      roleChangeRevokes: string;
      passwordResetRevokes: string;
      selfDeactivateTooltip: string;
      lastSuperAdminTooltip: string;
    };
    loading: string;
    empty: string;
    errors: {
      load: string;
      refresh: string;
      noPermission: string;
      invalidName: string;
      invalidEmail: string;
      invalidPassword: string;
      create: string;
      update: string;
      resetPassword: string;
      toggleStatus: string;
      genericCreate: string;
      genericUpdate: string;
      genericReset: string;
      genericToggle: string;
    };
    notices: {
      created: (name: string, roleLabel: string) => string;
      updated: (name: string, roleChanged: boolean) => string;
      passwordReset: (name: string) => string;
      activated: (name: string) => string;
      deactivated: (name: string) => string;
      selfPasswordReset: string;
    };
    confirms: {
      selfPasswordReset: string;
      activate: (name: string) => string;
      deactivate: (name: string) => string;
    };
  };
  logs: {
    title: string;
    subtitle: string;
    loginSubtitle: string;
    deniedSubtitle: string;
    deniedTitle: string;
    deniedBody: string;
    stats: {
      totalRecords: string;
      onThisPage: string;
      page: string;
    };
    filters: {
      searchLabel: string;
      searchPlaceholder: string;
      actionLabel: string;
      allActions: string;
      targetLabel: string;
      allTargets: string;
      roleLabel: string;
      allRoles: string;
      limitLabel: string;
      perPageOption: (count: number) => string;
      apply: string;
      reset: string;
    };
    targets: {
      Order: string;
      Product: string;
      Category: string;
      Brand: string;
      Media: string;
      User: string;
    };
    actions: Record<string, string>;
    fields: Record<string, string>;
    loading: string;
    empty: string;
    noFieldChanges: string;
    fallbackUser: string;
    logIdLabel: (id: number) => string;
    yes: string;
    no: string;
    pagination: {
      prev: string;
      next: string;
      pageLabel: string;
      totalSuffix: (total: number) => string;
    };
    errors: {
      load: string;
      noPermission: string;
    };
  };
}

export const adminTranslations: Record<Locale, AdminTranslations> = {
  bn: {
    common: {
      checkingSession: 'লগইন তথ্য যাচাই হচ্ছে...',
      connectionError: 'সার্ভারের সাথে সংযোগ করা যায়নি।',
      sessionExpired: 'লগইনের মেয়াদ শেষ হয়েছে। আবার লগইন করুন।',
      loggedOut: 'আপনি সফলভাবে লগআউট করেছেন।',
      goToAuthorizedPage: 'অনুমোদিত পেজে ফিরে যান',
      noChanges: 'কোনো তথ্য পরিবর্তন হয়নি।',
      youBadge: 'আপনি',
      active: 'সক্রিয়',
      inactive: 'নিষ্ক্রিয়',
      show: 'দেখুন',
      hide: 'লুকান',
    },
    roleDescriptions: {
      SUPER_ADMIN: 'সকল অধিকার (টিম, রোল, অডিট লগ, অর্ডার ও প্রোডাক্ট ডিলিটসহ)',
      ADMIN: 'অর্ডার, প্রোডাক্ট (ডিলিটসহ) ও অডিট লগ দেখা',
      ORDER_MANAGER: 'অর্ডার দেখা ও স্ট্যাটাস পরিবর্তন, প্রোডাক্ট শুধু দেখা',
      INVENTORY_MANAGER: 'প্রোডাক্ট, ক্যাটাগরি ও ব্র্যান্ড যোগ/এডিট (ডিলিট ও অর্ডার ছাড়া)',
      SUPPORT: 'অর্ডার ও প্রোডাক্ট শুধু দেখা (পরিবর্তন ছাড়া)',
    },
    nav: {
      categoriesTab: 'ক্যাটাগরি',
      brandsTab: 'ব্র্যান্ড',
    },
    orders: {
      title: 'অ্যাডমিন — অর্ডার ম্যানেজমেন্ট',
      subtitle:
        'Amar Bazar-এর সব ক্যাশ-অন-ডেলিভারি অর্ডার দেখুন ও স্ট্যাটাস পরিচালনা করুন।',
      loginSubtitle:
        'Amar Bazar অ্যাডমিন প্যানেলে প্রবেশ করতে আপনার স্টাফ অ্যাকাউন্ট দিয়ে লগইন করুন।',
      deniedSubtitle: 'Amar Bazar-এর অর্ডার বিভাগ।',
      deniedTitle: 'আপনার বর্তমান রোলে অর্ডারের তালিকা দেখার অনুমতি নেই।',
      deniedBody: 'আপনি প্রোডাক্ট ও স্টক পরিচালনা করতে নিচের বাটনে ক্লিক করুন।',
      goToProducts: 'প্রোডাক্টসমূহে যান',
      readOnlyNotice:
        'আপনার রোলে শুধু অর্ডার দেখার অনুমতি রয়েছে; স্ট্যাটাস পরিবর্তন করতে পারবেন না।',
      stats: {
        totalOrders: 'মোট অর্ডার',
        pending: 'পেন্ডিং',
        delivered: 'ডেলিভার্ড',
        activeRevenue: 'মোট অর্ডার মূল্য (বাতিল বাদে)',
      },
      filterAll: 'সব',
      loading: 'অর্ডারের তথ্য লোড হচ্ছে...',
      empty: 'এই ফিল্টারে কোনো অর্ডার পাওয়া যায়নি।',
      loadError: 'অর্ডারের তালিকা লোড করা যায়নি।',
      refreshError: 'অর্ডার রিফ্রেশ করা যায়নি।',
      updateError: 'অর্ডারের স্ট্যাটাস আপডেট করা যায়নি।',
      noPermissionError: 'অর্ডারের তালিকা দেখার অনুমতি আপনার অ্যাকাউন্টে নেই।',
      codLabel: 'ক্যাশ অন ডেলিভারি',
      statusLabel: 'স্ট্যাটাস:',
      savingStatus: 'সেভ হচ্ছে...',
      customerSection: 'ক্রেতার তথ্য',
      notePrefix: 'নোট:',
      itemsSection: 'অর্ডারকৃত পণ্য',
      variantPrefix: 'ভ্যারিয়েন্ট:',
      skuPrefix: 'SKU:',
      subtotal: 'সাবটোটাল',
      deliveryFee: 'ডেলিভারি চার্জ',
      total: 'মোট',
      cancelledLockedNote:
        'এই অর্ডারটি বাতিল করা হয়েছে (প্রোডাক্টের স্টক ফেরত দেওয়া হয়েছে), তাই স্ট্যাটাস আর পরিবর্তন করা যাবে না।',
      confirmCancel: (orderNumber) =>
        `${orderNumber} অর্ডারটি বাতিল করতে চান? এতে প্রোডাক্ট বা ভ্যারিয়েন্টের স্টক ডাটাবেসে ফেরত যাবে।`,
      statusUpdatedNotice: (orderNumber, statusLabel) =>
        `${orderNumber} → "${statusLabel}" হিসেবে আপডেট হয়েছে।`,
    },
    products: {
      title: 'অ্যাডমিন — প্রোডাক্ট ম্যানেজমেন্ট',
      subtitle:
        'Amar Bazar-এর প্রোডাক্ট তালিকা, ছবি, ক্যাটাগরি, ব্র্যান্ড ও ভ্যারিয়েন্ট পরিচালনা করুন।',
      loginSubtitle: 'প্রোডাক্ট ও স্টক দেখতে বা পরিচালনা করতে লগইন করুন।',
      readOnlyNotice:
        'আপনার রোলে শুধু প্রোডাক্ট ও স্টক দেখার অনুমতি রয়েছে; যোগ, এডিট বা ডিলিট করতে পারবেন না।',
      noDeleteNotice:
        'আপনি প্রোডাক্ট যোগ ও এডিট করতে পারবেন। প্রোডাক্ট, ছবি ও ভ্যারিয়েন্ট ডিলিট করার অনুমতি শুধু অ্যাডমিন ও সুপার অ্যাডমিনের রয়েছে।',
      stats: {
        totalProducts: 'মোট প্রোডাক্ট',
        lowStock: 'কম স্টক (১–৫টি)',
        outOfStock: 'স্টক শেষ',
      },
      form: {
        addTitle: 'নতুন প্রোডাক্ট যোগ করুন',
        editTitle: (id) => `প্রোডাক্ট #${id} এডিট করুন`,
        nameLabel: 'প্রোডাক্টের নাম *',
        namePlaceholder: 'যেমন: Mechanical Keyboard',
        categoryLabel: 'ক্যাটাগরি *',
        categoryPlaceholder: 'যেমন: electronics',
        priceLabel: 'দাম (৳) *',
        stockLabel: 'স্টক সংখ্যা',
        imageLabel: 'ছবির লিংক (ঐচ্ছিক)',
        imagePlaceholder: 'https://...',
        imagePreviewAlt: 'প্রোডাক্ট প্রিভিউ',
        descriptionLabel: 'বিবরণ (ঐচ্ছিক)',
        descriptionPlaceholder: 'প্রোডাক্ট সম্পর্কে সংক্ষিপ্ত তথ্য লিখুন...',
        submitAdd: 'প্রোডাক্ট যোগ করুন',
        submitEdit: 'পরিবর্তন সেভ করুন',
      },
      catalog: {
        slugLabel: 'URL Slug (ঐচ্ছিক)',
        slugPlaceholder: 'যেমন: mechanical-keyboard',
        slugHint: 'খালি রাখলে নাম থেকে স্বয়ংক্রিয়ভাবে তৈরি হবে।',
        brandLabel: 'ব্র্যান্ড (ঐচ্ছিক)',
        noBrandOption: 'ব্র্যান্ড নেই',
        statusLabel: 'প্রকাশ অবস্থা',
        activeOption: 'সক্রিয় (স্টোরে দেখাবে)',
        inactiveOption: 'নিষ্ক্রিয় (লুকানো থাকবে)',
        stockAutoManagedNote:
          'এই প্রোডাক্টে ভ্যারিয়েন্ট আছে—মোট স্টক সক্রিয় ভ্যারিয়েন্টগুলোর যোগফল থেকে স্বয়ংক্রিয়ভাবে হিসাব হয়।',
        inactiveBadge: 'নিষ্ক্রিয়',
        variantsCountBadge: (count) => `${count}টি ভ্যারিয়েন্ট`,
        imagesCountBadge: (count) => `${count}টি ছবি`,
      },
      gallery: {
        sectionTitle: 'প্রোডাক্ট ইমেজ গ্যালারি (সর্বোচ্চ ১০টি)',
        uploadHint: 'JPG, PNG, WebP বা GIF (প্রতিটি সর্বোচ্চ 5 MB, একবারে ৫টি)',
        uploadButton: 'Cloudinary-তে ছবি আপলোড করুন',
        uploading: 'আপলোড হচ্ছে...',
        setPrimary: 'প্রধান করুন',
        primaryBadge: 'প্রধান ছবি',
        moveLeft: 'আগে নিন',
        moveRight: 'পরে নিন',
        remove: 'মুছুন',
        addUrlLabel: 'অথবা ছবির লিংক যুক্ত করুন',
        addUrlPlaceholder: 'https://...',
        addUrlButton: 'লিংক যুক্ত করুন',
        empty: 'এখনো কোনো গ্যালারি ছবি নেই।',
        limitReached: (max) => `সর্বোচ্চ ${max}টি ছবি যুক্ত করা যাবে।`,
        uploadedNotice: (count) => `${count}টি ছবি সফলভাবে আপলোড হয়েছে।`,
        primaryUpdatedNotice: 'প্রধান ছবি পরিবর্তন হয়েছে।',
        deletedNotice: 'ছবিটি সফলভাবে মুছে ফেলা হয়েছে।',
        reorderedNotice: 'ছবিগুলোর ক্রম আপডেট হয়েছে।',
        uploadError: 'ছবি আপলোড করা যায়নি।',
        primaryError: 'প্রধান ছবি পরিবর্তন করা যায়নি।',
        deleteError: 'ছবিটি মুছে ফেলা যায়নি।',
        reorderError: 'ছবিগুলোর ক্রম আপডেট করা যায়নি।',
        confirmDelete: 'এই ছবিটি প্রোডাক্ট ও Cloudinary থেকে মুছে ফেলতে চান?',
      },
      variants: {
        sectionTitle: 'প্রোডাক্ট ভ্যারিয়েন্ট (সাইজ, রঙ ও SKU)',
        subtitle:
          'ভ্যারিয়েন্ট যোগ করলে মূল স্টক স্বয়ংক্রিয়ভাবে সক্রিয় ভ্যারিয়েন্টগুলোর যোগফলে আপডেট হবে।',
        addHeading: 'নতুন ভ্যারিয়েন্ট যোগ করুন',
        editHeading: (sku) => `ভ্যারিয়েন্ট এডিট: ${sku}`,
        skuLabel: 'SKU *',
        skuPlaceholder: 'যেমন: TSHIRT-BLK-XL',
        sizeLabel: 'সাইজ',
        sizePlaceholder: 'যেমন: XL',
        colorLabel: 'রঙ',
        colorPlaceholder: 'যেমন: কালো',
        colorHexLabel: 'রঙের কোড (ঐচ্ছিক)',
        priceOverrideLabel: 'আলাদা দাম (৳, ঐচ্ছিক)',
        priceOverridePlaceholder: 'খালি রাখলে মূল দাম',
        stockLabel: 'স্টক *',
        imageUrlLabel: 'ভ্যারিয়েন্ট ছবি (ঐচ্ছিক)',
        imageUrlPlaceholder: 'https://...',
        uploadImageButton: 'ছবি আপলোড',
        activeLabel: 'বিক্রির জন্য সক্রিয়',
        addSubmit: 'ভ্যারিয়েন্ট যোগ করুন',
        saveSubmit: 'ভ্যারিয়েন্ট আপডেট করুন',
        cancelEdit: 'বাতিল',
        editAction: 'এডিট',
        deleteAction: 'ডিলিট',
        empty: 'এই প্রোডাক্টে এখনো কোনো ভ্যারিয়েন্ট নেই।',
        basePriceLabel: (price) => `মূল দাম (৳${price})`,
        createdNotice: (sku) => `ভ্যারিয়েন্ট "${sku}" যোগ হয়েছে।`,
        updatedNotice: (sku) => `ভ্যারিয়েন্ট "${sku}" আপডেট হয়েছে।`,
        deletedNotice: (sku) => `ভ্যারিয়েন্ট "${sku}" মুছে ফেলা হয়েছে।`,
        confirmDelete: (sku) =>
          `"${sku}" ভ্যারিয়েন্টটি মুছে ফেলতে চান? (পুরনো অর্ডারের SKU তথ্য অক্ষত থাকবে।)`,
        saveError: 'ভ্যারিয়েন্ট সেভ করা যায়নি।',
        deleteError: 'ভ্যারিয়েন্ট মুছে ফেলা যায়নি।',
        invalidSku: 'সঠিক SKU দিন (শুধু ইংরেজি অক্ষর, সংখ্যা, -, _ বা .)।',
        invalidStock: 'ভ্যারিয়েন্টের স্টক পূর্ণসংখ্যা (০ বা তার বেশি) হতে হবে।',
        invalidPriceOverride:
          'আলাদা দাম পূর্ণসংখ্যা (০ বা তার বেশি) অথবা খালি হতে হবে।',
        invalidColorHex: 'রঙের কোড #RRGGBB ফরম্যাটে হতে হবে (যেমন: #111827)।',
      },
      errors: {
        load: 'প্রোডাক্টের তালিকা লোড করা যায়নি।',
        refresh: 'প্রোডাক্ট রিফ্রেশ করা যায়নি।',
        saveNew: 'নতুন প্রোডাক্ট যোগ করা যায়নি।',
        saveEdit: 'প্রোডাক্ট আপডেট করা যায়নি।',
        delete: 'প্রোডাক্ট ডিলিট করা যায়নি।',
        missingFields: 'প্রোডাক্টের নাম ও ক্যাটাগরি অবশ্যই দিতে হবে।',
        invalidPrice: 'সঠিক দাম দিন (পূর্ণসংখ্যা, ০ বা তার বেশি)।',
        invalidStock: 'সঠিক স্টক সংখ্যা দিন (পূর্ণসংখ্যা, ০ বা তার বেশি)।',
        invalidImageUrl: 'ছবির লিংকটি http:// বা https:// দিয়ে শুরু হতে হবে।',
        genericSave: 'প্রোডাক্ট সেভ করার সময় সমস্যা হয়েছে।',
      },
      notices: {
        added: (name) => `"${name}" সফলভাবে স্টোরে যোগ হয়েছে।`,
        updated: (name) => `"${name}" সফলভাবে আপডেট হয়েছে।`,
        deleted: (name) => `"${name}" মুছে ফেলা হয়েছে।`,
      },
      confirmDelete: (name) =>
        `"${name}" প্রোডাক্টটি মুছে ফেলতে চান? (পুরনো অর্ডারের হিসাব অক্ষত থাকবে।)`,
      loading: 'প্রোডাক্টের তালিকা লোড হচ্ছে...',
      empty: 'কোনো প্রোডাক্ট পাওয়া যায়নি।',
      stockBadge: (count) => `স্টক: ${count}টি`,
    },
    categories: {
      title: 'অ্যাডমিন — ক্যাটাগরি ম্যানেজমেন্ট',
      subtitle:
        'বাংলা ও ইংরেজি নাম, ছবি এবং ক্রমসহ স্টোরের ক্যাটাগরি পরিচালনা করুন।',
      loginSubtitle: 'ক্যাটাগরি পরিচালনা করতে স্টাফ অ্যাকাউন্ট দিয়ে লগইন করুন।',
      deniedTitle: 'ক্যাটাগরি পরিচালনার অনুমতি আপনার বর্তমান রোলে নেই।',
      deniedBody: 'সুপার অ্যাডমিন, অ্যাডমিন অথবা ইনভেন্টরি ম্যানেজার এই পেজ ব্যবহার করতে পারেন।',
      noDeleteNotice:
        'আপনি ক্যাটাগরি যোগ ও এডিট করতে পারবেন। ডিলিট করার অনুমতি শুধু অ্যাডমিন ও সুপার অ্যাডমিনের রয়েছে।',
      stats: {
        total: 'মোট ক্যাটাগরি',
        active: 'সক্রিয়',
        inactive: 'নিষ্ক্রিয়',
        linkedProducts: 'যুক্ত প্রোডাক্ট',
      },
      form: {
        addTitle: 'নতুন ক্যাটাগরি যোগ করুন',
        editTitle: (id) => `ক্যাটাগরি #${id} এডিট করুন`,
        nameBnLabel: 'বাংলা নাম *',
        nameBnPlaceholder: 'যেমন: ইলেকট্রনিক্স',
        nameEnLabel: 'ইংরেজি নাম *',
        nameEnPlaceholder: 'যেমন: Electronics',
        slugLabel: 'URL Slug (ঐচ্ছিক)',
        slugPlaceholder: 'যেমন: electronics',
        slugHint: 'খালি রাখলে ইংরেজি নাম থেকে স্বয়ংক্রিয়ভাবে তৈরি হবে।',
        sortOrderLabel: 'প্রদর্শনের ক্রম (Sort Order)',
        imageLabel: 'ক্যাটাগরি ছবি (ঐচ্ছিক)',
        imagePlaceholder: 'https://...',
        uploadButton: 'ছবি আপলোড করুন',
        uploading: 'আপলোড হচ্ছে...',
        removeImage: 'ছবি সরান',
        descriptionLabel: 'বিবরণ (ঐচ্ছিক)',
        descriptionPlaceholder: 'ক্যাটাগরি সম্পর্কে সংক্ষিপ্ত বিবরণ...',
        activeLabel: 'স্টোরে সক্রিয় রাখুন',
        submitAdd: 'ক্যাটাগরি যোগ করুন',
        submitEdit: 'পরিবর্তন সেভ করুন',
        saving: 'সেভ হচ্ছে...',
        cancelEdit: 'বাতিল',
      },
      actions: {
        edit: 'এডিট',
        delete: 'ডিলিট',
        activate: 'সক্রিয় করুন',
        deactivate: 'নিষ্ক্রিয় করুন',
      },
      labels: {
        slugPrefix: 'Slug:',
        sortPrefix: 'ক্রম:',
        productsCount: (count) => `${count}টি প্রোডাক্ট`,
        noImage: 'ছবি নেই',
      },
      notices: {
        created: (name) => `"${name}" ক্যাটাগরি তৈরি হয়েছে।`,
        updated: (name, syncedProducts) =>
          syncedProducts > 0
            ? `"${name}" আপডেট হয়েছে (${syncedProducts}টি প্রোডাক্টের slug সিঙ্ক হয়েছে)।`
            : `"${name}" ক্যাটাগরি আপডেট হয়েছে।`,
        deleted: (name) => `"${name}" ক্যাটাগরি মুছে ফেলা হয়েছে।`,
        imageUploaded: 'ক্যাটাগরি ছবি আপলোড হয়েছে।',
      },
      errors: {
        load: 'ক্যাটাগরি তালিকা লোড করা যায়নি।',
        refresh: 'ক্যাটাগরি রিফ্রেশ করা যায়নি।',
        noPermission: 'ক্যাটাগরি দেখার বা পরিচালনার অনুমতি আপনার নেই।',
        invalidNameBn: 'সঠিক বাংলা নাম দিন (সর্বোচ্চ ৮০ অক্ষর)।',
        invalidNameEn: 'সঠিক ইংরেজি নাম দিন (সর্বোচ্চ ৮০ অক্ষর)।',
        invalidSortOrder: 'ক্রম অবশ্যই 0 থেকে 9999-এর মধ্যে পূর্ণসংখ্যা হতে হবে।',
        invalidImageUrl: 'ছবির জন্য সঠিক http:// বা https:// লিংক দিন।',
        uploadError: 'ছবি আপলোড করা যায়নি।',
        save: 'ক্যাটাগরি সেভ করা যায়নি।',
        delete: 'ক্যাটাগরি মুছে ফেলা যায়নি।',
      },
      confirmDelete: (name) => `"${name}" ক্যাটাগরিটি মুছে ফেলতে চান?`,
      loading: 'ক্যাটাগরি তালিকা লোড হচ্ছে...',
      empty: 'এখনো কোনো ক্যাটাগরি নেই।',
    },
    brands: {
      title: 'অ্যাডমিন — ব্র্যান্ড ম্যানেজমেন্ট',
      subtitle: 'স্টোরের প্রোডাক্ট ব্র্যান্ড ও লোগো পরিচালনা করুন।',
      loginSubtitle: 'ব্র্যান্ড পরিচালনা করতে স্টাফ অ্যাকাউন্ট দিয়ে লগইন করুন।',
      deniedTitle: 'ব্র্যান্ড পরিচালনার অনুমতি আপনার বর্তমান রোলে নেই।',
      deniedBody: 'সুপার অ্যাডমিন, অ্যাডমিন অথবা ইনভেন্টরি ম্যানেজার এই পেজ ব্যবহার করতে পারেন।',
      noDeleteNotice:
        'আপনি ব্র্যান্ড যোগ ও এডিট করতে পারবেন। ডিলিট করার অনুমতি শুধু অ্যাডমিন ও সুপার অ্যাডমিনের রয়েছে।',
      stats: {
        total: 'মোট ব্র্যান্ড',
        active: 'সক্রিয়',
        inactive: 'নিষ্ক্রিয়',
        linkedProducts: 'যুক্ত প্রোডাক্ট',
      },
      form: {
        addTitle: 'নতুন ব্র্যান্ড যোগ করুন',
        editTitle: (id) => `ব্র্যান্ড #${id} এডিট করুন`,
        nameLabel: 'ব্র্যান্ডের নাম *',
        namePlaceholder: 'যেমন: Walton / Aarong',
        slugLabel: 'URL Slug (ঐচ্ছিক)',
        slugPlaceholder: 'যেমন: walton',
        slugHint: 'খালি রাখলে নাম থেকে স্বয়ংক্রিয়ভাবে তৈরি হবে।',
        logoLabel: 'ব্র্যান্ড লোগো (ঐচ্ছিক)',
        logoPlaceholder: 'https://...',
        uploadButton: 'লোগো আপলোড করুন',
        uploading: 'আপলোড হচ্ছে...',
        removeLogo: 'লোগো সরান',
        activeLabel: 'স্টোরে সক্রিয় রাখুন',
        submitAdd: 'ব্র্যান্ড যোগ করুন',
        submitEdit: 'পরিবর্তন সেভ করুন',
        saving: 'সেভ হচ্ছে...',
        cancelEdit: 'বাতিল',
      },
      actions: {
        edit: 'এডিট',
        delete: 'ডিলিট',
        activate: 'সক্রিয় করুন',
        deactivate: 'নিষ্ক্রিয় করুন',
      },
      labels: {
        slugPrefix: 'Slug:',
        productsCount: (count) => `${count}টি প্রোডাক্ট`,
        noLogo: 'লোগো নেই',
      },
      notices: {
        created: (name) => `"${name}" ব্র্যান্ড তৈরি হয়েছে।`,
        updated: (name) => `"${name}" ব্র্যান্ড আপডেট হয়েছে।`,
        deleted: (name) => `"${name}" ব্র্যান্ড মুছে ফেলা হয়েছে।`,
        logoUploaded: 'ব্র্যান্ড লোগো আপলোড হয়েছে।',
      },
      errors: {
        load: 'ব্র্যান্ড তালিকা লোড করা যায়নি।',
        refresh: 'ব্র্যান্ড রিফ্রেশ করা যায়নি।',
        noPermission: 'ব্র্যান্ড দেখার বা পরিচালনার অনুমতি আপনার নেই।',
        invalidName: 'সঠিক ব্র্যান্ডের নাম দিন (সর্বোচ্চ ৮০ অক্ষর)।',
        invalidLogoUrl: 'লোগোর জন্য সঠিক http:// বা https:// লিংক দিন।',
        uploadError: 'লোগো আপলোড করা যায়নি।',
        save: 'ব্র্যান্ড সেভ করা যায়নি।',
        delete: 'ব্র্যান্ড মুছে ফেলা যায়নি।',
      },
      confirmDelete: (name) => `"${name}" ব্র্যান্ডটি মুছে ফেলতে চান?`,
      loading: 'ব্র্যান্ড তালিকা লোড হচ্ছে...',
      empty: 'এখনো কোনো ব্র্যান্ড নেই।',
    },
    users: {
      title: 'অ্যাডমিন — টিম ম্যানেজমেন্ট',
      subtitle:
        'নতুন স্টাফ যোগ করুন, রোল নির্ধারণ করুন, পাসওয়ার্ড রিসেট বা অ্যাকাউন্ট নিষ্ক্রিয় করুন।',
      loginSubtitle:
        'টিম ম্যানেজমেন্টে প্রবেশ করতে সুপার অ্যাডমিন অ্যাকাউন্ট দিয়ে লগইন করুন।',
      deniedSubtitle: 'Amar Bazar-এর স্টাফ ও রোল পরিচালনা বিভাগ।',
      deniedTitle: 'শুধু সুপার অ্যাডমিন টিম ও রোল পরিচালনা করতে পারেন।',
      deniedBody: 'আপনার বর্তমান রোলে এই পেজটি দেখার অনুমতি নেই।',
      stats: {
        totalStaff: 'মোট স্টাফ',
        active: 'সক্রিয়',
        inactive: 'নিষ্ক্রিয়',
        activeSuperAdmins: 'সক্রিয় সুপার অ্যাডমিন',
      },
      createForm: {
        heading: 'নতুন স্টাফ যোগ করুন',
        nameLabel: 'নাম *',
        namePlaceholder: 'যেমন: রাফি আহমেদ',
        emailLabel: 'ইমেইল *',
        emailPlaceholder: 'rafi@amarbazar.local',
        roleLabel: 'রোল *',
        passwordLabel: 'প্রাথমিক পাসওয়ার্ড *',
        passwordPlaceholder: 'কমপক্ষে ৮ অক্ষর',
        submit: 'স্টাফ তৈরি করুন',
        submitting: 'তৈরি হচ্ছে...',
      },
      actions: {
        edit: 'এডিট',
        password: 'পাসওয়ার্ড',
        deactivate: 'নিষ্ক্রিয় করুন',
        activate: 'সক্রিয় করুন',
        updating: 'আপডেট হচ্ছে...',
        save: 'সেভ',
        saving: 'সেভ হচ্ছে...',
        reset: 'রিসেট করুন',
        resetting: 'রিসেট হচ্ছে...',
        cancel: 'বাতিল',
      },
      labels: {
        lastLogin: 'সর্বশেষ লগইন:',
        neverLoggedIn: 'এখনো লগইন করেননি',
        createdAt: 'তৈরি:',
        nameLabel: 'নাম',
        roleLabel: 'রোল',
        newPasswordLabel: 'নতুন পাসওয়ার্ড (কমপক্ষে ৮ অক্ষর)',
        newPasswordPlaceholder: 'নতুন শক্ত পাসওয়ার্ড দিন',
      },
      hints: {
        selfRoleLocked:
          'নিরাপত্তার কারণে নিজের SUPER_ADMIN রোল নিজে পরিবর্তন করা যাবে না।',
        roleChangeRevokes: 'রোল পরিবর্তন হলে এই স্টাফকে আবার লগইন করতে হবে।',
        passwordResetRevokes:
          'পাসওয়ার্ড রিসেট করলে এই অ্যাকাউন্টের আগের সব লগইন সেশন তাৎক্ষণিকভাবে বাতিল হয়ে যাবে।',
        selfDeactivateTooltip: 'নিজের অ্যাকাউন্ট নিষ্ক্রিয় করা যাবে না',
        lastSuperAdminTooltip:
          'সর্বশেষ সক্রিয় সুপার অ্যাডমিন নিষ্ক্রিয় করা যাবে না',
      },
      loading: 'স্টাফ তালিকা লোড হচ্ছে...',
      empty: 'কোনো স্টাফ অ্যাকাউন্ট পাওয়া যায়নি।',
      errors: {
        load: 'স্টাফ তালিকা লোড করা যায়নি।',
        refresh: 'স্টাফ তালিকা রিফ্রেশ করা যায়নি।',
        noPermission: 'টিম ম্যানেজমেন্ট দেখার অনুমতি আপনার অ্যাকাউন্টে নেই।',
        invalidName: 'সঠিক নাম লিখুন (২ থেকে ১০০ অক্ষরের মধ্যে)।',
        invalidEmail: 'সঠিক ইমেইল ঠিকানা দিন।',
        invalidPassword: 'পাসওয়ার্ড কমপক্ষে ৮ অক্ষরের (সর্বোচ্চ ১২৮) হতে হবে।',
        create: 'নতুন স্টাফ অ্যাকাউন্ট তৈরি করা যায়নি।',
        update: 'স্টাফ অ্যাকাউন্ট আপডেট করা যায়নি।',
        resetPassword: 'পাসওয়ার্ড রিসেট করা যায়নি।',
        toggleStatus: 'অ্যাকাউন্টের স্ট্যাটাস পরিবর্তন করা যায়নি।',
        genericCreate: 'নতুন স্টাফ তৈরি করার সময় সমস্যা হয়েছে।',
        genericUpdate: 'তথ্য আপডেট করার সময় সমস্যা হয়েছে।',
        genericReset: 'পাসওয়ার্ড রিসেট করার সময় সমস্যা হয়েছে।',
        genericToggle: 'স্ট্যাটাস পরিবর্তনের সময় সমস্যা হয়েছে।',
      },
      notices: {
        created: (name, roleLabel) =>
          `"${name}" (${roleLabel}) সফলভাবে টিমে যুক্ত হয়েছেন।`,
        updated: (name, roleChanged) =>
          roleChanged
            ? `"${name}"-এর তথ্য আপডেট হয়েছে (রোল পরিবর্তনের ফলে আগের লগইন সেশন বাতিল হয়েছে)।`
            : `"${name}"-এর তথ্য সফলভাবে আপডেট হয়েছে।`,
        passwordReset: (name) =>
          `"${name}"-এর পাসওয়ার্ড রিসেট হয়েছে এবং আগের সব লগইন সেশন বাতিল করা হয়েছে।`,
        activated: (name) => `"${name}" অ্যাকাউন্টটি সক্রিয় করা হয়েছে।`,
        deactivated: (name) =>
          `"${name}" অ্যাকাউন্টটি নিষ্ক্রিয় করা হয়েছে (লগইন সেশন বাতিল)।`,
        selfPasswordReset:
          'আপনার পাসওয়ার্ড পরিবর্তন হয়েছে। নতুন পাসওয়ার্ড দিয়ে আবার লগইন করুন।',
      },
      confirms: {
        selfPasswordReset:
          'আপনি নিজের পাসওয়ার্ড রিসেট করতে যাচ্ছেন। এতে আপনার বর্তমান সেশন বাতিল হবে এবং নতুন পাসওয়ার্ড দিয়ে আবার লগইন করতে হবে। এগোবেন?',
        activate: (name) => `"${name}" অ্যাকাউন্টটি আবার সক্রিয় করতে চান?`,
        deactivate: (name) =>
          `"${name}" অ্যাকাউন্টটি নিষ্ক্রিয় করতে চান? এতে তার বর্তমান লগইন সেশন সাথে সাথে বন্ধ হয়ে যাবে।`,
      },
    },
    logs: {
      title: 'অ্যাডমিন — অডিট লগ',
      subtitle:
        'কে, কখন, কোন রোলে থেকে অর্ডার, প্রোডাক্ট, ক্যাটাগরি, ব্র্যান্ড বা স্টাফ অ্যাকাউন্টে পরিবর্তন এনেছেন তা এখানে দেখুন।',
      loginSubtitle:
        'অডিট লগ দেখতে অ্যাডমিন বা সুপার অ্যাডমিন অ্যাকাউন্ট দিয়ে লগইন করুন।',
      deniedSubtitle: 'Amar Bazar-এর কার্যক্রম ও পরিবর্তনের ইতিহাস।',
      deniedTitle: 'শুধু সুপার অ্যাডমিন ও অ্যাডমিন অডিট লগ দেখতে পারেন।',
      deniedBody: 'আপনার বর্তমান রোলে এই পেজটি দেখার অনুমতি নেই।',
      stats: {
        totalRecords: 'মোট রেকর্ড',
        onThisPage: 'এই পেজে',
        page: 'পেজ',
      },
      filters: {
        searchLabel: 'খুঁজুন',
        searchPlaceholder: 'ইমেইল, ORD-0001...',
        actionLabel: 'অ্যাকশন',
        allActions: 'সব অ্যাকশন',
        targetLabel: 'বিভাগ',
        allTargets: 'সব বিভাগ',
        roleLabel: 'রোল',
        allRoles: 'সব রোল',
        limitLabel: 'প্রতি পেজে',
        perPageOption: (count) => `${count}টি`,
        apply: 'ফিল্টার প্রয়োগ করুন',
        reset: 'রিসেট',
      },
      targets: {
        Order: 'অর্ডার (Order)',
        Product: 'প্রোডাক্ট (Product)',
        Category: 'ক্যাটাগরি (Category)',
        Brand: 'ব্র্যান্ড (Brand)',
        Media: 'মিডিয়া / ছবি (Media)',
        User: 'স্টাফ (User)',
      },
      actions: {
        STAFF_LOGIN: 'স্টাফ লগইন',
        ORDER_STATUS_UPDATED: 'অর্ডার স্ট্যাটাস পরিবর্তন',
        PRODUCT_CREATED: 'প্রোডাক্ট যোগ',
        PRODUCT_UPDATED: 'প্রোডাক্ট আপডেট',
        PRODUCT_DELETED: 'প্রোডাক্ট ডিলিট',
        PRODUCT_IMAGE_ADDED: 'প্রোডাক্ট ছবি যুক্ত',
        PRODUCT_PRIMARY_IMAGE_UPDATED: 'প্রধান ছবি পরিবর্তন',
        PRODUCT_IMAGE_DELETED: 'প্রোডাক্ট ছবি ডিলিট',
        PRODUCT_IMAGES_REORDERED: 'প্রোডাক্ট ছবির ক্রম পরিবর্তন',
        PRODUCT_VARIANT_CREATED: 'ভ্যারিয়েন্ট যোগ',
        PRODUCT_VARIANT_UPDATED: 'ভ্যারিয়েন্ট আপডেট',
        PRODUCT_VARIANT_DELETED: 'ভ্যারিয়েন্ট ডিলিট',
        CATEGORY_CREATED: 'ক্যাটাগরি তৈরি',
        CATEGORY_UPDATED: 'ক্যাটাগরি আপডেট',
        CATEGORY_DELETED: 'ক্যাটাগরি ডিলিট',
        BRAND_CREATED: 'ব্র্যান্ড তৈরি',
        BRAND_UPDATED: 'ব্র্যান্ড আপডেট',
        BRAND_DELETED: 'ব্র্যান্ড ডিলিট',
        IMAGE_UPLOADED: 'ছবি আপলোড',
        IMAGE_BATCH_UPLOADED: 'একাধিক ছবি আপলোড',
        IMAGE_DELETED: 'ছবি ডিলিট',
        USER_CREATED: 'স্টাফ তৈরি',
        USER_UPDATED: 'স্টাফ আপডেট',
        USER_PASSWORD_RESET: 'পাসওয়ার্ড রিসেট',
      },
      fields: {
        name: 'নাম',
        nameBn: 'বাংলা নাম',
        nameEn: 'ইংরেজি নাম',
        productName: 'প্রোডাক্ট',
        previousName: 'আগের নাম',
        newName: 'নতুন নাম',
        slug: 'Slug',
        previousSlug: 'আগের Slug',
        newSlug: 'নতুন Slug',
        sortOrder: 'ক্রম',
        syncedProducts: 'সিঙ্ক হওয়া প্রোডাক্ট',
        email: 'ইমেইল',
        role: 'রোল',
        isActive: 'স্ট্যাটাস',
        category: 'ক্যাটাগরি',
        categoryId: 'ক্যাটাগরি ID',
        brandId: 'ব্র্যান্ড ID',
        price: 'দাম',
        stock: 'স্টক',
        hasVariants: 'ভ্যারিয়েন্ট আছে',
        variantCount: 'ভ্যারিয়েন্ট সংখ্যা',
        variantId: 'ভ্যারিয়েন্ট ID',
        sku: 'SKU',
        size: 'সাইজ',
        color: 'রঙ',
        syncedTotalStock: 'মোট সিঙ্ক স্টক',
        imageCount: 'ছবি সংখ্যা',
        addedCount: 'যুক্ত ছবির সংখ্যা',
        imageId: 'ছবি ID',
        imageIds: 'ছবি ID-সমূহ',
        provider: 'প্রোভাইডার',
        folder: 'ফোল্ডার',
        url: 'URL',
        publicId: 'Public ID',
        publicIds: 'Public ID-সমূহ',
        format: 'ফরম্যাট',
        bytes: 'সাইজ (বাইট)',
        originalName: 'ফাইলের নাম',
        count: 'সংখ্যা',
        wasPrimary: 'আগে প্রধান ছবি ছিল',
        promotedImageId: 'নতুন প্রধান ছবি ID',
        syncedProductImage: 'মূল ছবি সিঙ্ক',
        cloudinaryResult: 'Cloudinary ফলাফল',
        changedFields: 'পরিবর্তিত ফিল্ড',
        description: 'বিবরণ',
        image: 'ছবি',
        orderId: 'অর্ডার ID',
        orderNumber: 'অর্ডার নম্বর',
        fromStatus: 'আগের স্ট্যাটাস',
        toStatus: 'নতুন স্ট্যাটাস',
        restocked: 'স্টক ফেরত',
        restockedUnits: 'ফেরত স্টক সংখ্যা',
        syncedProductIds: 'সিঙ্ক হওয়া প্রোডাক্ট ID',
        sessionsRevoked: 'আগের সেশন বাতিল',
      },
      loading: 'অডিট লগ লোড হচ্ছে...',
      empty: 'এই ফিল্টারে কোনো অডিট লগ পাওয়া যায়নি।',
      noFieldChanges: 'তথ্যে কোনো পরিবর্তন ছিল না।',
      fallbackUser: 'অ্যাকাউন্ট',
      logIdLabel: (id) => `· লগ #${id}`,
      yes: 'হ্যাঁ',
      no: 'না',
      pagination: {
        prev: '← আগের পেজ',
        next: 'পরের পেজ →',
        pageLabel: 'পেজ',
        totalSuffix: (total) => `(মোট ${total}টি লগ)`,
      },
      errors: {
        load: 'অডিট লগ লোড করা যায়নি।',
        noPermission: 'অডিট লগ দেখার অনুমতি আপনার অ্যাকাউন্টে নেই।',
      },
    },
  },
  en: {
    common: {
      checkingSession: 'Checking session...',
      connectionError: 'Could not connect to the server.',
      sessionExpired: 'Your session has expired. Please sign in again.',
      loggedOut: 'You have been logged out.',
      goToAuthorizedPage: 'Go to authorized page',
      noChanges: 'No changes were made.',
      youBadge: 'You',
      active: 'Active',
      inactive: 'Inactive',
      show: 'Show',
      hide: 'Hide',
    },
    roleDescriptions: {
      SUPER_ADMIN:
        'Full access (team, roles, audit logs, orders, and product deletion)',
      ADMIN: 'Manage orders, products (including deletion), and view audit logs',
      ORDER_MANAGER: 'View orders & update statuses, view products only',
      INVENTORY_MANAGER:
        'Add & edit products, categories, and brands (no deletion or order access)',
      SUPPORT: 'Read-only access to orders and products',
    },
    nav: {
      categoriesTab: 'Categories',
      brandsTab: 'Brands',
    },
    orders: {
      title: 'Admin — Order Management',
      subtitle:
        'View and update statuses for all Amar Bazar cash-on-delivery orders.',
      loginSubtitle:
        'Sign in with your staff account to access the Amar Bazar admin panel.',
      deniedSubtitle: 'Amar Bazar order management section.',
      deniedTitle: 'Your current role does not have access to orders.',
      deniedBody: 'Use the button below to manage products and stock.',
      goToProducts: 'Go to Products',
      readOnlyNotice:
        'Your role has read-only access to orders; status updates are disabled.',
      stats: {
        totalOrders: 'Total orders',
        pending: 'Pending',
        delivered: 'Delivered',
        activeRevenue: 'Order value (excl. cancelled)',
      },
      filterAll: 'All',
      loading: 'Loading orders...',
      empty: 'No orders found for this filter.',
      loadError: 'Could not load orders.',
      refreshError: 'Could not refresh orders.',
      updateError: 'Could not update order status.',
      noPermissionError: 'Your account does not have permission to view orders.',
      codLabel: 'Cash on Delivery',
      statusLabel: 'Status:',
      savingStatus: 'Saving...',
      customerSection: 'Customer Details',
      notePrefix: 'Note:',
      itemsSection: 'Ordered Items',
      variantPrefix: 'Variant:',
      skuPrefix: 'SKU:',
      subtotal: 'Subtotal',
      deliveryFee: 'Delivery fee',
      total: 'Total',
      cancelledLockedNote:
        'This order was cancelled (stock has been restored) and its status can no longer be changed.',
      confirmCancel: (orderNumber) =>
        `Cancel order ${orderNumber}? Product or variant stock will be restored in the database.`,
      statusUpdatedNotice: (orderNumber, statusLabel) =>
        `${orderNumber} updated to "${statusLabel}".`,
    },
    products: {
      title: 'Admin — Product Management',
      subtitle:
        'Manage Amar Bazar products, images, categories, brands, and variants.',
      loginSubtitle: 'Sign in to view or manage products and inventory.',
      readOnlyNotice:
        'Your role has read-only access to products and stock; adding, editing, or deleting is disabled.',
      noDeleteNotice:
        'You can add and edit products. Only Admins and Super Admins can delete products, images, or variants.',
      stats: {
        totalProducts: 'Total products',
        lowStock: 'Low stock (1–5)',
        outOfStock: 'Out of stock',
      },
      form: {
        addTitle: 'Add new product',
        editTitle: (id) => `Edit product #${id}`,
        nameLabel: 'Product name *',
        namePlaceholder: 'e.g., Mechanical Keyboard',
        categoryLabel: 'Category *',
        categoryPlaceholder: 'e.g., electronics',
        priceLabel: 'Price (৳) *',
        stockLabel: 'Stock quantity',
        imageLabel: 'Image URL (optional)',
        imagePlaceholder: 'https://...',
        imagePreviewAlt: 'Product preview',
        descriptionLabel: 'Description (optional)',
        descriptionPlaceholder: 'Write a brief description...',
        submitAdd: 'Add product',
        submitEdit: 'Save changes',
      },
      catalog: {
        slugLabel: 'URL Slug (optional)',
        slugPlaceholder: 'e.g., mechanical-keyboard',
        slugHint: 'Leave blank to generate automatically from the name.',
        brandLabel: 'Brand (optional)',
        noBrandOption: 'No brand',
        statusLabel: 'Visibility',
        activeOption: 'Active (visible on store)',
        inactiveOption: 'Inactive (hidden)',
        stockAutoManagedNote:
          'This product uses variants—total stock is synced automatically from active variants.',
        inactiveBadge: 'Inactive',
        variantsCountBadge: (count) => `${count} variants`,
        imagesCountBadge: (count) => `${count} images`,
      },
      gallery: {
        sectionTitle: 'Product Image Gallery (max 10)',
        uploadHint: 'JPG, PNG, WebP, or GIF (max 5 MB each, up to 5 at once)',
        uploadButton: 'Upload to Cloudinary',
        uploading: 'Uploading...',
        setPrimary: 'Set primary',
        primaryBadge: 'Primary',
        moveLeft: 'Move left',
        moveRight: 'Move right',
        remove: 'Remove',
        addUrlLabel: 'Or add image URL',
        addUrlPlaceholder: 'https://...',
        addUrlButton: 'Add URL',
        empty: 'No gallery images yet.',
        limitReached: (max) => `Maximum of ${max} images allowed.`,
        uploadedNotice: (count) => `${count} image(s) uploaded successfully.`,
        primaryUpdatedNotice: 'Primary image updated.',
        deletedNotice: 'Image deleted successfully.',
        reorderedNotice: 'Image order updated.',
        uploadError: 'Could not upload images.',
        primaryError: 'Could not update primary image.',
        deleteError: 'Could not delete image.',
        reorderError: 'Could not reorder images.',
        confirmDelete: 'Delete this image from the product and Cloudinary?',
      },
      variants: {
        sectionTitle: 'Product Variants (Size, Color & SKU)',
        subtitle:
          'When variants exist, total product stock syncs automatically from active variants.',
        addHeading: 'Add new variant',
        editHeading: (sku) => `Edit variant: ${sku}`,
        skuLabel: 'SKU *',
        skuPlaceholder: 'e.g., TSHIRT-BLK-XL',
        sizeLabel: 'Size',
        sizePlaceholder: 'e.g., XL',
        colorLabel: 'Color',
        colorPlaceholder: 'e.g., Black',
        colorHexLabel: 'Color Hex (optional)',
        priceOverrideLabel: 'Price override (৳, optional)',
        priceOverridePlaceholder: 'Blank uses base price',
        stockLabel: 'Stock *',
        imageUrlLabel: 'Variant image (optional)',
        imageUrlPlaceholder: 'https://...',
        uploadImageButton: 'Upload image',
        activeLabel: 'Active for sale',
        addSubmit: 'Add variant',
        saveSubmit: 'Save variant',
        cancelEdit: 'Cancel',
        editAction: 'Edit',
        deleteAction: 'Delete',
        empty: 'No variants added yet.',
        basePriceLabel: (price) => `Base price (৳${price})`,
        createdNotice: (sku) => `Variant "${sku}" added.`,
        updatedNotice: (sku) => `Variant "${sku}" updated.`,
        deletedNotice: (sku) => `Variant "${sku}" deleted.`,
        confirmDelete: (sku) =>
          `Delete variant "${sku}"? Past order SKU records will remain intact.`,
        saveError: 'Could not save variant.',
        deleteError: 'Could not delete variant.',
        invalidSku: 'Enter a valid SKU (letters, numbers, -, _, or . only).',
        invalidStock: 'Variant stock must be a whole number (0 or higher).',
        invalidPriceOverride:
          'Price override must be a whole number (0 or higher) or blank.',
        invalidColorHex: 'Color hex must match #RRGGBB (e.g., #111827).',
      },
      errors: {
        load: 'Could not load products.',
        refresh: 'Could not refresh products.',
        saveNew: 'Could not add the product.',
        saveEdit: 'Could not update the product.',
        delete: 'Could not delete the product.',
        missingFields: 'Product name and category are required.',
        invalidPrice: 'Enter a valid price (whole number, 0 or higher).',
        invalidStock: 'Enter a valid stock quantity (whole number, 0 or higher).',
        invalidImageUrl: 'Image URL must start with http:// or https://.',
        genericSave: 'Something went wrong while saving the product.',
      },
      notices: {
        added: (name) => `"${name}" has been added to the store.`,
        updated: (name) => `"${name}" has been updated.`,
        deleted: (name) => `"${name}" has been deleted.`,
      },
      confirmDelete: (name) =>
        `Delete "${name}"? Past order records will remain intact.`,
      loading: 'Loading products...',
      empty: 'No products found.',
      stockBadge: (count) => `Stock: ${count}`,
    },
    categories: {
      title: 'Admin — Category Management',
      subtitle:
        'Manage bilingual store categories, images, visibility, and sort order.',
      loginSubtitle: 'Sign in with a staff account to manage categories.',
      deniedTitle: 'Your current role cannot manage categories.',
      deniedBody:
        'Only Super Admins, Admins, and Inventory Managers can access this page.',
      noDeleteNotice:
        'You can add and edit categories. Only Admins and Super Admins can delete categories.',
      stats: {
        total: 'Total categories',
        active: 'Active',
        inactive: 'Inactive',
        linkedProducts: 'Linked products',
      },
      form: {
        addTitle: 'Add new category',
        editTitle: (id) => `Edit category #${id}`,
        nameBnLabel: 'Bengali name *',
        nameBnPlaceholder: 'e.g., ইলেকট্রনিক্স',
        nameEnLabel: 'English name *',
        nameEnPlaceholder: 'e.g., Electronics',
        slugLabel: 'URL Slug (optional)',
        slugPlaceholder: 'e.g., electronics',
        slugHint: 'Leave blank to generate automatically from English name.',
        sortOrderLabel: 'Sort order',
        imageLabel: 'Category image (optional)',
        imagePlaceholder: 'https://...',
        uploadButton: 'Upload image',
        uploading: 'Uploading...',
        removeImage: 'Remove image',
        descriptionLabel: 'Description (optional)',
        descriptionPlaceholder: 'Short category description...',
        activeLabel: 'Active on storefront',
        submitAdd: 'Add category',
        submitEdit: 'Save changes',
        saving: 'Saving...',
        cancelEdit: 'Cancel',
      },
      actions: {
        edit: 'Edit',
        delete: 'Delete',
        activate: 'Activate',
        deactivate: 'Deactivate',
      },
      labels: {
        slugPrefix: 'Slug:',
        sortPrefix: 'Order:',
        productsCount: (count) => `${count} products`,
        noImage: 'No image',
      },
      notices: {
        created: (name) => `Category "${name}" created.`,
        updated: (name, syncedProducts) =>
          syncedProducts > 0
            ? `"${name}" updated (${syncedProducts} linked product slug(s) synced).`
            : `Category "${name}" updated.`,
        deleted: (name) => `Category "${name}" deleted.`,
        imageUploaded: 'Category image uploaded.',
      },
      errors: {
        load: 'Could not load categories.',
        refresh: 'Could not refresh categories.',
        noPermission: 'Your account cannot manage categories.',
        invalidNameBn: 'Enter a valid Bengali name (max 80 chars).',
        invalidNameEn: 'Enter a valid English name (max 80 chars).',
        invalidSortOrder: 'Sort order must be a whole number from 0 to 9999.',
        invalidImageUrl: 'Image URL must start with http:// or https://.',
        uploadError: 'Could not upload image.',
        save: 'Could not save category.',
        delete: 'Could not delete category.',
      },
      confirmDelete: (name) => `Delete category "${name}"?`,
      loading: 'Loading categories...',
      empty: 'No categories found.',
    },
    brands: {
      title: 'Admin — Brand Management',
      subtitle: 'Manage product brands, logos, and storefront visibility.',
      loginSubtitle: 'Sign in with a staff account to manage brands.',
      deniedTitle: 'Your current role cannot manage brands.',
      deniedBody:
        'Only Super Admins, Admins, and Inventory Managers can access this page.',
      noDeleteNotice:
        'You can add and edit brands. Only Admins and Super Admins can delete brands.',
      stats: {
        total: 'Total brands',
        active: 'Active',
        inactive: 'Inactive',
        linkedProducts: 'Linked products',
      },
      form: {
        addTitle: 'Add new brand',
        editTitle: (id) => `Edit brand #${id}`,
        nameLabel: 'Brand name *',
        namePlaceholder: 'e.g., Walton / Aarong',
        slugLabel: 'URL Slug (optional)',
        slugPlaceholder: 'e.g., walton',
        slugHint: 'Leave blank to generate automatically from the name.',
        logoLabel: 'Brand logo (optional)',
        logoPlaceholder: 'https://...',
        uploadButton: 'Upload logo',
        uploading: 'Uploading...',
        removeLogo: 'Remove logo',
        activeLabel: 'Active on storefront',
        submitAdd: 'Add brand',
        submitEdit: 'Save changes',
        saving: 'Saving...',
        cancelEdit: 'Cancel',
      },
      actions: {
        edit: 'Edit',
        delete: 'Delete',
        activate: 'Activate',
        deactivate: 'Deactivate',
      },
      labels: {
        slugPrefix: 'Slug:',
        productsCount: (count) => `${count} products`,
        noLogo: 'No logo',
      },
      notices: {
        created: (name) => `Brand "${name}" created.`,
        updated: (name) => `Brand "${name}" updated.`,
        deleted: (name) => `Brand "${name}" deleted.`,
        logoUploaded: 'Brand logo uploaded.',
      },
      errors: {
        load: 'Could not load brands.',
        refresh: 'Could not refresh brands.',
        noPermission: 'Your account cannot manage brands.',
        invalidName: 'Enter a valid brand name (max 80 chars).',
        invalidLogoUrl: 'Logo URL must start with http:// or https://.',
        uploadError: 'Could not upload logo.',
        save: 'Could not save brand.',
        delete: 'Could not delete brand.',
      },
      confirmDelete: (name) => `Delete brand "${name}"?`,
      loading: 'Loading brands...',
      empty: 'No brands found.',
    },
    users: {
      title: 'Admin — Team Management',
      subtitle:
        'Add staff accounts, assign roles, reset passwords, or deactivate accounts.',
      loginSubtitle: 'Sign in with a Super Admin account to manage the team.',
      deniedSubtitle: 'Amar Bazar staff and role management section.',
      deniedTitle: 'Only Super Admins can manage team accounts and roles.',
      deniedBody: 'Your current role does not have permission to view this page.',
      stats: {
        totalStaff: 'Total staff',
        active: 'Active',
        inactive: 'Inactive',
        activeSuperAdmins: 'Active Super Admins',
      },
      createForm: {
        heading: 'Add new staff member',
        nameLabel: 'Name *',
        namePlaceholder: 'e.g., Rafi Ahmed',
        emailLabel: 'Email *',
        emailPlaceholder: 'rafi@amarbazar.local',
        roleLabel: 'Role *',
        passwordLabel: 'Temporary password *',
        passwordPlaceholder: 'At least 8 characters',
        submit: 'Create staff account',
        submitting: 'Creating...',
      },
      actions: {
        edit: 'Edit',
        password: 'Password',
        deactivate: 'Deactivate',
        activate: 'Activate',
        updating: 'Updating...',
        save: 'Save',
        saving: 'Saving...',
        reset: 'Reset',
        resetting: 'Resetting...',
        cancel: 'Cancel',
      },
      labels: {
        lastLogin: 'Last login:',
        neverLoggedIn: 'Never logged in',
        createdAt: 'Created:',
        nameLabel: 'Name',
        roleLabel: 'Role',
        newPasswordLabel: 'New password (at least 8 characters)',
        newPasswordPlaceholder: 'Enter a strong password',
      },
      hints: {
        selfRoleLocked:
          'For safety, you cannot change your own SUPER_ADMIN role.',
        roleChangeRevokes:
          'Changing a role requires this staff member to sign in again.',
        passwordResetRevokes:
          'Resetting the password immediately revokes all existing login sessions.',
        selfDeactivateTooltip: 'You cannot deactivate your own account',
        lastSuperAdminTooltip:
          'At least one active Super Admin must remain enabled',
      },
      loading: 'Loading staff accounts...',
      empty: 'No staff accounts found.',
      errors: {
        load: 'Could not load staff accounts.',
        refresh: 'Could not refresh staff accounts.',
        noPermission:
          'Your account does not have permission to manage the team.',
        invalidName: 'Enter a valid name (2 to 100 characters).',
        invalidEmail: 'Enter a valid email address.',
        invalidPassword: 'Password must be 8 to 128 characters long.',
        create: 'Could not create the staff account.',
        update: 'Could not update the staff account.',
        resetPassword: 'Could not reset the password.',
        toggleStatus: 'Could not update account status.',
        genericCreate: 'Something went wrong while creating the staff account.',
        genericUpdate: 'Something went wrong while updating the account.',
        genericReset: 'Something went wrong while resetting the password.',
        genericToggle: 'Something went wrong while updating account status.',
      },
      notices: {
        created: (name, roleLabel) =>
          `"${name}" (${roleLabel}) has been added to the team.`,
        updated: (name, roleChanged) =>
          roleChanged
            ? `"${name}" updated (previous login sessions revoked due to role change).`
            : `"${name}" has been updated.`,
        passwordReset: (name) =>
          `Password reset for "${name}" and previous login sessions revoked.`,
        activated: (name) => `"${name}" has been reactivated.`,
        deactivated: (name) =>
          `"${name}" has been deactivated (active sessions revoked).`,
        selfPasswordReset:
          'Your password was changed. Please sign in with the new password.',
      },
      confirms: {
        selfPasswordReset:
          'You are resetting your own password. Your current session will end and you will need to sign in again. Continue?',
        activate: (name) => `Reactivate "${name}"?`,
        deactivate: (name) =>
          `Deactivate "${name}"? Their current login session will end immediately.`,
      },
    },
    logs: {
      title: 'Admin — Audit Logs',
      subtitle:
        'Track who changed orders, products, categories, brands, or staff accounts, along with role and timestamp.',
      loginSubtitle:
        'Sign in with an Admin or Super Admin account to view audit logs.',
      deniedSubtitle: 'Amar Bazar activity and change history.',
      deniedTitle: 'Only Super Admins and Admins can view audit logs.',
      deniedBody: 'Your current role does not have permission to view this page.',
      stats: {
        totalRecords: 'Total records',
        onThisPage: 'On this page',
        page: 'Page',
      },
      filters: {
        searchLabel: 'Search',
        searchPlaceholder: 'Email, ORD-0001...',
        actionLabel: 'Action',
        allActions: 'All actions',
        targetLabel: 'Section',
        allTargets: 'All sections',
        roleLabel: 'Role',
        allRoles: 'All roles',
        limitLabel: 'Per page',
        perPageOption: (count) => `${count}`,
        apply: 'Apply filters',
        reset: 'Reset',
      },
      targets: {
        Order: 'Order',
        Product: 'Product',
        Category: 'Category',
        Brand: 'Brand',
        Media: 'Media / Image',
        User: 'Staff (User)',
      },
      actions: {
        STAFF_LOGIN: 'Staff Login',
        ORDER_STATUS_UPDATED: 'Order Status Updated',
        PRODUCT_CREATED: 'Product Created',
        PRODUCT_UPDATED: 'Product Updated',
        PRODUCT_DELETED: 'Product Deleted',
        PRODUCT_IMAGE_ADDED: 'Product Image Added',
        PRODUCT_PRIMARY_IMAGE_UPDATED: 'Primary Image Updated',
        PRODUCT_IMAGE_DELETED: 'Product Image Deleted',
        PRODUCT_IMAGES_REORDERED: 'Product Images Reordered',
        PRODUCT_VARIANT_CREATED: 'Variant Created',
        PRODUCT_VARIANT_UPDATED: 'Variant Updated',
        PRODUCT_VARIANT_DELETED: 'Variant Deleted',
        CATEGORY_CREATED: 'Category Created',
        CATEGORY_UPDATED: 'Category Updated',
        CATEGORY_DELETED: 'Category Deleted',
        BRAND_CREATED: 'Brand Created',
        BRAND_UPDATED: 'Brand Updated',
        BRAND_DELETED: 'Brand Deleted',
        IMAGE_UPLOADED: 'Image Uploaded',
        IMAGE_BATCH_UPLOADED: 'Batch Images Uploaded',
        IMAGE_DELETED: 'Image Deleted',
        USER_CREATED: 'Staff Created',
        USER_UPDATED: 'Staff Updated',
        USER_PASSWORD_RESET: 'Password Reset',
      },
      fields: {
        name: 'Name',
        nameBn: 'Bengali name',
        nameEn: 'English name',
        productName: 'Product',
        previousName: 'Previous name',
        newName: 'New name',
        slug: 'Slug',
        previousSlug: 'Previous slug',
        newSlug: 'New slug',
        sortOrder: 'Sort order',
        syncedProducts: 'Synced products',
        email: 'Email',
        role: 'Role',
        isActive: 'Status',
        category: 'Category',
        categoryId: 'Category ID',
        brandId: 'Brand ID',
        price: 'Price',
        stock: 'Stock',
        hasVariants: 'Has variants',
        variantCount: 'Variant count',
        variantId: 'Variant ID',
        sku: 'SKU',
        size: 'Size',
        color: 'Color',
        syncedTotalStock: 'Synced total stock',
        imageCount: 'Image count',
        addedCount: 'Added image count',
        imageId: 'Image ID',
        imageIds: 'Image IDs',
        provider: 'Provider',
        folder: 'Folder',
        url: 'URL',
        publicId: 'Public ID',
        publicIds: 'Public IDs',
        format: 'Format',
        bytes: 'Size (bytes)',
        originalName: 'Original file name',
        count: 'Count',
        wasPrimary: 'Was primary image',
        promotedImageId: 'New primary image ID',
        syncedProductImage: 'Primary image synced',
        cloudinaryResult: 'Cloudinary result',
        changedFields: 'Changed fields',
        description: 'Description',
        image: 'Image',
        orderId: 'Order ID',
        orderNumber: 'Order No.',
        fromStatus: 'Previous status',
        toStatus: 'New status',
        restocked: 'Stock restored',
        restockedUnits: 'Restocked units',
        syncedProductIds: 'Synced product IDs',
        sessionsRevoked: 'Previous sessions revoked',
      },
      loading: 'Loading audit logs...',
      empty: 'No audit logs found for these filters.',
      noFieldChanges: 'No field values were changed.',
      fallbackUser: 'Account',
      logIdLabel: (id) => `· Log #${id}`,
      yes: 'Yes',
      no: 'No',
      pagination: {
        prev: '← Previous',
        next: 'Next →',
        pageLabel: 'Page',
        totalSuffix: (total) => `(${total} total logs)`,
      },
      errors: {
        load: 'Could not load audit logs.',
        noPermission:
          'Your account does not have permission to view audit logs.',
      },
    },
  },
};
