'use client';

import { MessageSquare, Share2 } from 'lucide-react';
import { MerchantOrder } from './types';

interface MerchantOrderHeaderProps {
  order: MerchantOrder;
  cancelling: boolean;
  onShareLine: () => void;
  onOpenChat: () => void;
  onCancelOrder: () => void;
}

export function StatusBadge({ status }: { status: string }) {
  const map: Record<string, string> = {
    PENDING: 'sp-badge sp-badge-pending',
    ACCEPTED: 'sp-badge sp-badge-accepted',
    PICKED_UP: 'sp-badge sp-badge-picked',
    SHIPPING: 'sp-badge sp-badge-shipping',
    DELIVERED: 'sp-badge sp-badge-delivered',
    CANCELLED: 'sp-badge sp-badge-cancelled',
  };
  const labels: Record<string, string> = {
    PENDING: 'รอยืนยัน',
    ACCEPTED: 'รับงานแล้ว',
    PICKED_UP: 'รับพัสดุแล้ว',
    SHIPPING: 'กำลังส่ง',
    DELIVERED: 'สำเร็จ',
    CANCELLED: 'ยกเลิก',
  };
  return <span className={map[status] || 'sp-badge sp-badge-pending'}>{labels[status] || status}</span>;
}

export default function MerchantOrderHeader({
  order,
  cancelling,
  onShareLine,
  onOpenChat,
  onCancelOrder,
}: MerchantOrderHeaderProps) {
  return (
    <div className="sp-animate flex justify-between items-end mb-10 gap-4 flex-wrap">
      <div>
        <span className="sp-section-eyebrow">รายละเอียดออเดอร์</span>
        <div className="flex items-center gap-3">
          <h1 className="sp-font-display sp-text-lg font-black">{order.trackingNumber}</h1>
          <StatusBadge status={order.status} />
        </div>
        <p className="text-[var(--n-500)] text-[0.9rem] mt-1">
          สร้างเมื่อ {new Date(order.createdAt).toLocaleString('th-TH', { timeZone: 'Asia/Bangkok' })}
        </p>
      </div>
      <div className="flex gap-2.5 flex-wrap">
        <button onClick={onShareLine} className="sp-btn-primary sp-btn-line">
          <Share2 size={16} /> ส่งลิงก์ให้ลูกค้า
        </button>
        {/* [BUG-04 FIX] ปุ่มแชทเปิดหน้า messages แทนไม่ทำอะไร */}
        <button
          className="sp-btn-ghost"
          onClick={onOpenChat}
          disabled={!order.driverId}
        >
          <MessageSquare size={16} /> แชทกับคนขับ
        </button>
        {/* [BUG-04 FIX] แสดงปุ่มยกเลิกเฉพาะ PENDING และมี onClick handler */}
        {order.status === 'PENDING' && (
          <button
            className="sp-btn-danger bg-[var(--error-bg)] text-[var(--error-text)]"
            onClick={onCancelOrder}
            disabled={cancelling}
          >
            {cancelling ? 'กำลังยกเลิก...' : 'ยกเลิกออเดอร์'}
          </button>
        )}
      </div>
    </div>
  );
}
