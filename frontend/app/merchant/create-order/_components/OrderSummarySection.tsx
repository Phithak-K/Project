'use client';

import { CheckCircle, CloudRain, Shield } from 'lucide-react';
import { OrderFormData, OrderItem, WeatherData } from './types';

interface OrderSummarySectionProps {
  items: OrderItem[];
  formData: OrderFormData;
  weatherData: WeatherData | null;
  surgeAmount: number;
  grandTotal: number;
  onChangeForm: React.Dispatch<React.SetStateAction<OrderFormData>>;
}

export default function OrderSummarySection({
  items,
  formData,
  weatherData,
  surgeAmount,
  grandTotal,
  onChangeForm,
}: OrderSummarySectionProps) {
  return (
    <div className="grid grid-cols-2 gap-6 mb-10">
      <div className="sp-card flex flex-col gap-4 bg-white">
        <h3 className="sp-caps text-[var(--n-400)]">บริการเสริม</h3>
        <div className="sp-checkbox">
          <input
            type="checkbox"
            id="insure"
            checked={formData.hasInsurance}
            onChange={e => onChangeForm({ ...formData, hasInsurance: e.target.checked })}
          />
          <label htmlFor="insure" className="sp-checkbox-label flex items-center gap-2">
            <Shield size={14} className="text-[var(--brand-500)]" />
            SwiftPath Insurance (+฿50)
          </label>
        </div>
        {weatherData && (
          <div className={`p-3 rounded-lg text-[0.8rem] flex gap-2 ${weatherData.surge > 0 ? 'bg-[var(--warning-bg)] text-[var(--warning-text)]' : 'bg-[var(--success-bg)] text-[var(--success-text)]'}`}>
            {weatherData.surge > 0 ? <CloudRain size={16} /> : <CheckCircle size={16} />}
            <div>
              <span className="font-bold">{weatherData.main}</span>: {weatherData.surge > 0 ? `Surge +฿${weatherData.surge.toFixed(0)}` : 'ไม่มีค่าเพิ่ม'}
              <div className="opacity-80 text-[0.7rem]">ETA ≈ {weatherData.eta} นาที</div>
            </div>
          </div>
        )}
      </div>

      <div className="sp-card bg-[var(--n-50)]">
        <h3 className="sp-caps text-[var(--n-600)] mb-5">สรุปยอดชำระ</h3>
        <div className="flex flex-col gap-2">
          {items.map((item, idx) => (
            <div key={idx} className="flex justify-between text-[0.8rem]">
              <span className="text-[var(--n-500)]">{item.productName || `รายการ ${idx + 1}`} ×{item.quantity}</span>
              <span className="text-[var(--n-200)]">฿{((Number(item.unitPrice) || 0) * (Number(item.quantity) || 0)).toLocaleString('th-TH', { minimumFractionDigits: 2 })}</span>
            </div>
          ))}
          <div className="h-px bg-[var(--n-700)] my-1" />
          {surgeAmount > 0 && (
            <div className="flex justify-between text-[0.8rem]">
              <span className="text-[var(--n-500)]">Surge ({weatherData?.main})</span>
              <span className="text-[var(--brand-400)]">+฿{surgeAmount.toFixed(0)}</span>
            </div>
          )}
          {formData.hasInsurance && (
            <div className="flex justify-between text-[0.8rem]">
              <span className="text-[var(--n-500)]">ประกันภัย</span>
              <span className="text-[oklch(65%_0.12_270)]">+฿50</span>
            </div>
          )}
          <div className="h-px bg-[var(--n-700)] my-1" />
          <div className="flex justify-between items-baseline">
            <span className="sp-caps text-[var(--n-500)]">รวมสุทธิ</span>
            <span className="sp-font-display text-[1.75rem] font-black text-[var(--n-900)]">
              ฿{grandTotal.toLocaleString('th-TH', { minimumFractionDigits: 2 })}
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}
