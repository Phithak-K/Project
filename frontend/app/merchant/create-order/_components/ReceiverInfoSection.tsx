'use client';

import { User } from 'lucide-react';
import toast from 'react-hot-toast';
import { OrderFormData } from './types';

interface ReceiverInfoSectionProps {
  formData: OrderFormData;
  weatherChecking: boolean;
  onChangeForm: React.Dispatch<React.SetStateAction<OrderFormData>>;
  onCheckWeather: () => void;
}

export default function ReceiverInfoSection({
  formData,
  weatherChecking,
  onChangeForm,
  onCheckWeather,
}: ReceiverInfoSectionProps) {
  return (
    <div className="sp-card mb-6 bg-white">
      <h3 className="sp-caps text-[var(--n-400)] mb-5 flex items-center gap-2">
        <User size={14} /> ข้อมูลผู้รับ
      </h3>
      <div className="grid grid-cols-2 gap-4 mb-4">
        <div className="sp-field">
          <label className="sp-label">ชื่อผู้รับ</label>
          <input
            type="text"
            required
            value={formData.receiverName}
            onChange={e => onChangeForm({ ...formData, receiverName: e.target.value })}
            className="sp-input"
            placeholder="ชื่อ-นามสกุล"
          />
        </div>
        <div className="sp-field">
          <label className="sp-label">เบอร์โทรศัพท์</label>
          <input
            type="tel"
            required
            value={formData.receiverPhone}
            onChange={e => onChangeForm({ ...formData, receiverPhone: e.target.value })}
            className="sp-input"
            placeholder="08XXXXXXXX"
          />
        </div>
      </div>
      <div className="sp-field mb-4">
        <label className="sp-label">เมือง / จังหวัด</label>
        <input
          type="text"
          required
          value={formData.city}
          onChange={e => onChangeForm({ ...formData, city: e.target.value })}
          className="sp-input"
          placeholder="เช่น Bangkok, Chiang Mai"
        />
      </div>
      <div className="sp-field mb-4">
        <label className="sp-label">ที่อยู่จัดส่ง</label>
        <div className="relative">
          <textarea
            required
            rows={3}
            value={formData.address}
            onChange={e => onChangeForm({ ...formData, address: e.target.value })}
            className="sp-input resize-none"
            placeholder="เลขที่บ้าน, ถนน, แขวง, เขต, จังหวัด"
          />
          <button
            type="button"
            onClick={onCheckWeather}
            disabled={weatherChecking}
            className="sp-btn-ghost absolute right-3 bottom-3 py-1 px-2.5 text-[0.7rem]"
          >
            {weatherChecking ? 'กำลังเช็ค...' : 'เช็คสภาพอากาศ'}
          </button>
        </div>
      </div>
      <div className="sp-field mb-4">
        <label className="sp-label">ดึงพิกัดอัตโนมัติ (Google Maps / LINE)</label>
        <input
          type="text"
          placeholder="วางลิงก์ Location ที่ลูกค้าส่งมาที่นี่..."
          className="sp-input"
          onChange={(e) => {
            const link = e.target.value;
            if (!link) return;
            const match = link.match(/@?(-?\d+\.\d+),(-?\d+\.\d+)/) || link.match(/q=(-?\d+\.\d+),(-?\d+\.\d+)/);
            if (match) {
              onChangeForm({ ...formData, lat: match[1], lng: match[2] });
              e.target.value = '';
              toast.success('ดึงพิกัดสำเร็จ!', { icon: '📍' });
            }
          }}
        />
      </div>
      <div className="grid grid-cols-2 gap-4">
        <div className="sp-field">
          <label className="sp-label">Latitude (ไม่บังคับ)</label>
          <input
            type="number"
            step="any"
            value={formData.lat}
            onChange={e => onChangeForm({ ...formData, lat: e.target.value })}
            className="sp-input"
            placeholder="13.75..."
          />
        </div>
        <div className="sp-field">
          <label className="sp-label">Longitude (ไม่บังคับ)</label>
          <input
            type="number"
            step="any"
            value={formData.lng}
            onChange={e => onChangeForm({ ...formData, lng: e.target.value })}
            className="sp-input"
            placeholder="100.5..."
          />
        </div>
      </div>
    </div>
  );
}
