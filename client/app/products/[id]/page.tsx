import { notFound, redirect } from 'next/navigation';
import ProductDetailView, {
  ProductDetailError,
} from '@/components/ProductDetailView';
import { Product, ProductDetailResponse } from '@/types/product';

const API_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:5000';

type ProductFetchResult =
  | { status: 'ok'; product: Product }
  | { status: 'not_found' }
  | { status: 'error' };

function normalizeParam(rawParam: string): string {
  try {
    return decodeURIComponent(rawParam).trim();
  } catch {
    return '';
  }
}

async function getProduct(idOrSlug: string): Promise<ProductFetchResult> {
  if (
    !idOrSlug ||
    idOrSlug.length > 120 ||
    !/^[a-zA-Z0-9_-]+$/.test(idOrSlug)
  ) {
    return { status: 'not_found' };
  }

  try {
    const response = await fetch(
      `${API_URL}/api/products/${encodeURIComponent(idOrSlug)}`,
      { cache: 'no-store' }
    );

    if (response.status === 404 || response.status === 400) {
      return { status: 'not_found' };
    }

    if (!response.ok) {
      return { status: 'error' };
    }

    const result: ProductDetailResponse = await response.json();
    if (!result?.data) {
      return { status: 'not_found' };
    }

    return { status: 'ok', product: result.data };
  } catch {
    return { status: 'error' };
  }
}

interface ProductPageProps {
  params: Promise<{ id: string }>;
}

export default async function ProductPage({ params }: ProductPageProps) {
  const { id } = await params;
  const idOrSlug = normalizeParam(id);
  const result = await getProduct(idOrSlug);

  if (result.status === 'not_found') {
    notFound();
  }

  if (result.status === 'error') {
    return <ProductDetailError />;
  }

  const canonicalSlug = result.product.slug?.trim();
  if (canonicalSlug && idOrSlug !== canonicalSlug) {
    redirect(`/products/${encodeURIComponent(canonicalSlug)}`);
  }

  return <ProductDetailView product={result.product} />;
}
