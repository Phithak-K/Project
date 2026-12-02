'use client';

import { Radio, Square } from 'lucide-react';
import { GpsStatus, getStatusTitle } from './types';

interface DriverGpsStatusPanelProps {
  status: string;
  gpsStatus: GpsStatus;
  isTracking: boolean;
  isSimulating: boolean;
  onStartRealGPS: () => void;
  onStartSimulator: () => void;
  onStopTracking: () => void;
}

// สีสัญญาณ GPS ตาม State
const GPS_BORDER_CLASS: Record<GpsStatus, string> = {
  idle: 'border-[var(--n-600)]/40',
  active: 'border-[#22c55e]/40',
  simulating: 'border-[#f59e0b]/40',
  error: 'border-[#ef4444]/40',
};
const GPS_PULSE_CLASS: Record<GpsStatus, string> = {
  idle: 'bg-[var(--n-600)]',
  active: 'bg-[#22c55e] shadow-[0_0_0_4px_rgba(34,197,94,0.3)] animate-pulse',
  simulating: 'bg-[#f59e0b] shadow-[0_0_0_4px_rgba(245,158,11,0.3)] animate-pulse',
  error: 'bg-[#ef4444]',
};
const GPS_TEXT_CLASS: Record<GpsStatus, string> = {
  idle: 'text-[var(--n-600)]',
  active: 'text-[#22c55e]',
  simulating: 'text-[#f59e0b]',
  error: 'text-[#ef4444]',
};
const GPS_LABEL: Record<GpsStatus, string> = {
  idle: 'GPS ยังไม่ทำงาน',
  active: 'กำลังส่งพิกัดสดๆ',
  simulating: 'โหมดจำลองเส้นทาง',
  error: 'GPS เกิดข้อผิดพลาด',
};

export default function DriverGpsStatusPanel({
  status,
  gpsStatus,
  isTracking,
  isSimulating,
  onStartRealGPS,
  onStartSimulator,
  onStopTracking,
}: DriverGpsStatusPanelProps) {
  return (
    <>
      {/* Status Hero */}
      <div className="sp-card sp-animate mb-6 text-center bg-[var(--n-50)] border border-[var(--n-200)]">
        <span className="sp-caps text-[var(--brand-600)] font-black">{status}</span>
        <h1 className="sp-font-display text-2xl text-[var(--n-900)] mt-2">
          {getStatusTitle(status)}
        </h1>
      </div>

      {/* Guidance Banner เมื่อยังไม่ได้กดรับพัสดุจากร้าน */}
      {status === 'ACCEPTED' && (
        <div className="sp-card sp-animate" style={{ marginBottom: '1.5rem', border: '1px dashed var(--brand-400)', background: 'var(--brand-50)', textAlign: 'center', padding: '1rem' }}>
          <p style={{ fontSize: '0.875rem', color: 'var(--brand-700)', fontWeight: 600, margin: 0 }}>
            📦 กรุณากดยืนยันการรับพัสดุจากร้านค้าด้านล่าง เพื่อเปิดใช้งานระบบนำทาง GPS และโหมด Demo
          </p>
        </div>
      )}

      {/* ─── GPS Tracking Panel (แสดงเมื่อยืนยันรับพัสดุแล้ว: PICKED_UP หรือ SHIPPING) ─── */}
      {(status === 'SHIPPING' || status === 'PICKED_UP') && (
        <div className={`sp-card sp-animate mb-6 border ${GPS_BORDER_CLASS[gpsStatus]}`}>
          <div className="flex justify-between items-center mb-4">
            <div className="flex items-center gap-2">
              {/* Pulse indicator */}
              <div className={`w-2.5 h-2.5 rounded-full ${GPS_PULSE_CLASS[gpsStatus]}`} />
              <span className="font-bold text-[var(--n-800)] text-sm">
                Real-time GPS
              </span>
            </div>
            <span className={`text-[0.7rem] font-semibold ${GPS_TEXT_CLASS[gpsStatus]}`}>
              {GPS_LABEL[gpsStatus]}
            </span>
          </div>

          <div className="grid grid-cols-2 gap-2.5">
            {/* ปุ่ม GPS จริง */}
            {!isTracking ? (
              <button
                onClick={onStartRealGPS}
                className="sp-btn-brand p-2.5 text-xs flex items-center justify-center gap-1.5"
              >
                <Radio size={14} /> ส่ง GPS จริง
              </button>
            ) : (
              <button
                onClick={onStopTracking}
                className="p-2.5 text-xs bg-[var(--n-200)] text-[var(--n-800)] border border-[var(--n-700)] rounded-lg cursor-pointer flex items-center justify-center gap-1.5"
              >
                <Square size={14} /> หยุดส่งพิกัด
              </button>
            )}

            {/* ปุ่ม Simulator (สำหรับ Demo) */}
            {!isSimulating ? (
              <button
                onClick={onStartSimulator}
                disabled={isTracking && !isSimulating}
                className={`p-2.5 text-xs bg-[oklch(30%_0.06_42)] text-[#f59e0b] border border-[oklch(40%_0.08_42)] rounded-lg flex items-center justify-center gap-1.5 ${isTracking && !isSimulating ? 'cursor-not-allowed opacity-50' : 'cursor-pointer opacity-100'}`}
              >
                🚛 โหมด Demo
              </button>
            ) : (
              <button
                onClick={onStopTracking}
                className="p-2.5 text-xs bg-[oklch(25%_0.05_42)] text-[#f59e0b] border border-[oklch(35%_0.07_42)] rounded-lg cursor-pointer flex items-center justify-center gap-1.5"
              >
                <Square size={14} /> หยุด Demo
              </button>
            )}
          </div>

          <p className="text-[0.65rem] text-[var(--n-700)] mt-2.5 text-center">
            &quot;ส่ง GPS จริง&quot; ใช้สัญญาณจากมือถือ · &quot;โหมด Demo&quot; จำลองเส้นทางให้ดูบนหน้าติดตาม
          </p>
        </div>
      )}
    </>
  );
}
