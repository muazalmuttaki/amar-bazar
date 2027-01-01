import { notFound } from 'next/navigation';
import ProductDetailView, {
  ProductDetailError,
} from '@/components/ProductDetailView';
import { Product, ProductDetailResponse } from '@/types/product';

const API_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:5000';

type ProductFetchResult =
  | { status: 'ok'; product: Product }
  | { status: 'not_found' }
  | { status: 'error' };

async function getProduct(id: string): Promise<ProductFetchResult> {
  if (!/^\d+$/.test(id) || Number(id) <= 0) {
    return { status: 'not_found' };
  }

  try {
    const response = await fetch(`${API_URL}/api/products/${id}`, {
      cache: 'no-store',
    });

    if (response.status === 404 || response.status === 400) {
      return { status: 'not_found' };
    }

    if (!response.ok) {
      return { status: 'error' };
    }

    const result: ProductDetailResponse = await response.json();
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
  const result = await getProduct(id);

  if (result.status === 'not_found') {
    notFound();
  }

  if (result.status === 'error') {
    return <ProductDetailError />;
  }

  return <ProductDetailView product={result.product} />;
}
