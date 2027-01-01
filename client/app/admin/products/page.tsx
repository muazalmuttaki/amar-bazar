'use client';

import {
  ChangeEvent,
  FormEvent,
  useCallback,
  useEffect,
  useRef,
  useState,
} from 'react';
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
  getStoredAdminSession,
  verifyStaffSession,
} from '@/lib/adminAuth';
import {
  Brand,
  BrandsResponse,
  CategoriesResponse,
  Category,
  Product,
  ProductImage,
  ProductVariant,
  ProductsResponse,
  UploadImageResponse,
} from '@/types/product';

const MAX_PRODUCT_IMAGES = 10;
const MAX_UPLOAD_BATCH = 5;
const SKU_REGEX = /^[A-Z0-9._-]+$/;
const HEX_COLOR_REGEX = /^#[0-9a-fA-F]{6}$/;

interface PendingGalleryImage {
  tempId: string;
  url: string;
  publicId: string | null;
  provider: 'cloudinary' | 'local' | 'external';
  alt: string;
  isPrimary: boolean;
}

function isValidImageUrl(url: string): boolean {
  if (url.startsWith('//')) return false;
  return (
    url.startsWith('https://') ||
    url.startsWith('http://') ||
    url.startsWith('/')
  );
}

function parseNonNegativeInt(raw: string): number | null {
  const trimmed = raw.trim();
  if (!/^\d+$/.test(trimmed)) return null;
  const parsed = Number(trimmed);
  return Number.isSafeInteger(parsed) && parsed >= 0 ? parsed : null;
}

function detectProvider(url: string): 'cloudinary' | 'local' | 'external' {
  if (url.includes('res.cloudinary.com')) return 'cloudinary';
  if (url.startsWith('/uploads/')) return 'local';
  return 'external';
}

export default function AdminProductsPage() {
  const { locale } = useLanguage();
  const at = adminTranslations[locale];

  const [session, setSession] = useState<AdminSession | null>(null);
  const [checkingSession, setCheckingSession] = useState(true);
  const [sessionMessage, setSessionMessage] = useState<string | null>(null);

  const [products, setProducts] = useState<Product[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [brands, setBrands] = useState<Brand[]>([]);

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  // প্রোডাক্ট ফর্ম স্টেট
  const [editingId, setEditingId] = useState<number | null>(null);
  const [name, setName] = useState('');
  const [slug, setSlug] = useState('');
  const [selectedCategoryId, setSelectedCategoryId] = useState('');
  const [legacyCategory, setLegacyCategory] = useState('');
  const [selectedBrandId, setSelectedBrandId] = useState('');
  const [price, setPrice] = useState('');
  const [stock, setStock] = useState('0');
  const [image, setImage] = useState('');
  const [description, setDescription] = useState('');
  const [isActive, setIsActive] = useState(true);
  const [saving, setSaving] = useState(false);
  const [busyProductId, setBusyProductId] = useState<number | null>(null);

  // গ্যালারি স্টেট
  const [pendingImages, setPendingImages] = useState<PendingGalleryImage[]>([]);
  const [galleryUrlInput, setGalleryUrlInput] = useState('');
  const [galleryUploading, setGalleryUploading] = useState(false);
  const [galleryBusy, setGalleryBusy] = useState(false);
  const galleryFileRef = useRef<HTMLInputElement | null>(null);

  // ভ্যারিয়েন্ট ফর্ম স্টেট
  const [editingVariantId, setEditingVariantId] = useState<number | null>(null);
  const [variantSku, setVariantSku] = useState('');
  const [variantSize, setVariantSize] = useState('');
  const [variantColor, setVariantColor] = useState('');
  const [variantColorHex, setVariantColorHex] = useState('');
  const [variantPriceOverride, setVariantPriceOverride] = useState('');
  const [variantStock, setVariantStock] = useState('0');
  const [variantImageUrl, setVariantImageUrl] = useState('');
  const [variantIsActive, setVariantIsActive] = useState(true);
  const [pendingVariantPublicId, setPendingVariantPublicId] = useState<
    string | null
  >(null);
  const [variantUploading, setVariantUploading] = useState(false);
  const [variantSaving, setVariantSaving] = useState(false);
  const [busyVariantId, setBusyVariantId] = useState<number | null>(null);
  const variantFileRef = useRef<HTMLInputElement | null>(null);

  const editingProduct =
    editingId !== null
      ? (products.find((p) => p.id === editingId) ?? null)
      : null;

  const cleanupCloudinaryAsset = useCallback(
    async (publicId: string | null, token: string) => {
      if (!publicId) return;
      try {
        await fetch(`${API_BASE}/uploads/image`, {
          method: 'DELETE',
          headers: getAdminAuthHeaders(token, true),
          body: JSON.stringify({ publicId }),
        });
      } catch {
        // অস্থায়ী ছবির ক্লিনআপ ব্যর্থ হলেও মূল কাজ থামবে না
      }
    },
    []
  );

  const resetVariantForm = useCallback(
    (cleanupPending = false) => {
      if (cleanupPending && pendingVariantPublicId && session) {
        void cleanupCloudinaryAsset(pendingVariantPublicId, session.token);
      }
      setEditingVariantId(null);
      setVariantSku('');
      setVariantSize('');
      setVariantColor('');
      setVariantColorHex('');
      setVariantPriceOverride('');
      setVariantStock('0');
      setVariantImageUrl('');
      setVariantIsActive(true);
      setPendingVariantPublicId(null);
      if (variantFileRef.current) {
        variantFileRef.current.value = '';
      }
    },
    [cleanupCloudinaryAsset, pendingVariantPublicId, session]
  );

  const resetProductForm = useCallback(
    (cleanupPending = false) => {
      if (cleanupPending && session) {
        pendingImages.forEach((img) => {
          if (img.publicId) {
            void cleanupCloudinaryAsset(img.publicId, session.token);
          }
        });
      }
      resetVariantForm(cleanupPending);
      setEditingId(null);
      setName('');
      setSlug('');
      setSelectedCategoryId('');
      setLegacyCategory('');
      setSelectedBrandId('');
      setPrice('');
      setStock('0');
      setImage('');
      setDescription('');
      setIsActive(true);
      setPendingImages([]);
      setGalleryUrlInput('');
      if (galleryFileRef.current) {
        galleryFileRef.current.value = '';
      }
    },
    [cleanupCloudinaryAsset, pendingImages, resetVariantForm, session]
  );

  const handleSessionExpired = useCallback(
    (message?: string) => {
      clearAdminSession();
      setSession(null);
      setProducts([]);
      setCategories([]);
      setBrands([]);
      setEditingId(null);
      setPendingImages([]);
      setPendingVariantPublicId(null);
      setError(null);
      setNotice(null);
      setSessionMessage(message ?? at.common.sessionExpired);
    },
    [at.common.sessionExpired]
  );

  const handleLogout = useCallback(() => {
    clearAdminSession();
    setSession(null);
    setProducts([]);
    setCategories([]);
    setBrands([]);
    setEditingId(null);
    setPendingImages([]);
    setPendingVariantPublicId(null);
    setError(null);
    setNotice(null);
    setSessionMessage(at.common.loggedOut);
  }, [at.common.loggedOut]);

  const loadData = useCallback(
    async (activeSession: AdminSession, isRefresh = false) => {
      setLoading(true);
      setError(null);
      if (isRefresh) setNotice(null);

      const canEdit = canEditProducts(activeSession.role);

      try {
        const productsUrl = canEdit
          ? `${API_BASE}/products/admin`
          : `${API_BASE}/products`;

        const productsRes = await fetch(productsUrl, {
          cache: 'no-store',
          headers: canEdit ? getAdminAuthHeaders(activeSession.token) : undefined,
        });

        const productsPayload = (await productsRes.json().catch(() => null)) as
          | (ProductsResponse & { message?: string })
          | null;

        if (productsRes.status === 401 && canEdit) {
          throw new UnauthorizedError(
            productsPayload?.message ?? at.common.sessionExpired
          );
        }

        if (!productsRes.ok || !Array.isArray(productsPayload?.data)) {
          throw new Error(
            productsPayload?.message ??
              (isRefresh ? at.products.errors.refresh : at.products.errors.load)
          );
        }

        setProducts(productsPayload.data);

        if (canEdit) {
          const [catRes, brandRes] = await Promise.all([
            fetch(`${API_BASE}/categories/admin`, {
              cache: 'no-store',
              headers: getAdminAuthHeaders(activeSession.token),
            }),
            fetch(`${API_BASE}/brands/admin`, {
              cache: 'no-store',
              headers: getAdminAuthHeaders(activeSession.token),
            }),
          ]);

          if (catRes.status === 401 || brandRes.status === 401) {
            throw new UnauthorizedError(at.common.sessionExpired);
          }

          if (catRes.ok) {
            const catPayload = (await catRes
              .json()
              .catch(() => null)) as CategoriesResponse | null;
            if (Array.isArray(catPayload?.data)) {
              setCategories(catPayload.data);
            }
          }

          if (brandRes.ok) {
            const brandPayload = (await brandRes
              .json()
              .catch(() => null)) as BrandsResponse | null;
            if (Array.isArray(brandPayload?.data)) {
              setBrands(brandPayload.data);
            }
          }
        }
      } catch (err: unknown) {
        if (err instanceof UnauthorizedError) {
          handleSessionExpired(err.message);
          return;
        }
        setError(
          err instanceof Error
            ? err.message
            : isRefresh
              ? at.products.errors.refresh
              : at.products.errors.load
        );
      } finally {
        setLoading(false);
      }
    },
    [
      at.common.sessionExpired,
      at.products.errors.load,
      at.products.errors.refresh,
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
        await loadData(verified);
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
  }, [at.common.connectionError, handleSessionExpired, loadData]);

  function handleLoginSuccess(nextSession: AdminSession) {
    setSession(nextSession);
    setSessionMessage(null);
    setError(null);
    setNotice(null);
    void loadData(nextSession);
  }

  function startEditProduct(product: Product) {
    if (session) {
      pendingImages.forEach((img) => {
        if (img.publicId) {
          void cleanupCloudinaryAsset(img.publicId, session.token);
        }
      });
    }
    resetVariantForm(true);
    setPendingImages([]);
    setGalleryUrlInput('');

    setEditingId(product.id);
    setName(product.name);
    setSlug(product.slug ?? '');

    if (product.categoryId) {
      setSelectedCategoryId(String(product.categoryId));
      setLegacyCategory('');
    } else {
      const matched = categories.find(
        (cat) => cat.slug.toLowerCase() === product.category.toLowerCase()
      );
      if (matched) {
        setSelectedCategoryId(String(matched.id));
        setLegacyCategory('');
      } else {
        setSelectedCategoryId('');
        setLegacyCategory(product.category);
      }
    }

    setSelectedBrandId(product.brandId ? String(product.brandId) : '');
    setPrice(String(product.price));
    setStock(String(product.stock));
    setImage(product.image ?? '');
    setDescription(product.description ?? '');
    setIsActive(product.isActive ?? true);
    setError(null);
    setNotice(null);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  async function uploadSingleFileToCloudinary(
    file: File,
    token: string
  ): Promise<UploadImageResponse['data']> {
    const formData = new FormData();
    formData.append('folder', 'products');
    formData.append('image', file);

    const response = await fetch(`${API_BASE}/uploads/image`, {
      method: 'POST',
      headers: getAdminAuthHeaders(token),
      body: formData,
    });

    const payload = (await response.json().catch(() => null)) as
      | (Partial<UploadImageResponse> & { message?: string })
      | null;

    if (response.status === 401) {
      throw new UnauthorizedError(payload?.message ?? at.common.sessionExpired);
    }

    if (!response.ok || !payload?.data?.url) {
      throw new Error(payload?.message ?? at.products.gallery.uploadError);
    }

    return payload.data;
  }

  async function handleGalleryFileUpload(event: ChangeEvent<HTMLInputElement>) {
    const fileList = event.target.files;
    if (!fileList || fileList.length === 0 || !session) return;

    const existingImagesCount = editingProduct
      ? (editingProduct.images?.length ?? 0)
      : pendingImages.length;

    const remaining = MAX_PRODUCT_IMAGES - existingImagesCount;
    if (remaining <= 0) {
      setError(at.products.gallery.limitReached(MAX_PRODUCT_IMAGES));
      if (galleryFileRef.current) galleryFileRef.current.value = '';
      return;
    }

    const files = Array.from(fileList).slice(
      0,
      Math.min(remaining, MAX_UPLOAD_BATCH)
    );

    setGalleryUploading(true);
    setError(null);
    setNotice(null);

    let uploadedCount = 0;

    try {
      for (const file of files) {
        const uploaded = await uploadSingleFileToCloudinary(file, session.token);

        if (editingProduct) {
          const isFirst =
            (editingProduct.images?.length ?? 0) === 0 && uploadedCount === 0;
          const attachRes = await fetch(
            `${API_BASE}/products/${editingProduct.id}/images`,
            {
              method: 'POST',
              headers: getAdminAuthHeaders(session.token, true),
              body: JSON.stringify({
                url: uploaded.url,
                publicId: uploaded.publicId,
                provider: uploaded.provider,
                alt: name.trim() || editingProduct.name,
                isPrimary: isFirst,
              }),
            }
          );

          const attachPayload = (await attachRes.json().catch(() => null)) as {
            message?: string;
            data?: ProductImage;
          } | null;

          if (attachRes.status === 401) {
            void cleanupCloudinaryAsset(uploaded.publicId, session.token);
            throw new UnauthorizedError(
              attachPayload?.message ?? at.common.sessionExpired
            );
          }

          if (!attachRes.ok || !attachPayload?.data) {
            void cleanupCloudinaryAsset(uploaded.publicId, session.token);
            throw new Error(
              attachPayload?.message ?? at.products.gallery.uploadError
            );
          }

          const newImg = attachPayload.data;
          setProducts((prev) =>
            prev.map((p) => {
              if (p.id !== editingProduct.id) return p;
              const baseImages = newImg.isPrimary
                ? (p.images ?? []).map((img) => ({ ...img, isPrimary: false }))
                : (p.images ?? []);
              return {
                ...p,
                image: newImg.isPrimary ? newImg.url : p.image,
                images: [...baseImages, newImg],
              };
            })
          );
          if (newImg.isPrimary) {
            setImage(newImg.url);
          }
        } else {
          const newPending: PendingGalleryImage = {
            tempId: `${Date.now()}-${uploadedCount}-${Math.random().toString(36).slice(2, 7)}`,
            url: uploaded.url,
            publicId: uploaded.publicId,
            provider: uploaded.provider,
            alt: name.trim() || 'Product image',
            isPrimary: pendingImages.length === 0 && uploadedCount === 0,
          };
          setPendingImages((prev) => {
            const hasPrimary = prev.some((img) => img.isPrimary);
            return [
              ...prev,
              { ...newPending, isPrimary: hasPrimary ? false : newPending.isPrimary },
            ];
          });
          if (pendingImages.length === 0 && uploadedCount === 0) {
            setImage(uploaded.url);
          }
        }

        uploadedCount += 1;
      }

      if (uploadedCount > 0) {
        setNotice(at.products.gallery.uploadedNotice(uploadedCount));
      }
    } catch (err: unknown) {
      if (err instanceof UnauthorizedError) {
        handleSessionExpired(err.message);
        return;
      }
      setError(
        err instanceof Error ? err.message : at.products.gallery.uploadError
      );
    } finally {
      setGalleryUploading(false);
      if (galleryFileRef.current) {
        galleryFileRef.current.value = '';
      }
    }
  }

  async function handleAddGalleryUrl() {
    if (!session) return;

    const trimmedUrl = galleryUrlInput.trim();
    if (!trimmedUrl || !isValidImageUrl(trimmedUrl)) {
      setError(at.products.errors.invalidImageUrl);
      return;
    }

    const currentCount = editingProduct
      ? (editingProduct.images?.length ?? 0)
      : pendingImages.length;

    if (currentCount >= MAX_PRODUCT_IMAGES) {
      setError(at.products.gallery.limitReached(MAX_PRODUCT_IMAGES));
      return;
    }

    setError(null);
    setNotice(null);

    if (editingProduct) {
      setGalleryBusy(true);
      try {
        const makePrimary = currentCount === 0;
        const response = await fetch(
          `${API_BASE}/products/${editingProduct.id}/images`,
          {
            method: 'POST',
            headers: getAdminAuthHeaders(session.token, true),
            body: JSON.stringify({
              url: trimmedUrl,
              provider: detectProvider(trimmedUrl),
              alt: name.trim() || editingProduct.name,
              isPrimary: makePrimary,
            }),
          }
        );

        const payload = (await response.json().catch(() => null)) as {
          message?: string;
          data?: ProductImage;
        } | null;

        if (response.status === 401) {
          throw new UnauthorizedError(
            payload?.message ?? at.common.sessionExpired
          );
        }

        if (!response.ok || !payload?.data) {
          throw new Error(payload?.message ?? at.products.gallery.uploadError);
        }

        const added = payload.data;
        setProducts((prev) =>
          prev.map((p) => {
            if (p.id !== editingProduct.id) return p;
            const prevImgs = added.isPrimary
              ? (p.images ?? []).map((img) => ({ ...img, isPrimary: false }))
              : (p.images ?? []);
            return {
              ...p,
              image: added.isPrimary ? added.url : p.image,
              images: [...prevImgs, added],
            };
          })
        );
        if (added.isPrimary) {
          setImage(added.url);
        }
        setGalleryUrlInput('');
        setNotice(at.products.gallery.uploadedNotice(1));
      } catch (err: unknown) {
        if (err instanceof UnauthorizedError) {
          handleSessionExpired(err.message);
          return;
        }
        setError(
          err instanceof Error ? err.message : at.products.gallery.uploadError
        );
      } finally {
        setGalleryBusy(false);
      }
      return;
    }

    const isFirst = pendingImages.length === 0;
    setPendingImages((prev) => [
      ...prev,
      {
        tempId: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
        url: trimmedUrl,
        publicId: null,
        provider: detectProvider(trimmedUrl),
        alt: name.trim() || 'Product image',
        isPrimary: isFirst,
      },
    ]);
    if (isFirst) {
      setImage(trimmedUrl);
    }
    setGalleryUrlInput('');
  }

  async function handleSetPrimaryImage(targetUrl: string, tempId?: string) {
    if (!session) return;

    setError(null);
    setNotice(null);

    if (!editingProduct) {
      setPendingImages((prev) =>
        prev.map((img) => ({ ...img, isPrimary: img.tempId === tempId }))
      );
      setImage(targetUrl);
      setNotice(at.products.gallery.primaryUpdatedNotice);
      return;
    }

    setGalleryBusy(true);
    try {
      const response = await fetch(`${API_BASE}/products/${editingProduct.id}`, {
        method: 'PUT',
        headers: getAdminAuthHeaders(session.token, true),
        body: JSON.stringify({ image: targetUrl }),
      });

      const payload = (await response.json().catch(() => null)) as {
        message?: string;
        data?: Product;
      } | null;

      if (response.status === 401) {
        throw new UnauthorizedError(
          payload?.message ?? at.common.sessionExpired
        );
      }

      if (!response.ok || !payload?.data) {
        throw new Error(payload?.message ?? at.products.gallery.primaryError);
      }

      const updated = payload.data;
      setProducts((prev) =>
        prev.map((p) => (p.id === updated.id ? updated : p))
      );
      setImage(updated.image);
      setNotice(at.products.gallery.primaryUpdatedNotice);
    } catch (err: unknown) {
      if (err instanceof UnauthorizedError) {
        handleSessionExpired(err.message);
        return;
      }
      setError(
        err instanceof Error ? err.message : at.products.gallery.primaryError
      );
    } finally {
      setGalleryBusy(false);
    }
  }

  function handleRemovePendingImage(item: PendingGalleryImage) {
    if (item.publicId && session) {
      void cleanupCloudinaryAsset(item.publicId, session.token);
    }
    setPendingImages((prev) => {
      const filtered = prev.filter((img) => img.tempId !== item.tempId);
      if (item.isPrimary && filtered.length > 0) {
        filtered[0] = { ...filtered[0], isPrimary: true };
        setImage(filtered[0].url);
      } else if (filtered.length === 0) {
        setImage('');
      }
      return filtered;
    });
  }

  async function handleReorderSavedImages(index: number, direction: -1 | 1) {
    if (!session || !editingProduct) return;
    const list = editingProduct.images ?? [];
    const targetIndex = index + direction;
    if (targetIndex < 0 || targetIndex >= list.length) return;

    const reordered = [...list];
    const [moved] = reordered.splice(index, 1);
    reordered.splice(targetIndex, 0, moved);

    setGalleryBusy(true);
    setError(null);
    setNotice(null);

    try {
      const response = await fetch(
        `${API_BASE}/products/${editingProduct.id}/images/reorder`,
        {
          method: 'PATCH',
          headers: getAdminAuthHeaders(session.token, true),
          body: JSON.stringify({ imageIds: reordered.map((img) => img.id) }),
        }
      );

      const payload = (await response.json().catch(() => null)) as {
        message?: string;
        data?: ProductImage[];
      } | null;

      if (response.status === 401) {
        throw new UnauthorizedError(
          payload?.message ?? at.common.sessionExpired
        );
      }

      if (!response.ok || !Array.isArray(payload?.data)) {
        throw new Error(payload?.message ?? at.products.gallery.reorderError);
      }

      const nextImages = payload.data;
      setProducts((prev) =>
        prev.map((p) =>
          p.id === editingProduct.id ? { ...p, images: nextImages } : p
        )
      );
      setNotice(at.products.gallery.reorderedNotice);
    } catch (err: unknown) {
      if (err instanceof UnauthorizedError) {
        handleSessionExpired(err.message);
        return;
      }
      setError(
        err instanceof Error ? err.message : at.products.gallery.reorderError
      );
    } finally {
      setGalleryBusy(false);
    }
  }

  async function handleSubmitProduct(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!session) return;

    setError(null);
    setNotice(null);

    const trimmedName = name.trim();
    const trimmedSlug = slug.trim();
    const trimmedDescription = description.trim();
    const trimmedImage = image.trim();

    const parsedPrice = parseNonNegativeInt(price);
    const hasVariants = Boolean(editingProduct?.hasVariants);
    const parsedStock =
      hasVariants ? 0 : parseNonNegativeInt(stock === '' ? '0' : stock);

    const matchedCategory = categories.find(
      (cat) => String(cat.id) === selectedCategoryId
    );
    const fallbackCategorySlug = legacyCategory.trim().toLowerCase();

    if (!trimmedName || (!matchedCategory && !fallbackCategorySlug)) {
      setError(at.products.errors.missingFields);
      return;
    }

    if (parsedPrice === null) {
      setError(at.products.errors.invalidPrice);
      return;
    }

    if (!hasVariants && parsedStock === null) {
      setError(at.products.errors.invalidStock);
      return;
    }

    if (trimmedImage && !isValidImageUrl(trimmedImage)) {
      setError(at.products.errors.invalidImageUrl);
      return;
    }

    const body: Record<string, unknown> = {
      name: trimmedName,
      price: parsedPrice,
      description: trimmedDescription,
      isActive,
      brandId: selectedBrandId ? Number(selectedBrandId) : null,
    };

    if (matchedCategory) {
      body.categoryId = matchedCategory.id;
      body.category = matchedCategory.slug;
    } else {
      body.category = fallbackCategorySlug;
    }

    if (trimmedSlug) {
      body.slug = trimmedSlug;
    }

    if (!hasVariants && parsedStock !== null) {
      body.stock = parsedStock;
    }

    if (editingId === null) {
      if (pendingImages.length > 0) {
        body.images = pendingImages.map((img) => ({
          url: img.url,
          publicId: img.publicId,
          provider: img.provider,
          alt: trimmedName || img.alt,
          isPrimary: img.isPrimary,
        }));
      }
      if (trimmedImage) {
        body.image = trimmedImage;
      }
    } else if (trimmedImage) {
      body.image = trimmedImage;
    }

    setSaving(true);

    try {
      const isEditing = editingId !== null;
      const endpoint = isEditing
        ? `${API_BASE}/products/${editingId}`
        : `${API_BASE}/products`;

      const response = await fetch(endpoint, {
        method: isEditing ? 'PUT' : 'POST',
        headers: getAdminAuthHeaders(session.token, true),
        body: JSON.stringify(body),
      });

      const payload = (await response.json().catch(() => null)) as {
        message?: string;
        data?: Product;
      } | null;

      if (response.status === 401) {
        throw new UnauthorizedError(
          payload?.message ?? at.common.sessionExpired
        );
      }

      if (!response.ok || !payload?.data) {
        throw new Error(
          payload?.message ??
            (isEditing
              ? at.products.errors.saveEdit
              : at.products.errors.saveNew)
        );
      }

      const saved = payload.data;
      setProducts((prev) =>
        isEditing
          ? prev.map((p) => (p.id === saved.id ? saved : p))
          : [...prev, saved]
      );

      if (isEditing) {
        setNotice(at.products.notices.updated(saved.name));
        setSlug(saved.slug ?? '');
        setImage(saved.image);
      } else {
        resetProductForm(false);
        setNotice(at.products.notices.added(saved.name));
      }
    } catch (err: unknown) {
      if (err instanceof UnauthorizedError) {
        handleSessionExpired(err.message);
        return;
      }
      setError(
        err instanceof Error ? err.message : at.products.errors.genericSave
      );
    } finally {
      setSaving(false);
    }
  }

  async function handleDeleteProduct(product: Product) {
    if (!session || !canDeleteProducts(session.role)) return;
    if (!window.confirm(at.products.confirmDelete(product.name))) return;

    setBusyProductId(product.id);
    setError(null);
    setNotice(null);

    try {
      const response = await fetch(`${API_BASE}/products/${product.id}`, {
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
        throw new Error(payload?.message ?? at.products.errors.delete);
      }

      setProducts((prev) => prev.filter((item) => item.id !== product.id));
      if (editingId === product.id) {
        resetProductForm(true);
      }
      setNotice(at.products.notices.deleted(product.name));
    } catch (err: unknown) {
      if (err instanceof UnauthorizedError) {
        handleSessionExpired(err.message);
        return;
      }
      setError(
        err instanceof Error ? err.message : at.products.errors.delete
      );
    } finally {
      setBusyProductId(null);
    }
  }

  function startEditVariant(variant: ProductVariant) {
    if (pendingVariantPublicId && session) {
      void cleanupCloudinaryAsset(pendingVariantPublicId, session.token);
    }
    setEditingVariantId(variant.id);
    setVariantSku(variant.sku);
    setVariantSize(variant.size);
    setVariantColor(variant.color);
    setVariantColorHex(variant.colorHex ?? '');
    setVariantPriceOverride(
      variant.priceOverride !== null ? String(variant.priceOverride) : ''
    );
    setVariantStock(String(variant.stock));
    setVariantImageUrl(variant.imageUrl ?? '');
    setVariantIsActive(variant.isActive);
    setPendingVariantPublicId(null);
  }

  async function handleVariantImageUpload(
    event: ChangeEvent<HTMLInputElement>
  ) {
    const file = event.target.files?.[0];
    if (!file || !session) return;

    setVariantUploading(true);
    setError(null);
    setNotice(null);

    try {
      const uploaded = await uploadSingleFileToCloudinary(file, session.token);
      if (
        pendingVariantPublicId &&
        pendingVariantPublicId !== uploaded.publicId
      ) {
        void cleanupCloudinaryAsset(pendingVariantPublicId, session.token);
      }
      setVariantImageUrl(uploaded.url);
      setPendingVariantPublicId(uploaded.publicId);
    } catch (err: unknown) {
      if (err instanceof UnauthorizedError) {
        handleSessionExpired(err.message);
        return;
      }
      setError(
        err instanceof Error ? err.message : at.products.gallery.uploadError
      );
    } finally {
      setVariantUploading(false);
      if (variantFileRef.current) {
        variantFileRef.current.value = '';
      }
    }
  }

  async function handleSubmitVariant(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!session || !editingProduct) return;

    setError(null);
    setNotice(null);

    const cleanedSku = variantSku.trim().toUpperCase();
    if (!cleanedSku || cleanedSku.length > 64 || !SKU_REGEX.test(cleanedSku)) {
      setError(at.products.variants.invalidSku);
      return;
    }

    const parsedStock = parseNonNegativeInt(
      variantStock === '' ? '0' : variantStock
    );
    if (parsedStock === null) {
      setError(at.products.variants.invalidStock);
      return;
    }

    let parsedPriceOverride: number | null = null;
    if (variantPriceOverride.trim() !== '') {
      const overrideVal = parseNonNegativeInt(variantPriceOverride);
      if (overrideVal === null) {
        setError(at.products.variants.invalidPriceOverride);
        return;
      }
      parsedPriceOverride = overrideVal;
    }

    const cleanedHex = variantColorHex.trim();
    if (cleanedHex && !HEX_COLOR_REGEX.test(cleanedHex)) {
      setError(at.products.variants.invalidColorHex);
      return;
    }

    const cleanedUrl = variantImageUrl.trim();
    if (cleanedUrl && !isValidImageUrl(cleanedUrl)) {
      setError(at.products.errors.invalidImageUrl);
      return;
    }

    setVariantSaving(true);

    try {
      const isEditingVar = editingVariantId !== null;
      const endpoint = isEditingVar
        ? `${API_BASE}/products/${editingProduct.id}/variants/${editingVariantId}`
        : `${API_BASE}/products/${editingProduct.id}/variants`;

      const response = await fetch(endpoint, {
        method: isEditingVar ? 'PATCH' : 'POST',
        headers: getAdminAuthHeaders(session.token, true),
        body: JSON.stringify({
          sku: cleanedSku,
          size: variantSize.trim(),
          color: variantColor.trim(),
          colorHex: cleanedHex ? cleanedHex.toUpperCase() : null,
          priceOverride: parsedPriceOverride,
          stock: parsedStock,
          imageUrl: cleanedUrl || null,
          isActive: variantIsActive,
        }),
      });

      const payload = (await response.json().catch(() => null)) as {
        message?: string;
        data?: ProductVariant;
        productStock?: number;
        hasVariants?: boolean;
      } | null;

      if (response.status === 401) {
        throw new UnauthorizedError(
          payload?.message ?? at.common.sessionExpired
        );
      }

      if (!response.ok || !payload?.data) {
        throw new Error(payload?.message ?? at.products.variants.saveError);
      }

      const savedVariant = payload.data;
      setProducts((prev) =>
        prev.map((p) => {
          if (p.id !== editingProduct.id) return p;
          const nextVariants = isEditingVar
            ? (p.variants ?? []).map((v) =>
                v.id === savedVariant.id ? savedVariant : v
              )
            : [...(p.variants ?? []), savedVariant];
          return {
            ...p,
            variants: nextVariants,
            stock: payload.productStock ?? p.stock,
            hasVariants: payload.hasVariants ?? true,
          };
        })
      );
      if (payload.productStock !== undefined) {
        setStock(String(payload.productStock));
      }

      resetVariantForm(false);
      setNotice(
        isEditingVar
          ? at.products.variants.updatedNotice(savedVariant.sku)
          : at.products.variants.createdNotice(savedVariant.sku)
      );
    } catch (err: unknown) {
      if (err instanceof UnauthorizedError) {
        handleSessionExpired(err.message);
        return;
      }
      setError(
        err instanceof Error ? err.message : at.products.variants.saveError
      );
    } finally {
      setVariantSaving(false);
    }
  }

  async function handleDeleteVariant(variant: ProductVariant) {
    if (!session || !editingProduct || !canDeleteProducts(session.role)) return;
    if (!window.confirm(at.products.variants.confirmDelete(variant.sku))) return;

    setBusyVariantId(variant.id);
    setError(null);
    setNotice(null);

    try {
      const response = await fetch(
        `${API_BASE}/products/${editingProduct.id}/variants/${variant.id}`,
        {
          method: 'DELETE',
          headers: getAdminAuthHeaders(session.token),
        }
      );

      const payload = (await response.json().catch(() => null)) as {
        message?: string;
        productStock?: number;
        hasVariants?: boolean;
      } | null;

      if (response.status === 401) {
        throw new UnauthorizedError(
          payload?.message ?? at.common.sessionExpired
        );
      }

      if (!response.ok) {
        throw new Error(payload?.message ?? at.products.variants.deleteError);
      }

      setProducts((prev) =>
        prev.map((p) => {
          if (p.id !== editingProduct.id) return p;
          return {
            ...p,
            variants: (p.variants ?? []).filter((v) => v.id !== variant.id),
            stock: payload?.productStock ?? p.stock,
            hasVariants: payload?.hasVariants ?? false,
          };
        })
      );
      if (payload?.productStock !== undefined) {
        setStock(String(payload.productStock));
      }
      if (editingVariantId === variant.id) {
        resetVariantForm(true);
      }
      setNotice(at.products.variants.deletedNotice(variant.sku));
    } catch (err: unknown) {
      if (err instanceof UnauthorizedError) {
        handleSessionExpired(err.message);
        return;
      }
      setError(
        err instanceof Error ? err.message : at.products.variants.deleteError
      );
    } finally {
      setBusyVariantId(null);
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
        subtitle={at.products.loginSubtitle}
        sessionMessage={sessionMessage}
      />
    );
  }

  const canEdit = canEditProducts(session.role);
  const canDelete = canDeleteProducts(session.role);

  const lowStockCount = products.filter(
    (p) => p.stock > 0 && p.stock <= 5
  ).length;
  const outOfStockCount = products.filter((p) => p.stock === 0).length;

  const savedGallery = editingProduct?.images ?? [];
  const activeVariants = editingProduct?.variants ?? [];
  const galleryCount = editingProduct
    ? savedGallery.length
    : pendingImages.length;

  return (
    <main className="mx-auto max-w-6xl px-4 py-8">
      <AdminNav
        session={session}
        title={at.products.title}
        subtitle={at.products.subtitle}
        onLogout={handleLogout}
        onRefresh={() => void loadData(session, true)}
        refreshing={loading}
        productsCount={products.length}
        categoriesCount={canEdit ? categories.length : undefined}
        brandsCount={canEdit ? brands.length : undefined}
      />

      {!canEdit && (
        <div className="mb-5 rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-800">
          {at.products.readOnlyNotice}
        </div>
      )}

      {canEdit && !canDelete && (
        <div className="mb-5 rounded-lg border border-sky-200 bg-sky-50 px-4 py-3 text-sm text-sky-800">
          {at.products.noDeleteNotice}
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

      <div className="mb-6 grid grid-cols-1 gap-3 sm:grid-cols-3">
        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <p className="text-xs text-slate-500">
            {at.products.stats.totalProducts}
          </p>
          <p className="mt-1 text-2xl font-bold text-slate-900">
            {products.length}
          </p>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <p className="text-xs text-slate-500">{at.products.stats.lowStock}</p>
          <p className="mt-1 text-2xl font-bold text-amber-700">
            {lowStockCount}
          </p>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <p className="text-xs text-slate-500">
            {at.products.stats.outOfStock}
          </p>
          <p className="mt-1 text-2xl font-bold text-rose-700">
            {outOfStockCount}
          </p>
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-12">
        {canEdit && (
          <div className="space-y-6 lg:col-span-5">
            {/* প্রোডাক্ট যোগ / এডিট ফর্ম */}
            <section className="rounded-xl border border-slate-200 bg-white p-5">
              <div className="mb-4 flex items-center justify-between gap-2">
                <h2 className="text-base font-semibold text-slate-900">
                  {editingId !== null
                    ? at.products.form.editTitle(editingId)
                    : at.products.form.addTitle}
                </h2>
                {editingId !== null && (
                  <button
                    type="button"
                    onClick={() => resetProductForm(true)}
                    className="text-xs font-medium text-slate-500 hover:text-slate-900"
                  >
                    {at.products.variants.cancelEdit}
                  </button>
                )}
              </div>

              <form onSubmit={handleSubmitProduct} className="space-y-4">
                <div>
                  <label
                    htmlFor="product-name"
                    className="mb-1 block text-xs font-medium text-slate-700"
                  >
                    {at.products.form.nameLabel}
                  </label>
                  <input
                    id="product-name"
                    type="text"
                    required
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder={at.products.form.namePlaceholder}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-slate-500 focus:outline-none"
                  />
                </div>

                <div>
                  <label
                    htmlFor="product-slug"
                    className="mb-1 block text-xs font-medium text-slate-700"
                  >
                    {at.products.catalog.slugLabel}
                  </label>
                  <input
                    id="product-slug"
                    type="text"
                    maxLength={80}
                    value={slug}
                    onChange={(e) => setSlug(e.target.value)}
                    placeholder={at.products.catalog.slugPlaceholder}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-slate-500 focus:outline-none"
                  />
                  <p className="mt-1 text-xs text-slate-400">
                    {at.products.catalog.slugHint}
                  </p>
                </div>

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div>
                    <label
                      htmlFor="product-category"
                      className="mb-1 block text-xs font-medium text-slate-700"
                    >
                      {at.products.form.categoryLabel}
                    </label>
                    {categories.length > 0 ? (
                      <select
                        id="product-category"
                        value={selectedCategoryId}
                        onChange={(e) => {
                          setSelectedCategoryId(e.target.value);
                          if (e.target.value) setLegacyCategory('');
                        }}
                        className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-slate-500 focus:outline-none"
                      >
                        <option value="">
                          {legacyCategory
                            ? legacyCategory
                            : at.products.form.categoryPlaceholder}
                        </option>
                        {categories.map((cat) => (
                          <option key={cat.id} value={String(cat.id)}>
                            {locale === 'bn' ? cat.nameBn : cat.nameEn}
                          </option>
                        ))}
                      </select>
                    ) : (
                      <input
                        id="product-category"
                        type="text"
                        required
                        value={legacyCategory}
                        onChange={(e) => setLegacyCategory(e.target.value)}
                        placeholder={at.products.form.categoryPlaceholder}
                        className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-slate-500 focus:outline-none"
                      />
                    )}
                  </div>

                  <div>
                    <label
                      htmlFor="product-brand"
                      className="mb-1 block text-xs font-medium text-slate-700"
                    >
                      {at.products.catalog.brandLabel}
                    </label>
                    <select
                      id="product-brand"
                      value={selectedBrandId}
                      onChange={(e) => setSelectedBrandId(e.target.value)}
                      className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-slate-500 focus:outline-none"
                    >
                      <option value="">
                        {at.products.catalog.noBrandOption}
                      </option>
                      {brands.map((brand) => (
                        <option key={brand.id} value={String(brand.id)}>
                          {brand.name}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div>
                    <label
                      htmlFor="product-price"
                      className="mb-1 block text-xs font-medium text-slate-700"
                    >
                      {at.products.form.priceLabel}
                    </label>
                    <input
                      id="product-price"
                      type="number"
                      min={0}
                      required
                      value={price}
                      onChange={(e) => setPrice(e.target.value)}
                      className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-slate-500 focus:outline-none"
                    />
                  </div>

                  <div>
                    <label
                      htmlFor="product-stock"
                      className="mb-1 block text-xs font-medium text-slate-700"
                    >
                      {at.products.form.stockLabel}
                    </label>
                    <input
                      id="product-stock"
                      type="number"
                      min={0}
                      disabled={Boolean(editingProduct?.hasVariants)}
                      value={
                        editingProduct?.hasVariants
                          ? String(editingProduct.stock)
                          : stock
                      }
                      onChange={(e) => setStock(e.target.value)}
                      className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-slate-500 focus:outline-none disabled:bg-slate-100 disabled:text-slate-500"
                    />
                  </div>
                </div>

                {editingProduct?.hasVariants && (
                  <p className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-800">
                    {at.products.catalog.stockAutoManagedNote}
                  </p>
                )}

                <div>
                  <label
                    htmlFor="product-status"
                    className="mb-1 block text-xs font-medium text-slate-700"
                  >
                    {at.products.catalog.statusLabel}
                  </label>
                  <select
                    id="product-status"
                    value={isActive ? 'true' : 'false'}
                    onChange={(e) => setIsActive(e.target.value === 'true')}
                    className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-slate-500 focus:outline-none"
                  >
                    <option value="true">
                      {at.products.catalog.activeOption}
                    </option>
                    <option value="false">
                      {at.products.catalog.inactiveOption}
                    </option>
                  </select>
                </div>

                <div>
                  <label
                    htmlFor="product-image"
                    className="mb-1 block text-xs font-medium text-slate-700"
                  >
                    {at.products.form.imageLabel}
                  </label>
                  <input
                    id="product-image"
                    type="text"
                    value={image}
                    onChange={(e) => setImage(e.target.value)}
                    placeholder={at.products.form.imagePlaceholder}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-slate-500 focus:outline-none"
                  />
                  {image.trim() && isValidImageUrl(image.trim()) && (
                    <div className="mt-2 overflow-hidden rounded-lg border border-slate-200 bg-slate-50 p-1.5">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={image.trim()}
                        alt={at.products.form.imagePreviewAlt}
                        className="h-28 w-full rounded object-cover"
                      />
                    </div>
                  )}
                </div>

                <div>
                  <label
                    htmlFor="product-description"
                    className="mb-1 block text-xs font-medium text-slate-700"
                  >
                    {at.products.form.descriptionLabel}
                  </label>
                  <textarea
                    id="product-description"
                    rows={3}
                    value={description}
                    onChange={(e) => setDescription(e.target.value)}
                    placeholder={at.products.form.descriptionPlaceholder}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-slate-500 focus:outline-none"
                  />
                </div>

                <div className="flex items-center gap-2 pt-1">
                  <button
                    type="submit"
                    disabled={saving || galleryUploading}
                    className="flex-1 rounded-lg bg-slate-900 px-4 py-2.5 text-sm font-medium text-white transition hover:bg-slate-800 disabled:cursor-not-allowed disabled:opacity-60"
                  >
                    {saving
                      ? at.categories.form.saving
                      : editingId !== null
                        ? at.products.form.submitEdit
                        : at.products.form.submitAdd}
                  </button>
                  {editingId !== null && (
                    <button
                      type="button"
                      onClick={() => resetProductForm(true)}
                      className="rounded-lg border border-slate-300 bg-white px-4 py-2.5 text-sm font-medium text-slate-700 transition hover:bg-slate-50"
                    >
                      {at.products.variants.cancelEdit}
                    </button>
                  )}
                </div>
              </form>
            </section>

            {/* Cloudinary ইমেজ গ্যালারি */}
            <section className="rounded-xl border border-slate-200 bg-white p-5">
              <div className="mb-3">
                <h2 className="text-base font-semibold text-slate-900">
                  {at.products.gallery.sectionTitle}
                </h2>
                <p className="mt-0.5 text-xs text-slate-500">
                  {at.products.gallery.uploadHint}
                </p>
              </div>

              <div className="space-y-3">
                <div className="flex flex-wrap items-center gap-2">
                  <input
                    ref={galleryFileRef}
                    type="file"
                    multiple
                    accept="image/jpeg,image/png,image/webp,image/gif"
                    onChange={handleGalleryFileUpload}
                    className="hidden"
                  />
                  <button
                    type="button"
                    disabled={
                      galleryUploading ||
                      galleryBusy ||
                      galleryCount >= MAX_PRODUCT_IMAGES
                    }
                    onClick={() => galleryFileRef.current?.click()}
                    className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-medium text-slate-700 transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-60"
                  >
                    {galleryUploading
                      ? at.products.gallery.uploading
                      : at.products.gallery.uploadButton}
                  </button>
                  <span className="text-xs text-slate-400">
                    {galleryCount}/{MAX_PRODUCT_IMAGES}
                  </span>
                </div>

                <div>
                  <label
                    htmlFor="gallery-url-input"
                    className="mb-1 block text-xs font-medium text-slate-600"
                  >
                    {at.products.gallery.addUrlLabel}
                  </label>
                  <div className="flex gap-2">
                    <input
                      id="gallery-url-input"
                      type="text"
                      value={galleryUrlInput}
                      onChange={(e) => setGalleryUrlInput(e.target.value)}
                      placeholder={at.products.gallery.addUrlPlaceholder}
                      className="min-w-0 flex-1 rounded-lg border border-slate-300 px-3 py-1.5 text-xs text-slate-900 focus:border-slate-500 focus:outline-none"
                    />
                    <button
                      type="button"
                      disabled={
                        galleryBusy ||
                        galleryUploading ||
                        galleryCount >= MAX_PRODUCT_IMAGES
                      }
                      onClick={() => void handleAddGalleryUrl()}
                      className="shrink-0 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 transition hover:bg-slate-50 disabled:opacity-60"
                    >
                      {at.products.gallery.addUrlButton}
                    </button>
                  </div>
                </div>

                {galleryCount === 0 ? (
                  <p className="rounded-lg border border-dashed border-slate-200 bg-slate-50 p-4 text-center text-xs text-slate-400">
                    {at.products.gallery.empty}
                  </p>
                ) : editingProduct ? (
                  <div className="grid grid-cols-2 gap-2.5">
                    {savedGallery.map((img, index) => (
                      <div
                        key={img.id}
                        className={`rounded-lg border p-2 ${
                          img.isPrimary
                            ? 'border-slate-900 bg-slate-50'
                            : 'border-slate-200 bg-white'
                        }`}
                      >
                        <div className="relative mb-2 h-24 w-full overflow-hidden rounded bg-slate-100">
                          {/* eslint-disable-next-line @next/next/no-img-element */}
                          <img
                            src={img.url}
                            alt={img.alt || editingProduct.name}
                            className="h-full w-full object-cover"
                          />
                          {img.isPrimary && (
                            <span className="absolute top-1 left-1 rounded bg-slate-900 px-1.5 py-0.5 text-[10px] font-medium text-white">
                              {at.products.gallery.primaryBadge}
                            </span>
                          )}
                        </div>

                        <div className="flex flex-wrap gap-1">
                          {!img.isPrimary && (
                            <button
                              type="button"
                              disabled={galleryBusy}
                              onClick={() => void handleSetPrimaryImage(img.url)}
                              className="rounded border border-slate-300 bg-white px-2 py-0.5 text-[10px] font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50"
                            >
                              {at.products.gallery.setPrimary}
                            </button>
                          )}
                          <button
                            type="button"
                            disabled={
                              galleryBusy ||
                              img.isPrimary ||
                              index === 0 ||
                              savedGallery[index - 1]?.isPrimary
                            }
                            onClick={() =>
                              void handleReorderSavedImages(index, -1)
                            }
                            className="rounded border border-slate-300 bg-white px-1.5 py-0.5 text-[10px] text-slate-700 hover:bg-slate-50 disabled:opacity-40"
                            title={at.products.gallery.moveLeft}
                          >
                            ←
                          </button>
                          <button
                            type="button"
                            disabled={
                              galleryBusy ||
                              img.isPrimary ||
                              index === savedGallery.length - 1
                            }
                            onClick={() =>
                              void handleReorderSavedImages(index, 1)
                            }
                            className="rounded border border-slate-300 bg-white px-1.5 py-0.5 text-[10px] text-slate-700 hover:bg-slate-50 disabled:opacity-40"
                            title={at.products.gallery.moveRight}
                          >
                            →
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                ) : (
                  <div className="grid grid-cols-2 gap-2.5">
                    {pendingImages.map((img) => (
                      <div
                        key={img.tempId}
                        className={`rounded-lg border p-2 ${
                          img.isPrimary
                            ? 'border-slate-900 bg-slate-50'
                            : 'border-slate-200 bg-white'
                        }`}
                      >
                        <div className="relative mb-2 h-24 w-full overflow-hidden rounded bg-slate-100">
                          {/* eslint-disable-next-line @next/next/no-img-element */}
                          <img
                            src={img.url}
                            alt={img.alt}
                            className="h-full w-full object-cover"
                          />
                          {img.isPrimary && (
                            <span className="absolute top-1 left-1 rounded bg-slate-900 px-1.5 py-0.5 text-[10px] font-medium text-white">
                              {at.products.gallery.primaryBadge}
                            </span>
                          )}
                        </div>
                        <div className="flex flex-wrap gap-1">
                          {!img.isPrimary && (
                            <button
                              type="button"
                              onClick={() =>
                                void handleSetPrimaryImage(img.url, img.tempId)
                              }
                              className="rounded border border-slate-300 bg-white px-2 py-0.5 text-[10px] font-medium text-slate-700 hover:bg-slate-50"
                            >
                              {at.products.gallery.setPrimary}
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => handleRemovePendingImage(img)}
                            className="rounded border border-rose-200 bg-rose-50 px-2 py-0.5 text-[10px] font-medium text-rose-700 hover:bg-rose-100"
                          >
                            {at.products.gallery.remove}
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </section>

            {/* ভ্যারিয়েন্ট এডিটর (প্রোডাক্ট এডিট মোডে চালু থাকে) */}
            {editingProduct && (
              <section className="rounded-xl border border-slate-200 bg-white p-5">
                <h2 className="text-base font-semibold text-slate-900">
                  {at.products.variants.sectionTitle}
                </h2>
                <p className="mt-0.5 text-xs text-slate-500">
                  {at.products.variants.subtitle}
                </p>

                <div className="mt-4 space-y-2">
                  {activeVariants.length === 0 ? (
                    <p className="rounded-lg border border-dashed border-slate-200 bg-slate-50 p-3 text-center text-xs text-slate-400">
                      {at.products.variants.empty}
                    </p>
                  ) : (
                    activeVariants.map((variant) => (
                      <div
                        key={variant.id}
                        className={`flex items-start justify-between gap-2 rounded-lg border p-3 ${
                          editingVariantId === variant.id
                            ? 'border-slate-900 bg-slate-50'
                            : 'border-slate-200 bg-white'
                        }`}
                      >
                        <div className="min-w-0 text-xs">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <code className="rounded bg-slate-100 px-1.5 py-0.5 font-semibold text-slate-800">
                              {variant.sku}
                            </code>
                            {!variant.isActive && (
                              <span className="rounded-full border border-amber-200 bg-amber-50 px-1.5 py-0.5 text-[10px] text-amber-700">
                                {at.common.inactive}
                              </span>
                            )}
                          </div>
                          <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-slate-600">
                            {variant.size && <span>{variant.size}</span>}
                            {variant.color && (
                              <span className="inline-flex items-center gap-1">
                                {variant.colorHex && (
                                  <span
                                    className="inline-block h-2.5 w-2.5 rounded-full border border-slate-300"
                                    style={{
                                      backgroundColor: variant.colorHex,
                                    }}
                                  />
                                )}
                                {variant.color}
                              </span>
                            )}
                            <span>
                              {variant.priceOverride !== null
                                ? `৳${variant.priceOverride}`
                                : at.products.variants.basePriceLabel(
                                    editingProduct.price
                                  )}
                            </span>
                            <span>{at.products.stockBadge(variant.stock)}</span>
                          </div>
                        </div>

                        <div className="flex shrink-0 items-center gap-1">
                          <button
                            type="button"
                            disabled={busyVariantId === variant.id}
                            onClick={() => startEditVariant(variant)}
                            className="rounded border border-slate-300 bg-white px-2 py-1 text-[11px] font-medium text-slate-700 hover:bg-slate-50"
                          >
                            {at.products.variants.editAction}
                          </button>
                          {canDelete && (
                            <button
                              type="button"
                              disabled={busyVariantId === variant.id}
                              onClick={() => void handleDeleteVariant(variant)}
                              className="rounded border border-rose-200 bg-rose-50 px-2 py-1 text-[11px] font-medium text-rose-700 hover:bg-rose-100"
                            >
                              {at.products.variants.deleteAction}
                            </button>
                          )}
                        </div>
                      </div>
                    ))
                  )}
                </div>

                <form
                  onSubmit={handleSubmitVariant}
                  className="mt-4 space-y-3 border-t border-slate-200 pt-4"
                >
                  <div className="flex items-center justify-between">
                    <h3 className="text-xs font-semibold text-slate-800">
                      {editingVariantId !== null
                        ? at.products.variants.editHeading(variantSku)
                        : at.products.variants.addHeading}
                    </h3>
                    {editingVariantId !== null && (
                      <button
                        type="button"
                        onClick={() => resetVariantForm(true)}
                        className="text-xs text-slate-500 hover:text-slate-900"
                      >
                        {at.products.variants.cancelEdit}
                      </button>
                    )}
                  </div>

                  <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                    <div>
                      <label
                        htmlFor="variant-sku"
                        className="mb-1 block text-[11px] font-medium text-slate-700"
                      >
                        {at.products.variants.skuLabel}
                      </label>
                      <input
                        id="variant-sku"
                        type="text"
                        required
                        maxLength={64}
                        value={variantSku}
                        onChange={(e) => setVariantSku(e.target.value)}
                        placeholder={at.products.variants.skuPlaceholder}
                        className="w-full rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs uppercase text-slate-900 focus:border-slate-500 focus:outline-none"
                      />
                    </div>

                    <div>
                      <label
                        htmlFor="variant-stock"
                        className="mb-1 block text-[11px] font-medium text-slate-700"
                      >
                        {at.products.variants.stockLabel}
                      </label>
                      <input
                        id="variant-stock"
                        type="number"
                        min={0}
                        required
                        value={variantStock}
                        onChange={(e) => setVariantStock(e.target.value)}
                        className="w-full rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs text-slate-900 focus:border-slate-500 focus:outline-none"
                      />
                    </div>

                    <div>
                      <label
                        htmlFor="variant-size"
                        className="mb-1 block text-[11px] font-medium text-slate-700"
                      >
                        {at.products.variants.sizeLabel}
                      </label>
                      <input
                        id="variant-size"
                        type="text"
                        maxLength={40}
                        value={variantSize}
                        onChange={(e) => setVariantSize(e.target.value)}
                        placeholder={at.products.variants.sizePlaceholder}
                        className="w-full rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs text-slate-900 focus:border-slate-500 focus:outline-none"
                      />
                    </div>

                    <div>
                      <label
                        htmlFor="variant-color"
                        className="mb-1 block text-[11px] font-medium text-slate-700"
                      >
                        {at.products.variants.colorLabel}
                      </label>
                      <input
                        id="variant-color"
                        type="text"
                        maxLength={40}
                        value={variantColor}
                        onChange={(e) => setVariantColor(e.target.value)}
                        placeholder={at.products.variants.colorPlaceholder}
                        className="w-full rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs text-slate-900 focus:border-slate-500 focus:outline-none"
                      />
                    </div>

                    <div>
                      <label
                        htmlFor="variant-hex"
                        className="mb-1 block text-[11px] font-medium text-slate-700"
                      >
                        {at.products.variants.colorHexLabel}
                      </label>
                      <input
                        id="variant-hex"
                        type="text"
                        maxLength={7}
                        value={variantColorHex}
                        onChange={(e) => setVariantColorHex(e.target.value)}
                        placeholder="#111827"
                        className="w-full rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs text-slate-900 focus:border-slate-500 focus:outline-none"
                      />
                    </div>

                    <div>
                      <label
                        htmlFor="variant-price"
                        className="mb-1 block text-[11px] font-medium text-slate-700"
                      >
                        {at.products.variants.priceOverrideLabel}
                      </label>
                      <input
                        id="variant-price"
                        type="number"
                        min={0}
                        value={variantPriceOverride}
                        onChange={(e) => setVariantPriceOverride(e.target.value)}
                        placeholder={
                          at.products.variants.priceOverridePlaceholder
                        }
                        className="w-full rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs text-slate-900 focus:border-slate-500 focus:outline-none"
                      />
                    </div>
                  </div>

                  <div>
                    <label
                      htmlFor="variant-image"
                      className="mb-1 block text-[11px] font-medium text-slate-700"
                    >
                      {at.products.variants.imageUrlLabel}
                    </label>
                    <div className="flex gap-2">
                      <input
                        id="variant-image"
                        type="text"
                        value={variantImageUrl}
                        onChange={(e) => {
                          setVariantImageUrl(e.target.value);
                          setPendingVariantPublicId(null);
                        }}
                        placeholder={at.products.variants.imageUrlPlaceholder}
                        className="min-w-0 flex-1 rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs text-slate-900 focus:border-slate-500 focus:outline-none"
                      />
                      <input
                        ref={variantFileRef}
                        type="file"
                        accept="image/jpeg,image/png,image/webp,image/gif"
                        onChange={handleVariantImageUpload}
                        className="hidden"
                      />
                      <button
                        type="button"
                        disabled={variantUploading || variantSaving}
                        onClick={() => variantFileRef.current?.click()}
                        className="shrink-0 rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-60"
                      >
                        {variantUploading
                          ? at.products.gallery.uploading
                          : at.products.variants.uploadImageButton}
                      </button>
                    </div>
                  </div>

                  <label className="flex items-center gap-2 text-xs text-slate-700">
                    <input
                      type="checkbox"
                      checked={variantIsActive}
                      onChange={(e) => setVariantIsActive(e.target.checked)}
                      className="h-3.5 w-3.5 rounded border-slate-300 text-slate-900"
                    />
                    {at.products.variants.activeLabel}
                  </label>

                  <button
                    type="submit"
                    disabled={variantSaving || variantUploading}
                    className="w-full rounded-lg bg-slate-800 px-3 py-2 text-xs font-medium text-white transition hover:bg-slate-900 disabled:opacity-60"
                  >
                    {variantSaving
                      ? at.categories.form.saving
                      : editingVariantId !== null
                        ? at.products.variants.saveSubmit
                        : at.products.variants.addSubmit}
                  </button>
                </form>
              </section>
            )}
          </div>
        )}

        {/* প্রোডাক্ট তালিকা */}
        <section className={canEdit ? 'lg:col-span-7' : 'lg:col-span-12'}>
          {loading && products.length === 0 ? (
            <div className="rounded-xl border border-slate-200 bg-white p-10 text-center text-sm text-slate-500">
              {at.products.loading}
            </div>
          ) : products.length === 0 ? (
            <div className="rounded-xl border border-slate-200 bg-white p-10 text-center text-sm text-slate-500">
              {at.products.empty}
            </div>
          ) : (
            <div className="space-y-3">
              {products.map((product) => {
                const isBusy = busyProductId === product.id;
                const categoryLabel = product.categoryRef
                  ? locale === 'bn'
                    ? product.categoryRef.nameBn
                    : product.categoryRef.nameEn
                  : product.category;
                const variantCount = product.variants?.length ?? 0;
                const imageCount = product.images?.length ?? 0;
                const inactive = product.isActive === false;

                return (
                  <article
                    key={product.id}
                    className={`rounded-xl border bg-white p-4 transition ${
                      editingId === product.id
                        ? 'border-slate-900 ring-1 ring-slate-900'
                        : 'border-slate-200'
                    }`}
                  >
                    <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
                      <div className="flex min-w-0 items-start gap-3.5">
                        <div className="h-16 w-16 shrink-0 overflow-hidden rounded-lg border border-slate-200 bg-slate-50">
                          {/* eslint-disable-next-line @next/next/no-img-element */}
                          <img
                            src={product.image}
                            alt={product.name}
                            className="h-full w-full object-cover"
                          />
                        </div>

                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-2">
                            <h3 className="text-sm font-semibold text-slate-900">
                              {product.name}
                            </h3>
                            {inactive && (
                              <span className="rounded-full border border-amber-200 bg-amber-50 px-2 py-0.5 text-[10px] font-medium text-amber-700">
                                {at.products.catalog.inactiveBadge}
                              </span>
                            )}
                          </div>

                          <div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-slate-500">
                            <span className="font-semibold text-slate-900">
                              ৳{product.price}
                            </span>
                            <span
                              className={`rounded-full border px-2 py-0.5 text-[11px] font-medium ${
                                product.stock === 0
                                  ? 'border-rose-200 bg-rose-50 text-rose-700'
                                  : product.stock <= 5
                                    ? 'border-amber-200 bg-amber-50 text-amber-700'
                                    : 'border-emerald-200 bg-emerald-50 text-emerald-700'
                              }`}
                            >
                              {at.products.stockBadge(product.stock)}
                            </span>
                            <span className="rounded bg-slate-100 px-1.5 py-0.5 text-[11px] text-slate-700">
                              {categoryLabel}
                            </span>
                            {product.brandRef && (
                              <span className="rounded bg-indigo-50 px-1.5 py-0.5 text-[11px] text-indigo-700">
                                {product.brandRef.name}
                              </span>
                            )}
                          </div>

                          <div className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-slate-400">
                            {product.slug && <span>/{product.slug}</span>}
                            {variantCount > 0 && (
                              <span>
                                {at.products.catalog.variantsCountBadge(
                                  variantCount
                                )}
                              </span>
                            )}
                            {imageCount > 0 && (
                              <span>
                                {at.products.catalog.imagesCountBadge(
                                  imageCount
                                )}
                              </span>
                            )}
                          </div>
                        </div>
                      </div>

                      {canEdit && (
                        <div className="flex shrink-0 flex-wrap items-center gap-2">
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => startEditProduct(product)}
                            className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 transition hover:bg-slate-50 disabled:opacity-60"
                          >
                            {at.products.variants.editAction}
                          </button>
                          {canDelete && (
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() => void handleDeleteProduct(product)}
                              className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-1.5 text-xs font-medium text-rose-700 transition hover:bg-rose-100 disabled:opacity-60"
                            >
                              {at.products.variants.deleteAction}
                            </button>
                          )}
                        </div>
                      )}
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
