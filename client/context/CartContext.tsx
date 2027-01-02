'use client';

import {
  createContext,
  useContext,
  useSyncExternalStore,
  ReactNode,
} from 'react';
import { CartItem } from '@/types/cart';
import { Product, ProductVariant } from '@/types/product';

const CART_STORAGE_KEY = 'minishop_cart';
const EMPTY_CART: CartItem[] = [];

let cachedRaw: string | null | undefined = undefined;
let cachedItems: CartItem[] = EMPTY_CART;
let storageDisabled = false;
const listeners = new Set<() => void>();

export function getCartItemKey(
  item: Pick<CartItem, 'id' | 'variantId' | 'key'>
): string {
  if (typeof item.variantId === 'number') {
    return `${item.id}:${item.variantId}`;
  }
  if (typeof item.key === 'string' && item.key.length > 0) {
    return item.key;
  }
  return `${item.id}:base`;
}

function getVariantLabel(variant: ProductVariant): string {
  const parts = [variant.color.trim(), variant.size.trim()].filter(Boolean);
  return parts.length > 0 ? parts.join(' · ') : variant.sku;
}

function matchesTarget(item: CartItem, target: number | string): boolean {
  if (typeof target === 'string') {
    return getCartItemKey(item) === target;
  }
  return item.id === target;
}

function subscribe(callback: () => void) {
  listeners.add(callback);

  const handleStorage = (event: StorageEvent) => {
    if (event.key === CART_STORAGE_KEY || event.key === null) {
      cachedRaw = undefined;
      callback();
    }
  };

  window.addEventListener('storage', handleStorage);
  return () => {
    listeners.delete(callback);
    window.removeEventListener('storage', handleStorage);
  };
}

function getSnapshot(): CartItem[] {
  if (typeof window === 'undefined' || storageDisabled) {
    return cachedItems;
  }

  try {
    const raw = window.localStorage.getItem(CART_STORAGE_KEY);
    if (raw === cachedRaw) {
      return cachedItems;
    }

    cachedRaw = raw;
    if (!raw) {
      cachedItems = EMPTY_CART;
      return cachedItems;
    }

    const parsed: unknown = JSON.parse(raw);
    cachedItems = Array.isArray(parsed) ? (parsed as CartItem[]) : EMPTY_CART;
    return cachedItems;
  } catch {
    storageDisabled = true;
    return cachedItems;
  }
}

function getServerSnapshot(): CartItem[] {
  return EMPTY_CART;
}

function writeCart(nextItems: CartItem[]) {
  cachedItems = nextItems;

  if (typeof window !== 'undefined' && !storageDisabled) {
    try {
      const serialized = JSON.stringify(nextItems);
      window.localStorage.setItem(CART_STORAGE_KEY, serialized);
      cachedRaw = serialized;
    } catch {
      storageDisabled = true;
    }
  }

  listeners.forEach((listener) => listener());
}

export interface AddToCartResult {
  added: number;
  reachedStockLimit: boolean;
  requiresVariant?: boolean;
}

interface CartContextValue {
  items: CartItem[];
  totalItems: number;
  subtotal: number;
  addToCart: (
    product: Product,
    quantity?: number,
    variant?: ProductVariant | null
  ) => AddToCartResult;
  updateQuantity: (target: number | string, quantity: number) => void;
  removeFromCart: (target: number | string) => void;
  clearCart: () => void;
}

const CartContext = createContext<CartContextValue | null>(null);

export function CartProvider({ children }: { children: ReactNode }) {
  const items = useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);

  const totalItems = items.reduce((sum, item) => sum + item.quantity, 0);
  const subtotal = items.reduce(
    (sum, item) => sum + item.price * item.quantity,
    0
  );

  const addToCart = (
    product: Product,
    quantity = 1,
    variant: ProductVariant | null = null
  ): AddToCartResult => {
    if (product.hasVariants && !variant) {
      return {
        added: 0,
        reachedStockLimit: false,
        requiresVariant: true,
      };
    }

    const availableStock = variant
      ? variant.isActive
        ? variant.stock
        : 0
      : product.stock;

    if (availableStock <= 0 || quantity <= 0) {
      return { added: 0, reachedStockLimit: true };
    }

    const normalizedSlug =
      typeof product.slug === 'string' && product.slug.trim()
        ? product.slug.trim()
        : null;
    const unitPrice = variant
      ? (variant.priceOverride ?? product.price)
      : product.price;
    const itemImage = variant?.imageUrl || product.image;
    const variantId = variant ? variant.id : null;
    const variantLabel = variant ? getVariantLabel(variant) : undefined;
    const sku = variant ? variant.sku : null;
    const itemKey = variant
      ? `${product.id}:${variant.id}`
      : `${product.id}:base`;

    const currentItems = getSnapshot();
    const existing = currentItems.find(
      (item) => getCartItemKey(item) === itemKey
    );

    if (existing) {
      const nextQuantity = Math.min(
        existing.quantity + quantity,
        availableStock
      );
      const added = nextQuantity - existing.quantity;

      const updated = currentItems.map((item) =>
        getCartItemKey(item) === itemKey
          ? {
              ...item,
              slug:
                product.slug === undefined
                  ? (item.slug ?? null)
                  : normalizedSlug,
              name: product.name,
              category: product.category,
              price: unitPrice,
              stock: availableStock,
              image: itemImage,
              quantity: nextQuantity,
              variantId,
              variantLabel,
              sku,
              key: itemKey,
            }
          : item
      );

      writeCart(updated);
      return {
        added,
        reachedStockLimit: existing.quantity + quantity > availableStock,
      };
    }

    const safeQuantity = Math.min(quantity, availableStock);
    const newItem: CartItem = {
      id: product.id,
      slug: normalizedSlug,
      name: product.name,
      category: product.category,
      price: unitPrice,
      stock: availableStock,
      image: itemImage,
      quantity: safeQuantity,
      variantId,
      variantLabel,
      sku,
      key: itemKey,
    };

    writeCart([...currentItems, newItem]);
    return {
      added: safeQuantity,
      reachedStockLimit: quantity > availableStock,
    };
  };

  const updateQuantity = (target: number | string, quantity: number) => {
    const currentItems = getSnapshot();

    if (quantity <= 0) {
      writeCart(currentItems.filter((item) => !matchesTarget(item, target)));
      return;
    }

    const updated = currentItems.map((item) => {
      if (!matchesTarget(item, target)) return item;
      const safeQuantity = Math.min(quantity, Math.max(item.stock, 1));
      return { ...item, quantity: safeQuantity };
    });

    writeCart(updated);
  };

  const removeFromCart = (target: number | string) => {
    const currentItems = getSnapshot();
    writeCart(currentItems.filter((item) => !matchesTarget(item, target)));
  };

  const clearCart = () => {
    writeCart(EMPTY_CART);
  };

  return (
    <CartContext.Provider
      value={{
        items,
        totalItems,
        subtotal,
        addToCart,
        updateQuantity,
        removeFromCart,
        clearCart,
      }}
    >
      {children}
    </CartContext.Provider>
  );
}

export function useCart(): CartContextValue {
  const context = useContext(CartContext);
  if (!context) {
    throw new Error('useCart অবশ্যই CartProvider-এর ভেতরে ব্যবহার করতে হবে।');
  }
  return context;
}
