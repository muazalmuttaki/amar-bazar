export type OrderStatus =
  | 'pending'
  | 'confirmed'
  | 'shipped'
  | 'delivered'
  | 'cancelled';

export interface OrderItem {
  productId: number | null;
  variantId?: number | null;
  name: string;
  variantLabel?: string;
  sku?: string | null;
  price: number;
  quantity: number;
  lineTotal: number;
}

export interface OrderCustomer {
  name: string;
  phone: string;
  address: string;
  note: string;
}

export interface Order {
  id: number;
  orderNumber: string;
  customer: OrderCustomer;
  items: OrderItem[];
  subtotal: number;
  deliveryFee: number;
  total: number;
  paymentMethod: 'cash_on_delivery';
  status: OrderStatus;
  createdAt: string;
  updatedAt?: string;
}

export interface CreateOrderPayload {
  customer: OrderCustomer;
  items: Array<{
    productId: number;
    variantId?: number | null;
    quantity: number;
  }>;
}

export interface CreateOrderResponse {
  message: string;
  data: Order;
}
