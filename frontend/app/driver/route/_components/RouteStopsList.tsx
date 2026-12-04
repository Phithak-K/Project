'use client';

import Link from 'next/link';
import { Clock, MapPin, Navigation, Phone } from 'lucide-react';
import { OptimizedStopItem } from './types';

interface RouteStopsListProps {
  totalStops: number;
  stops: OptimizedStopItem[];
  onOpenSingleStop: (stop: OptimizedStopItem) => void;
}

export default function RouteStopsList({
  totalStops,
  stops,
  onOpenSingleStop,
}: RouteStopsListProps) {
  return (
    <div>
      <div className="flex items-center justify-between mb-4">
        <h3 className="sp-font-display text-lg font-bold text-[var(--n-900)]">
          ลำดับจุดจัดส่งตามแผน ({totalStops} จุด)
        </h3>
        <span className="text-xs text-[var(--n-500)]">เรียงลำดับใกล้ที่สุดไปไกลที่สุด</span>
      </div>

      <div className="space-y-3">
        {stops.map((stop) => (
          <div
            key={stop.orderId}
            className="sp-card p-4 rounded-xl border border-[var(--n-200)] hover:border-[var(--brand-400)] transition-all bg-[var(--n-50)]"
          >
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-start gap-3">
                {/* Step Badge */}
                <div className="w-9 h-9 rounded-full bg-[var(--brand-500)] text-white font-black text-sm flex items-center justify-center shrink-0 shadow-sm mt-0.5">
                  {stop.step}
                </div>

                <div>
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="font-extrabold text-base text-[var(--n-900)]">
                      {stop.receiverName}
                    </span>
                    <span className="sp-mono text-[11px] font-bold text-[var(--brand-600)] bg-[var(--brand-50)] px-2 py-0.5 rounded">
                      {stop.trackingNumber}
                    </span>
                    <span className="text-[10px] font-bold uppercase px-2 py-0.5 rounded bg-[var(--n-200)] text-[var(--n-700)]">
                      {stop.status}
                    </span>
                  </div>

                  <p className="text-xs text-[var(--n-600)] mt-1.5 flex items-start gap-1">
                    <MapPin size={13} className="text-[var(--n-400)] shrink-0 mt-0.5" />
                    <span>{stop.address}</span>
                  </p>

                  {/* Leg Distance & Estimated Minutes */}
                  <div className="flex items-center gap-3 mt-2 text-xs font-semibold">
                    <span className="text-[var(--brand-600)] flex items-center gap-1">
                      <Navigation size={12} /> +{stop.legDistanceKm} กม.
                    </span>
                    <span className="text-[var(--n-500)] flex items-center gap-1">
                      <Clock size={12} /> ~{stop.estimatedMinutesFromPrev} นาที
                    </span>
                    {stop.receiverPhone && (
                      <a
                        href={`tel:${stop.receiverPhone}`}
                        className="text-[var(--success-text)] hover:opacity-80 flex items-center gap-1"
                      >
                        <Phone size={12} /> {stop.receiverPhone}
                      </a>
                    )}
                  </div>
                </div>
              </div>

              {/* Stop Action Buttons */}
              <div className="flex flex-col gap-1.5 shrink-0">
                <button
                  onClick={() => onOpenSingleStop(stop)}
                  title="เปิดนำทางเฉพาะจุดนี้"
                  className="sp-btn-ghost text-xs px-2.5 py-1.5 rounded-lg border border-[var(--n-200)] hover:bg-[var(--n-200)] flex items-center gap-1 text-[var(--n-700)] font-semibold"
                >
                  <Navigation size={12} /> นำทางจุดนี้
                </button>
                <Link
                  href={`/driver/orders/${stop.orderId}`}
                  className="sp-btn-ghost text-xs px-2.5 py-1.5 rounded-lg border border-[var(--n-200)] hover:bg-[var(--n-200)] flex items-center justify-center text-[var(--brand-600)] font-bold text-center no-underline"
                >
                  ดูออเดอร์
                </Link>
              </div>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
