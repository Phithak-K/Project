'use client';

import { Edit3, MapPin, User } from 'lucide-react';
import OrderMap from '@/components/OrderMap';
import { MerchantOrder, STATUS_FLOW } from './types';

interface MerchantOrderTimelineAndDetailsProps {
  order: MerchantOrder;
  currentStepIndex: number;
  onOpenEditModal: () => void;
}

function StatusLabel({ status }: { status: string }) {
  const labels: Record<string, string> = {
    PENDING: 'รอระบบส่งงานให้คนขับ',
    ACCEPTED: 'คนขับยอมรับงานแล้ว',
    PICKED_UP: 'พัสดุถูกรับโดยคนขับ',
    SHIPPING: 'พัสดุอยู่ในระหว่างการจัดส่ง',
    DELIVERED: 'พัสดุถึงมือผู้รับเรียบร้อย',
  };
  return <span>{labels[status] || status}</span>;
}

export default function MerchantOrderTimelineAndDetails({
  order,
  currentStepIndex,
  onOpenEditModal,
}: MerchantOrderTimelineAndDetailsProps) {
  return (
    <div className="sp-stagger">
      {/* Timeline Row */}
      <div className="sp-card mb-6">
        <h3 className="sp-caps text-[var(--n-400)] mb-6">สถานะการขนส่ง</h3>
        <div className="sp-timeline pl-2">
          {STATUS_FLOW.map((status, index) => {
            const isDone = index <= currentStepIndex;
            const isNow = index === currentStepIndex;
            return (
              <div key={status} className={`sp-timeline-item mb-6 ${isDone ? 'opacity-100' : 'opacity-40'}`}>
                <div className={`sp-timeline-dot ${isNow ? 'sp-timeline-dot-active' : ''} ${isDone ? 'bg-[var(--brand-500)]' : 'bg-[var(--n-200)]'}`} />
                <div>
                  <p className="font-bold text-[var(--n-900)] text-[0.95rem]"><StatusLabel status={status} /></p>
                  {isNow && <p className="text-xs text-[var(--brand-600)] mt-0.5">กำลังดำเนินการในขั้นตอนนี้</p>}
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Details Table */}
      <div className="sp-card">
        <div className="flex justify-between items-center mb-5">
          <h3 className="sp-caps text-[var(--n-400)] m-0">ข้อมูลการจัดส่ง</h3>
          {(order.status === 'PENDING' || order.status === 'ACCEPTED') && (
            <button
              onClick={onOpenEditModal}
              className="sp-btn-ghost text-xs py-1.5 px-2.5 flex items-center gap-1.5"
            >
              <Edit3 size={14} /> แก้ไขข้อมูล
            </button>
          )}
        </div>
        <div className="sp-split-2">
          <div className="flex gap-3">
            <User size={18} className="text-[var(--n-300)] mt-0.5" />
            <div>
              <p className="sp-caps text-[var(--n-400)] text-[0.7rem]">ผู้รับ</p>
              <p className="font-bold">{order.receiverName}</p>
              <p className="text-sm text-[var(--n-600)]">{order.receiverPhone}</p>
            </div>
          </div>
          <div className="flex gap-3">
            <MapPin size={18} className="text-[var(--n-300)] mt-0.5" />
            <div>
              <p className="sp-caps text-[var(--n-400)] text-[0.7rem]">ที่อยู่</p>
              <p className="text-sm text-[var(--n-700)] leading-normal">{order.address}</p>
            </div>
          </div>
        </div>
        {order.productDetail && (
          <div className="mt-4 pt-4 border-t border-[var(--n-100)]">
            <p className="sp-caps text-[var(--n-400)] text-[0.7rem]">รายละเอียด / หมายเหตุสินค้า</p>
            <p className="text-sm text-[var(--n-700)] mt-1 whitespace-pre-wrap">{order.productDetail}</p>
          </div>
        )}
      </div>

      {/* Map Card */}
      {order.status !== 'PENDING' && order.status !== 'CANCELLED' && (
        <div className="sp-card p-0 overflow-hidden">
          <OrderMap
            lat={order.lat || 13.7563}
            lng={order.lng || 100.5018}
            label={order.receiverName || 'ที่อยู่จัดส่ง'}
            orderId={order.id}
            height="260px"
          />
        </div>
      )}
    </div>
  );
}
