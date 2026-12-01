'use client';

import Link from 'next/link';
import { AlertTriangle, MapPin } from 'lucide-react';
import RouteOptimizationMap from '@/components/RouteOptimizationMap';
import { RouteOptimizationResponse } from './types';

interface RouteMapSectionProps {
  data: RouteOptimizationResponse;
}

export default function RouteMapSection({ data }: RouteMapSectionProps) {
  return (
    <>
      {/* ── Interactive Route Map ── */}
      <div className="sp-card p-0 overflow-hidden rounded-2xl border border-[var(--n-200)] shadow-sm">
        <div className="p-4 bg-[var(--n-50)] border-b border-[var(--n-200)] flex items-center justify-between">
          <span className="text-xs font-extrabold text-[var(--n-800)] uppercase tracking-wider flex items-center gap-1.5">
            <MapPin size={15} className="text-[var(--brand-500)]" /> แผนที่เส้นทางจัดส่ง
          </span>
          <span className="text-[11px] text-[var(--n-500)] font-medium">
            {data.originType === 'DRIVER_GPS' ? '🟢 เริ่มจากตำแหน่งปัจจุบัน' : '📍 เริ่มจากจุดแรก'}
          </span>
        </div>
        <div className="p-2 sm:p-3">
          <RouteOptimizationMap
            origin={data.origin}
            originType={data.originType}
            stops={data.stops}
            height="340px"
          />
        </div>
      </div>

      {/* ── Unrouted Orders Warning (if any) ── */}
      {data.unroutedOrders && data.unroutedOrders.length > 0 && (
        <div className="p-4 rounded-xl bg-[var(--warning-bg)] border border-[var(--n-200)] text-[var(--n-900)]">
          <div className="flex items-center gap-2 font-bold text-sm mb-2 text-[var(--warning-text)]">
            <AlertTriangle size={18} />
            พบ {data.unroutedOrders.length} ออเดอร์ที่ยังไม่มีพิกัด GPS:
          </div>
          <div className="space-y-1.5 pl-6">
            {data.unroutedOrders.map((un, idx) => (
              <div key={idx} className="text-xs flex justify-between items-center text-[var(--n-700)]">
                <span>• <strong>{un.trackingNumber}</strong> ({un.receiverName}) — {un.address}</span>
                <Link
                  href={`/driver/orders/${un.orderId}`}
                  className="underline text-[11px] font-bold text-[var(--warning-text)] ml-2"
                >
                  ดูออเดอร์
                </Link>
              </div>
            ))}
          </div>
        </div>
      )}
    </>
  );
}
