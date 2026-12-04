export type GpsStatus = 'idle' | 'active' | 'simulating' | 'error';

export type PaymentTab = 'qr' | 'cash';

export interface DriverOrderMerchant {
  lat?: number | null;
  lng?: number | null;
}

export interface DriverOrder {
  id: number;
  trackingNumber: string;
  status: string;
  paymentStatus?: string;
  receiverName: string;
  receiverPhone: string;
  address: string;
  lat?: number | null;
  lng?: number | null;
  productName?: string | null;
  quantity?: number | string | null;
  price: number | string;
  totalPrice?: number | string | null;
  customerId?: number | null;
  merchantId?: number | null;
  merchant?: DriverOrderMerchant | null;
}

export interface ChatPeer {
  role: 'Customer' | 'Merchant';
  id: number;
}

export interface DriverModalConfig {
  isOpen: boolean;
  type: 'confirm' | 'danger' | 'prompt';
  title: string;
  message: string;
  placeholder?: string;
  onConfirm: (val?: string) => void;
}

export function getStatusTitle(status: string): string {
  const map: Record<string, string> = {
    ACCEPTED: 'ยืนยันตัวตนคนขับแล้ว',
    PICKED_UP: 'รับพัสดุเข้าระบบแล้ว',
    SHIPPING: 'กำลังเดินทางสู่จุดหมาย',
    DELIVERED: 'นำส่งปลายทางเรียบร้อย',
    CANCELLED: 'ออเดอร์ถูกยกเลิก',
  };
  return map[status] || status;
}
