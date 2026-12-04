'use client';

import { ExternalLink, TrendingDown } from 'lucide-react';
import { RouteOptimizationResponse } from './types';

interface RouteSummaryMetricsProps {
  data: RouteOptimizationResponse;
  onOpenGoogleMaps: () => void;
}

export default function RouteSummaryMetrics({
  data,
  onOpenGoogleMaps,
}: RouteSummaryMetricsProps) {
  return (
    <>
      {/* ── Key Metrics & Savings Highlight Banner ── */}
      <div className="grid grid-cols-3 gap-3">
        <div className="sp-card p-4 rounded-xl border border-[var(--n-200)] bg-[var(--n-50)] text-center">
          <span className="text-[11px] font-bold text-[var(--n-500)] uppercase tracking-wider block">
            จำนวนจุดส่ง
          </span>
          <span className="sp-font-display text-2xl font-black text-[var(--n-900)] mt-1 block">
            {data.totalStops} <span className="text-xs font-normal text-[var(--n-500)]">จุด</span>
          </span>
        </div>

        <div className="sp-card p-4 rounded-xl border border-[var(--n-200)] bg-[var(--n-50)] text-center">
          <span className="text-[11px] font-bold text-[var(--n-500)] uppercase tracking-wider block">
            ระยะทางรวม
          </span>
          <span className="sp-font-display text-2xl font-black text-[var(--brand-600)] mt-1 block">
            {data.totalDistanceKm} <span className="text-xs font-normal text-[var(--n-500)]">กม.</span>
          </span>
        </div>

        <div className="sp-card p-4 rounded-xl border border-[var(--n-200)] bg-[var(--n-50)] text-center">
          <span className="text-[11px] font-bold text-[var(--n-500)] uppercase tracking-wider block">
            เวลาประมาณการ
          </span>
          <span className="sp-font-display text-2xl font-black text-[var(--n-900)] mt-1 block">
            ~{data.totalEstimatedDurationMin} <span className="text-xs font-normal text-[var(--n-500)]">นาที</span>
          </span>
        </div>
      </div>

      {/* Savings Notice Card */}
      {data.savedDistanceKm > 0 && (
        <div className="p-4 rounded-xl bg-[var(--success-bg)] border border-[var(--n-200)] text-[var(--n-900)] flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-[var(--n-50)] flex items-center justify-center shrink-0 text-[var(--success-text)]">
            <TrendingDown size={22} />
          </div>
          <div className="text-sm">
            <p className="font-extrabold text-[var(--success-text)] text-base">
              ประหยัดระยะทางได้ {data.savedDistanceKm} กม. (-{data.savingsPercentage}%)
            </p>
            <p className="text-[var(--n-700)] text-xs mt-0.5">
              เทียบกับลำดับเดิมที่ต้องวิ่ง {data.unoptimizedTotalDistanceKm} กม. (คำนวณด้วย Nearest Neighbor TSP)
            </p>
          </div>
        </div>
      )}

      {/* ── ⭐ PRIMARY CTA: เปิด Google Maps นำทางทั้งหมดในคลิกเดียว ── */}
      <div className="sp-card p-5 rounded-2xl border-2 border-[var(--brand-500)] bg-gradient-to-br from-[var(--brand-50)] to-[var(--n-50)] shadow-md">
        <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-4">
          <div>
            <div className="flex items-center gap-2">
              <span className="w-2.5 h-2.5 rounded-full bg-[var(--brand-500)] animate-pulse" />
              <span className="text-xs font-extrabold text-[var(--brand-600)] uppercase tracking-wider">
                Turn-By-Turn Full Route Navigation
              </span>
            </div>
            <h3 className="sp-font-display text-lg font-black text-[var(--n-900)] mt-1">
              นำทางจัดส่งทุกจุดต่อเนื่อง
            </h3>
            <p className="text-[var(--n-600)] text-xs mt-0.5">
              เปิดแอป Google Maps พร้อมโหลดจุดแวะ (Waypoints) ทั้ง {data.totalStops} จุดตามลำดับอัตโนมัติ
            </p>
          </div>

          <button
            onClick={onOpenGoogleMaps}
            className="sp-btn-primary px-6 py-4 rounded-xl font-black text-sm flex items-center justify-center gap-2.5 shadow-lg hover:shadow-xl transition-all cursor-pointer whitespace-nowrap"
          >
            <ExternalLink size={18} />
            เปิด Google Maps นำทางทั้งหมด
          </button>
        </div>
      </div>
    </>
  );
}
