import type { Locale } from '@/lib/translations';

export interface StoreTranslations {
  categories: Record<string, string>;
  home: {
    title: string;
    subtitle: string;
  };
  catalog: {
    searchPlaceholder: string;
    brandFilterLabel: string;
    allBrands: string;
    resultsBefore: string;
    resultsAfter: (count: number) => string;
    loadError: string;
    connectionError: string;
    retry: string;
    empty: string;
    resetFilter: string;
  };
  productCard: {
    noImage: string;
    noDescription: string;
    variantCount: (count: number) => string;
    inStock: (count: number) => string;
    outOfStock: string;
  };
  productDetail: {
    backToAll: string;
    serverErrorTitle: string;
    serverErrorBody: string;
    backToHome: string;
    inStock: (count: number) => string;
    outOfStock: string;
    selectVariantBadge: string;
    selectVariantHeading: string;
    noActiveVariants: string;
    descriptionHeading: string;
    noDescription: string;
    productCode: (id: number) => string;
    skuPrefix: string;
  };
  addToCart: {
    outOfStock: string;
    selectVariantButton: string;
    selectVariantFeedback: string;
    decreaseQty: string;
    increaseQty: string;
    addButton: string;
    alreadyInCartBefore: string;
    alreadyInCartCount: (count: number) => string;
    alreadyInCartAfter: string;
    maxInCart: (stock: number) => string;
    limitedAdded: (added: number) => string;
    addedSuccess: (added: number) => string;
    viewCart: string;
  };
  cart: {
    emptyTitle: string;
    emptyBody: string;
    browseProducts: string;
    title: string;
    totalItemsText: (count: number) => string;
    clearCart: string;
    variantPrefix: string;
    skuPrefix: string;
    decreaseQty: string;
    increaseQty: string;
    remove: string;
    summaryTitle: string;
    subtotalLabel: (count: number) => string;
    deliveryFeeLabel: string;
    totalLabel: string;
    proceedToCheckout: string;
    continueShopping: string;
  };
  checkout: {
    emptyTitle: string;
    emptyBody: string;
    browseProducts: string;
    backToCart: string;
    title: string;
    subtitle: string;
    deliveryInfoTitle: string;
    nameLabel: string;
    namePlaceholder: string;
    phoneLabel: string;
    phonePlaceholder: string;
    addressLabel: string;
    addressPlaceholder: string;
    noteLabel: string;
    notePlaceholder: string;
    codHeading: string;
    codDescription: string;
    submitting: string;
    confirmButton: (formattedTotal: string) => string;
    summaryTitle: (count: number) => string;
    variantPrefix: string;
    skuPrefix: string;
    subtotal: string;
    deliveryFee: string;
    total: string;
    errors: {
      emptyCart: string;
      submitFailed: string;
      invalidResponse: string;
      connectionError: string;
    };
    receipt: {
      badge: string;
      thankYou: (name: string) => string;
      acceptedText: string;
      phoneLabel: string;
      paymentMethodLabel: string;
      paymentMethodValue: string;
      addressLabel: string;
      noteLabel: string;
      itemsHeading: string;
      subtotal: string;
      deliveryFee: string;
      grandTotal: string;
      shopMore: string;
    };
  };
}

export const storeTranslations: Record<Locale, StoreTranslations> = {
  bn: {
    categories: {
      all: 'সব',
      electronics: 'ইলেকট্রনিক্স',
      fashion: 'ফ্যাশন',
      home: 'হোম',
      grocery: 'গ্রোসারি',
      books: 'বই',
    },
    home: {
      title: 'আমাদের প্রোডাক্টসমূহ',
      subtitle: 'ক্যাটাগরি বেছে নিন অথবা সার্চ করে পছন্দের প্রোডাক্টটি খুঁজুন।',
    },
    catalog: {
      searchPlaceholder: 'প্রোডাক্ট খুঁজুন...',
      brandFilterLabel: 'ব্র্যান্ড ফিল্টার',
      allBrands: 'সব ব্র্যান্ড',
      resultsBefore: 'মোট',
      resultsAfter: () => 'টি প্রোডাক্ট পাওয়া গেছে',
      loadError: 'প্রোডাক্ট লোড করতে সমস্যা হয়েছে।',
      connectionError:
        'সার্ভারের সাথে সংযোগ করা যাচ্ছে না। server ফোল্ডারে পোর্ট 5000 চালু আছে কি না দেখুন।',
      retry: 'আবার চেষ্টা করুন',
      empty: 'এই সার্চ, ক্যাটাগরি বা ব্র্যান্ডে কোনো প্রোডাক্ট পাওয়া যায়নি।',
      resetFilter: 'ফিল্টার রিসেট করুন',
    },
    productCard: {
      noImage: 'ছবি নেই',
      noDescription: 'কোনো বিবরণ যুক্ত করা হয়নি।',
      variantCount: (count) => `${count}টি ভ্যারিয়েন্ট`,
      inStock: (count) => `স্টকে আছে (${count})`,
      outOfStock: 'স্টক শেষ',
    },
    productDetail: {
      backToAll: '← সব প্রোডাক্টে ফিরে যান',
      serverErrorTitle: 'সার্ভারের সাথে সংযোগ করা যাচ্ছে না',
      serverErrorBody:
        'ব্যাকএন্ড server ফোল্ডারে পোর্ট 5000 চালু আছে কি না চেক করে আবার চেষ্টা করুন।',
      backToHome: 'হোমপেজে ফিরে যান',
      inStock: (count) => `স্টকে আছে (${count}টি)`,
      outOfStock: 'স্টক শেষ',
      selectVariantBadge: 'ভ্যারিয়েন্ট নির্বাচন করুন',
      selectVariantHeading: 'ভ্যারিয়েন্ট নির্বাচন করুন',
      noActiveVariants: 'এই পণ্যের কোনো সক্রিয় ভ্যারিয়েন্ট এখন পাওয়া যাচ্ছে না।',
      descriptionHeading: 'প্রোডাক্টের বিবরণ',
      noDescription: 'এই প্রোডাক্টের জন্য এখনো কোনো বিবরণ যোগ করা হয়নি।',
      productCode: (id) => `প্রোডাক্ট কোড: #${id}`,
      skuPrefix: 'SKU:',
    },
    addToCart: {
      outOfStock: 'স্টক শেষ',
      selectVariantButton: 'প্রথমে ভ্যারিয়েন্ট নির্বাচন করুন',
      selectVariantFeedback: 'দয়া করে একটি ভ্যারিয়েন্ট নির্বাচন করুন।',
      decreaseQty: 'পরিমাণ কমান',
      increaseQty: 'পরিমাণ বাড়ান',
      addButton: 'কার্টে যোগ করুন',
      alreadyInCartBefore: 'এই প্রোডাক্টটি ইতিমধ্যেই কার্টে',
      alreadyInCartCount: (count) => `${count}টি`,
      alreadyInCartAfter: 'আছে।',
      maxInCart: (stock) => `স্টকের সর্বোচ্চ ${stock}টি ইতিমধ্যেই কার্টে আছে।`,
      limitedAdded: (added) => `স্টক সীমা অনুযায়ী আরও ${added}টি যোগ করা হয়েছে।`,
      addedSuccess: (added) => `${added}টি প্রোডাক্ট কার্টে যোগ হয়েছে।`,
      viewCart: 'কার্ট দেখুন →',
    },
    cart: {
      emptyTitle: 'আপনার কার্ট এখন খালি',
      emptyBody:
        'পছন্দের প্রোডাক্ট বেছে নিয়ে কার্টে যোগ করুন, তারপর এখান থেকে অর্ডার করুন।',
      browseProducts: 'প্রোডাক্ট দেখুন',
      title: 'শপিং কার্ট',
      totalItemsText: (count) => `মোট ${count}টি প্রোডাক্ট নির্বাচিত হয়েছে।`,
      clearCart: 'কার্ট খালি করুন',
      variantPrefix: 'ভ্যারিয়েন্ট:',
      skuPrefix: 'SKU:',
      decreaseQty: 'পরিমাণ কমান',
      increaseQty: 'পরিমাণ বাড়ান',
      remove: 'বাদ দিন',
      summaryTitle: 'অর্ডার সারাংশ',
      subtotalLabel: (count) => `সাবটোটাল (${count}টি)`,
      deliveryFeeLabel: 'ডেলিভারি চার্জ (স্ট্যান্ডার্ড)',
      totalLabel: 'মোট',
      proceedToCheckout: 'চেকআউটে যান →',
      continueShopping: 'আরও প্রোডাক্ট দেখুন',
    },
    checkout: {
      emptyTitle: 'চেকআউটের জন্য কোনো প্রোডাক্ট নেই',
      emptyBody: 'অর্ডার করতে প্রথমে পছন্দের প্রোডাক্ট কার্টে যোগ করুন।',
      browseProducts: 'প্রোডাক্ট দেখুন',
      backToCart: '← কার্টে ফিরে যান',
      title: 'চেকআউট (ক্যাশ অন ডেলিভারি)',
      subtitle: 'ডেলিভারির তথ্য দিয়ে অর্ডারটি নিশ্চিত করুন।',
      deliveryInfoTitle: 'ডেলিভারি তথ্য',
      nameLabel: 'আপনার নাম',
      namePlaceholder: 'যেমন: রাফি আহমেদ',
      phoneLabel: 'মোবাইল নম্বর',
      phonePlaceholder: 'যেমন: 01712345678',
      addressLabel: 'সম্পূর্ণ ঠিকানা',
      addressPlaceholder: 'বাসা/রোড নম্বর, এলাকা, থানা ও জেলা',
      noteLabel: 'ডেলিভারি নোট (ঐচ্ছিক)',
      notePlaceholder: 'যেমন: বিকেলে ডেলিভারি দিলে সুবিধা হয়',
      codHeading: 'পেমেন্ট পদ্ধতি: ক্যাশ অন ডেলিভারি',
      codDescription:
        'প্রোডাক্ট হাতে পাওয়ার পর ডেলিভারিম্যানকে নগদ মূল্য পরিশোধ করবেন।',
      submitting: 'অর্ডার কনফার্ম হচ্ছে...',
      confirmButton: (formattedTotal) =>
        `অর্ডার কনফার্ম করুন (${formattedTotal})`,
      summaryTitle: (count) => `অর্ডার সারাংশ (${count}টি)`,
      variantPrefix: 'ভ্যারিয়েন্ট:',
      skuPrefix: 'SKU:',
      subtotal: 'সাবটোটাল',
      deliveryFee: 'ডেলিভারি চার্জ',
      total: 'মোট',
      errors: {
        emptyCart: 'আপনার কার্ট খালি। আগে প্রোডাক্ট যোগ করুন।',
        submitFailed: 'অর্ডার সম্পন্ন করতে সমস্যা হয়েছে। আবার চেষ্টা করুন।',
        invalidResponse: 'সার্ভার থেকে সঠিক অর্ডার তথ্য পাওয়া যায়নি।',
        connectionError:
          'সার্ভারের সাথে সংযোগ করা যাচ্ছে না। server ফোল্ডারে পোর্ট 5000 চালু আছে কি না দেখুন।',
      },
      receipt: {
        badge: 'অর্ডার সফল হয়েছে',
        thankYou: (name) => `ধন্যবাদ, ${name}!`,
        acceptedText: 'আপনার ক্যাশ-অন-ডেলিভারি অর্ডারটি গ্রহণ করা হয়েছে। অর্ডার নম্বর:',
        phoneLabel: 'মোবাইল নম্বর',
        paymentMethodLabel: 'পেমেন্ট পদ্ধতি',
        paymentMethodValue: 'ক্যাশ অন ডেলিভারি',
        addressLabel: 'ডেলিভারি ঠিকানা',
        noteLabel: 'অতিরিক্ত নোট',
        itemsHeading: 'অর্ডারকৃত প্রোডাক্ট',
        subtotal: 'সাবটোটাল',
        deliveryFee: 'ডেলিভারি চার্জ',
        grandTotal: 'সর্বমোট প্রদেয়',
        shopMore: 'আরও কেনাকাটা করুন',
      },
    },
  },
  en: {
    categories: {
      all: 'All',
      electronics: 'Electronics',
      fashion: 'Fashion',
      home: 'Home',
      grocery: 'Grocery',
      books: 'Books',
    },
    home: {
      title: 'Our Products',
      subtitle: 'Pick a category or search to find what you need.',
    },
    catalog: {
      searchPlaceholder: 'Search products...',
      brandFilterLabel: 'Filter by brand',
      allBrands: 'All Brands',
      resultsBefore: 'Showing',
      resultsAfter: (count) => (count === 1 ? 'product' : 'products'),
      loadError: 'Could not load products.',
      connectionError:
        'Cannot connect to the server. Make sure the backend server is running on port 5000.',
      retry: 'Try again',
      empty: 'No products found for this search, category, or brand.',
      resetFilter: 'Reset filters',
    },
    productCard: {
      noImage: 'No image',
      noDescription: 'No description added yet.',
      variantCount: (count) =>
        `${count} ${count === 1 ? 'variant' : 'variants'}`,
      inStock: (count) => `In stock (${count})`,
      outOfStock: 'Out of stock',
    },
    productDetail: {
      backToAll: '← Back to all products',
      serverErrorTitle: 'Cannot connect to the server',
      serverErrorBody:
        'Check that the backend server is running on port 5000 and try again.',
      backToHome: 'Back to home',
      inStock: (count) => `In stock (${count})`,
      outOfStock: 'Out of stock',
      selectVariantBadge: 'Select a variant',
      selectVariantHeading: 'Select Variant',
      noActiveVariants:
        'No active variants are currently available for this product.',
      descriptionHeading: 'Product Description',
      noDescription: 'No description has been added for this product yet.',
      productCode: (id) => `Product ID: #${id}`,
      skuPrefix: 'SKU:',
    },
    addToCart: {
      outOfStock: 'Out of stock',
      selectVariantButton: 'Select a variant first',
      selectVariantFeedback: 'Please select a variant first.',
      decreaseQty: 'Decrease quantity',
      increaseQty: 'Increase quantity',
      addButton: 'Add to Cart',
      alreadyInCartBefore: 'You already have',
      alreadyInCartCount: (count) => String(count),
      alreadyInCartAfter: 'in your cart.',
      maxInCart: (stock) =>
        `The maximum available stock (${stock}) is already in your cart.`,
      limitedAdded: (added) =>
        `Added ${added} more based on available stock.`,
      addedSuccess: (added) =>
        added === 1
          ? '1 item added to your cart.'
          : `${added} items added to your cart.`,
      viewCart: 'View Cart →',
    },
    cart: {
      emptyTitle: 'Your cart is empty',
      emptyBody: 'Add your favorite products to the cart to place an order.',
      browseProducts: 'Browse Products',
      title: 'Shopping Cart',
      totalItemsText: (count) =>
        count === 1 ? '1 item selected.' : `${count} items selected.`,
      clearCart: 'Clear cart',
      variantPrefix: 'Variant:',
      skuPrefix: 'SKU:',
      decreaseQty: 'Decrease quantity',
      increaseQty: 'Increase quantity',
      remove: 'Remove',
      summaryTitle: 'Order Summary',
      subtotalLabel: (count) => `Subtotal (${count})`,
      deliveryFeeLabel: 'Delivery fee (standard)',
      totalLabel: 'Total',
      proceedToCheckout: 'Proceed to Checkout →',
      continueShopping: 'Continue shopping',
    },
    checkout: {
      emptyTitle: 'No products to check out',
      emptyBody: 'Add products to your cart before placing an order.',
      browseProducts: 'Browse Products',
      backToCart: '← Back to cart',
      title: 'Checkout (Cash on Delivery)',
      subtitle: 'Enter your delivery details to confirm your order.',
      deliveryInfoTitle: 'Delivery Information',
      nameLabel: 'Full Name',
      namePlaceholder: 'e.g., Rafi Ahmed',
      phoneLabel: 'Mobile Number',
      phonePlaceholder: 'e.g., 01712345678',
      addressLabel: 'Full Address',
      addressPlaceholder: 'House/road number, area, thana, and district',
      noteLabel: 'Delivery Note (optional)',
      notePlaceholder: 'e.g., Please deliver in the afternoon',
      codHeading: 'Payment Method: Cash on Delivery',
      codDescription:
        'Pay in cash to the delivery person when you receive your order.',
      submitting: 'Confirming order...',
      confirmButton: (formattedTotal) => `Confirm Order (${formattedTotal})`,
      summaryTitle: (count) => `Order Summary (${count})`,
      variantPrefix: 'Variant:',
      skuPrefix: 'SKU:',
      subtotal: 'Subtotal',
      deliveryFee: 'Delivery fee',
      total: 'Total',
      errors: {
        emptyCart: 'Your cart is empty. Please add products first.',
        submitFailed: 'Could not place your order. Please try again.',
        invalidResponse: 'Received an invalid order response from the server.',
        connectionError:
          'Cannot connect to the server. Make sure the backend server is running on port 5000.',
      },
      receipt: {
        badge: 'Order Confirmed',
        thankYou: (name) => `Thank you, ${name}!`,
        acceptedText:
          'Your cash-on-delivery order has been received. Order number:',
        phoneLabel: 'Mobile Number',
        paymentMethodLabel: 'Payment Method',
        paymentMethodValue: 'Cash on Delivery',
        addressLabel: 'Delivery Address',
        noteLabel: 'Additional Note',
        itemsHeading: 'Ordered Items',
        subtotal: 'Subtotal',
        deliveryFee: 'Delivery fee',
        grandTotal: 'Total Payable',
        shopMore: 'Continue Shopping',
      },
    },
  },
};

export function getCategoryLabel(category: string, locale: Locale): string {
  const normalized = category.trim().toLowerCase();
  const labels = storeTranslations[locale].categories;
  if (Object.prototype.hasOwnProperty.call(labels, normalized)) {
    return labels[normalized];
  }
  return category;
}
