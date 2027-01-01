export type ImageProvider = 'cloudinary' | 'local' | 'external';

export interface Category {
  id: number;
  slug: string;
  nameBn: string;
  nameEn: string;
  description: string;
  image: string | null;
  sortOrder: number;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
  _count?: {
    products: number;
  };
}

export interface ProductCategoryRef {
  id: number;
  slug: string;
  nameBn: string;
  nameEn: string;
  isActive: boolean;
}

export interface Brand {
  id: number;
  slug: string;
  name: string;
  logo: string | null;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
  _count?: {
    products: number;
  };
}

export interface ProductBrandRef {
  id: number;
  slug: string;
  name: string;
  logo: string | null;
  isActive: boolean;
}

export interface ProductImage {
  id: number;
  productId: number;
  url: string;
  publicId: string | null;
  provider: ImageProvider | (string & {});
  alt: string;
  isPrimary: boolean;
  sortOrder: number;
  createdAt: string;
}

export interface ProductVariant {
  id: number;
  productId: number;
  sku: string;
  size: string;
  color: string;
  colorHex: string | null;
  priceOverride: number | null;
  stock: number;
  imageUrl: string | null;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface Product {
  id: number;
  name: string;
  slug?: string | null;
  category: string;
  categoryId?: number | null;
  brandId?: number | null;
  price: number;
  stock: number;
  hasVariants?: boolean;
  isActive?: boolean;
  description: string;
  image: string;
  createdAt: string;
  updatedAt?: string;
  categoryRef?: ProductCategoryRef | null;
  brandRef?: ProductBrandRef | null;
  images?: ProductImage[];
  variants?: ProductVariant[];
}

export interface CloudinaryUploadData {
  url: string;
  publicId: string;
  provider: 'cloudinary';
  width: number;
  height: number;
  format: string;
  bytes: number;
}

export interface ProductsResponse {
  count: number;
  data: Product[];
}

export interface ProductDetailResponse {
  data: Product;
}

export interface CategoriesResponse {
  count: number;
  data: Category[];
}

export interface BrandsResponse {
  count: number;
  data: Brand[];
}

export interface UploadImageResponse {
  message: string;
  data: CloudinaryUploadData;
}

export interface UploadImagesResponse {
  message: string;
  count: number;
  data: CloudinaryUploadData[];
}
