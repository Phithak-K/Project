'use client';

import Link from 'next/link';
import { Navigation, Package } from 'lucide-react';

interface RouteEmptyStateProps {
  isLoading: boolean;
}

export default function RouteEmptyState({ isLoading }: RouteEmptyStateProps) {
  if (isLoading) {
    return (
      <div className="py-24 text-center">
        <div className="w-12 h-12 border-3 border-[var(--n-200)] border-t-[var(--brand-500)] rounded-full animate-spin mx-auto" />
        <p className="sp-caps text-[var(--n-500)] mt-4 text-sm font-bold">
          กำลังวิเคราะห์พิกัดและคำนวณเส้นทางที่สั้นที่สุด...
        </p>
      </div>
    );
  }

  return (
    <div className="sp-card text-center py-16 px-6 rounded-2xl border border-[var(--n-200)] bg-[var(--n-50)]">
      <div className="w-16 h-16 bg-[var(--brand-100)] text-[var(--brand-600)] rounded-2xl flex items-center justify-center mx-auto mb-4">
        <Package size={32} />
      </div>
      <h3 className="sp-font-display text-xl font-bold text-[var(--n-900)]">
        ยังไม่มีออเดอร์ที่ต้องจัดส่งในขณะนี้
      </h3>
      <p className="text-[var(--n-500)] text-sm max-w-[360px] mx-auto mt-2 leading-relaxed">
        เมื่อคุณกดรับงานที่มีสถานะกำลังจัดส่ง ระบบจะคำนวณลำดับจุดส่งที่ประหยัดเวลาและพลังงานมากที่สุดให้ทันที
      </p>
      <div className="mt-6 flex justify-center gap-3">
        <Link
          href="/driver/radar"
          className="sp-btn-primary px-5 py-2.5 text-sm font-bold rounded-xl flex items-center gap-2"
        >
          <Navigation size={16} /> ไปที่หน้ารับงาน (เรดาร์)
        </Link>
      </div>
    </div>
  );
}
