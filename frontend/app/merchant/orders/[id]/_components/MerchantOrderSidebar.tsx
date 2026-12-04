'use client';

import { Clock, Download, Shield, Truck } from 'lucide-react';
import { MerchantOrder } from './types';

interface MerchantOrderSidebarProps {
  order: MerchantOrder;
  onDownloadPdf: () => void;
}

export default function MerchantOrderSidebar({
  order,
  onDownloadPdf,
}: MerchantOrderSidebarProps) {
  return (
    <aside className="sp-stagger [animation-delay:100ms]">
      {/* Price Card */}
      <div className="sp-card mb-6 bg-[var(--brand-50)]">
        <h3 className="sp-caps text-[var(--n-600)] mb-5">สรุปยอดชำระ</h3>
        <div className="flex flex-col gap-3">
          <div className="flex justify-between text-[0.9rem]">
            <span className="text-[var(--n-500)]">ยอดสินค้า</span>
            <span className="text-[var(--n-900)]">฿{Number(order.price || 0).toLocaleString()}</span>
          </div>
          {order.hasInsurance && (
            <div className="flex justify-between text-[0.9rem]">
              <span className="text-[oklch(60%_0.15_270)] flex items-center gap-1.5">
                <Shield size={14} /> ประกันสินค้า
              </span>
              <span className="text-[var(--n-900)]">+ ฿50</span>
            </div>
          )}
          <div className="h-px bg-[var(--n-200)] my-2" />
          <div className="flex justify-between items-baseline">
            <span className="sp-caps text-[var(--n-500)]">รวมสุทธิ</span>
            <span className="sp-stat-number text-[2rem] text-[var(--n-900)]">
              ฿{Number(order.totalPrice || order.price).toLocaleString()}
            </span>
          </div>
          <button
            onClick={onDownloadPdf}
            className="sp-btn-ghost w-full mt-4 bg-white"
          >
            <Download size={16} /> ดาวน์โหลดใบส่งของ (PDF)
          </button>
        </div>
      </div>

      {/* Driver Card */}
      {order.driver ? (
        <div className="sp-card">
          <h3 className="sp-caps text-[var(--n-400)] mb-5">คนขับที่รับงาน</h3>
          <div className="flex items-center gap-4">
            <div className="w-10 h-10 rounded-full bg-[var(--n-100)] flex items-center justify-center text-[var(--n-400)]">
              <Truck size={20} />
            </div>
            <div>
              <p className="font-bold">{order.driver.name}</p>
              <p className="text-xs text-[var(--n-400)]">{order.driver.vehiclePlate || 'ทะเบียน xxxx'}</p>
            </div>
          </div>
        </div>
      ) : (
        <div className="sp-card border border-dashed border-[var(--n-200)] bg-[var(--n-50)]">
          <div className="flex items-center gap-4">
            <Clock size={20} className="sp-spinner text-[var(--brand-500)]" />
            <div>
              <p className="font-bold text-[var(--n-500)]">กำลังจับคู่คนขับ</p>
              <p className="text-xs text-[var(--n-400)]">โปรดรอสักครู่ ระบบกำลังกระจายงาน</p>
            </div>
          </div>
        </div>
      )}
    </aside>
  );
}
