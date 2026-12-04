export interface CustomerHistoryStats {
  totalDelivered: number;
  totalSpent: number | string;
}

export interface CustomerHistoryOrderDriver {
  name?: string | null;
  phone?: string | null;
}

export interface CustomerHistoryOrderMerchant {
  name?: string | null;
  storeName?: string | null;
}

export interface CustomerHistoryOrder {
  id: number;
  trackingNumber: string;
  updatedAt: string;
  price: number | string;
  totalPrice?: number | string | null;
  paymentMethod?: string | null;
  paymentStatus?: string | null;
  proofOfDelivery?: string | null;
  driver?: CustomerHistoryOrderDriver | null;
  merchant?: CustomerHistoryOrderMerchant | null;
}

export interface CustomerHistoryData {
  stats: CustomerHistoryStats;
  orders: CustomerHistoryOrder[];
}
