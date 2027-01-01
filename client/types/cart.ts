export interface CartItem {
  id: number;
  name: string;
  category: string;
  price: number;
  stock: number;
  image: string;
  quantity: number;
  variantId?: number | null;
  variantLabel?: string;
  sku?: string | null;
  key?: string;
}
