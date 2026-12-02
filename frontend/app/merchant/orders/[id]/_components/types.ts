export const STATUS_FLOW = [
  'PENDING',
  'ACCEPTED',
  'PICKED_UP',
  'SHIPPING',
  'DELIVERED',
] as const;

export interface MerchantOrderDriver {
  name?: string | null;
  vehiclePlate?: string | null;
}

export interface MerchantOrder {
  id: number;
  trackingNumber: string;
  status: string;
  createdAt: string;
  receiverName: string;
  receiverPhone: string;
  address: string;
  productDetail?: string | null;
  lat?: number | null;
  lng?: number | null;
  price: number | string;
  totalPrice?: number | string | null;
  hasInsurance?: boolean;
  driverId?: number | null;
  driver?: MerchantOrderDriver | null;
}

export interface EditCustomerForm {
  receiverName: string;
  receiverPhone: string;
  address: string;
  productDetail: string;
}

export interface MerchantModalConfig {
  isOpen: boolean;
  type: 'confirm' | 'danger' | 'prompt';
  title: string;
  message: string;
  onConfirm: (val?: string) => void;
}
