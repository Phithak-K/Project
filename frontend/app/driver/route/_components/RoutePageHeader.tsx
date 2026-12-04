'use client';

import { Navigation, RefreshCw } from 'lucide-react';
import { GpsStatus } from './types';

interface RoutePageHeaderProps {
  gpsStatus: GpsStatus;
}

export default function RoutePageHeader({ gpsStatus }: RoutePageHeaderProps) {
  return (
    <div className="mb-6">
      <div className="flex items-center justify-between flex-wrap gap-2">
        <div>
          <span className="sp-caps text-[var(--brand-500)] text-xs font-bold flex items-center gap-1">
            <Navigation size={13} /> Multi-Stop TSP Algorithm
          </span>
          <h1 className="sp-font-display text-2xl sm:text-3xl font-black text-[var(--n-900)] mt-1">
            จัดลำดับเส้นทางส่งอัตโนมัติ
          </h1>
        </div>

        {/* GPS Status Indicator Badge */}
        <div className="flex items-center gap-2">
          {gpsStatus === 'ready' && (
            <span className="sp-badge bg-[var(--success-bg)] text-[var(--success-text)] border border-[var(--n-200)] text-xs px-2.5 py-1 rounded-full flex items-center gap-1.5 font-semibold">
              <span className="w-2 h-2 rounded-full bg-[var(--success-text)] animate-ping" />
              ใช้ GPS สดของคนขับ
            </span>
          )}
          {gpsStatus === 'denied' && (
            <span className="sp-badge bg-[var(--warning-bg)] text-[var(--warning-text)] border border-[var(--n-200)] text-xs px-2.5 py-1 rounded-full flex items-center gap-1.5 font-semibold">
              พิกัดเริ่มต้น: จุดส่งแรก
            </span>
          )}
          {gpsStatus === 'acquiring' && (
            <span className="sp-badge bg-[var(--n-100)] text-[var(--n-600)] border border-[var(--n-200)] text-xs px-2.5 py-1 rounded-full flex items-center gap-1.5">
              <RefreshCw size={11} className="animate-spin" /> ค้นหา GPS...
            </span>
          )}
        </div>
      </div>
    </div>
  );
}
