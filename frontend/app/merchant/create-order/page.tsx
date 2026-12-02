'use client';

import { useState, useEffect, useCallback } from 'react';
import { useRouter } from 'next/navigation';
import { handleLogout as clearSession } from '@/lib/auth';
import { ArrowLeft } from 'lucide-react';
import toast from 'react-hot-toast';
import {
  emptyItem,
  OrderFormData,
  OrderItem,
  Product,
  WeatherData,
} from './_components/types';
import OrderItemsSection from './_components/OrderItemsSection';
import ReceiverInfoSection from './_components/ReceiverInfoSection';
import OrderSummarySection from './_components/OrderSummarySection';

export default function CreateOrderPage() {
  const router = useRouter();
  const [loading, setLoading] = useState(false);
  const [weatherChecking, setWeatherChecking] = useState(false);
  const [weatherData, setWeatherData] = useState<WeatherData | null>(null);
  const [products, setProducts] = useState<Product[]>([]);
  const [items, setItems] = useState<OrderItem[]>([emptyItem()]);

  const [formData, setFormData] = useState<OrderFormData>({
    receiverName: '',
    receiverPhone: '',
    address: '',
    city: '',
    lat: '',
    lng: '',
    hasInsurance: false,
  });

  const fetchCatalog = useCallback(async () => {
    try {
      const res = await fetch('/api/proxy/products/my');
      if (res.status === 401) {
        await clearSession();
        window.location.replace('/login');
        return;
      }
      if (res.ok) setProducts((await res.json()) as Product[]);
    } catch (e) { console.warn('Failed to load catalog (optional)', e); }
  }, []);

  useEffect(() => {
    let cancelled = false;
    const load = async () => {
      if (!cancelled) {
        await fetchCatalog();
      }
    };
    void load();
    return () => {
      cancelled = true;
    };
  }, [fetchCatalog]);

  // ── Item Management ──
  const addItem = () => setItems(prev => [...prev, emptyItem()]);

  const removeItem = (idx: number) => {
    if (items.length === 1) return;
    setItems(prev => prev.filter((_, i) => i !== idx));
  };

  const updateItem = (idx: number, field: keyof OrderItem, value: string | number | boolean) => {
    setItems(prev => prev.map((item, i) => {
      if (i !== idx) return item;
      // ✅ อนุญาตให้ quantity/unitPrice ว่างชั่วคราวขณะพิมพ์ ไม่บังคับเด้งกลับเป็น 1
      return { ...item, [field]: value };
    }));
  };

  // ── Summary ──
  // ✅ ป้องกัน NaN เมื่อช่องว่าง โดยใช้ Number() || 0 แทนการคูณตรงๆ
  const itemsTotal = items.reduce((sum, item) => sum + ((Number(item.unitPrice) || 0) * (Number(item.quantity) || 0)), 0);
  const surgeAmount = weatherData?.surge || 0;
  const insuranceFee = formData.hasInsurance ? 50 : 0;
  const grandTotal = itemsTotal + surgeAmount + insuranceFee;

  // ── Weather Check ──
  const checkWeather = async () => {
    if (!formData.city) return toast.error('กรุณาระบุเมือง/จังหวัดก่อน');
    setWeatherChecking(true);
    try {
      const res = await fetch(`/api/proxy/weather/${encodeURIComponent(formData.city.trim())}`);
      if (!res.ok) throw new Error('weather proxy err');
      const data = (await res.json()) as { weather?: Array<{ main: string }> };
      if (data.weather?.[0]) {
        const main = data.weather[0].main;
        const isRainy = ['Rain', 'Thunderstorm', 'Drizzle'].includes(main);
        const surge = isRainy ? itemsTotal * 0.20 : 0;
        let eta = 30;
        if (formData.lat && formData.lng) {
          const dist = Math.sqrt(Math.pow(parseFloat(formData.lat) - 13.75, 2) + Math.pow(parseFloat(formData.lng) - 100.5, 2)) * 111;
          eta = Math.ceil(dist * 2) + 10 + (isRainy ? 15 : 0);
        }
        setWeatherData({ main, surge, eta });
      }
    } catch { toast.error('ไม่สามารถดึงข้อมูลสภาพอากาศได้'); }
    finally { setWeatherChecking(false); }
  };

  // ── Submit ──
  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    const invalidItems = items.filter(i => !i.productName.trim() || (Number(i.unitPrice) || 0) <= 0 || (Number(i.quantity) || 0) <= 0);
    if (invalidItems.length > 0) { toast.error('กรุณากรอกชื่อสินค้า จำนวน และราคาให้ครบทุกรายการ'); return; }

    setLoading(true);
    try {
      const res = await fetch('/api/proxy/orders', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          items: items.map(i => ({
            productName: i.productName,
            quantity: Number(i.quantity) || 1,   // ✅ แปลงเป็นตัวเลขก่อนส่ง API รองรับทศนิยม
            unitPrice: Number(i.unitPrice) || 0,
            note: i.note || undefined,
            productId: i.productId || undefined,
          })),
          receiverName: formData.receiverName,
          receiverPhone: formData.receiverPhone,
          address: formData.address,
          city: formData.city,
          lat: formData.lat ? parseFloat(formData.lat) : undefined,
          lng: formData.lng ? parseFloat(formData.lng) : undefined,
          hasInsurance: formData.hasInsurance,
        })
      });

      if (res.status === 401) {
        await clearSession();
        window.location.replace('/login');
      } else if (res.ok) {
        toast.success('สร้างออเดอร์สำเร็จ!', { duration: 3000 });
        router.push('/'); // กลับไปหน้า Dashboard ที่มีรายการออเดอร์
      } else {
        const err = (await res.json()) as { message?: string };
        toast.error(err.message || 'เกิดข้อผิดพลาดในการสร้างออเดอร์');
      }
    } catch { toast.error('Network Error'); }
    finally { setLoading(false); }
  };

  return (
    <div className="sp-page">
      <nav className="sp-nav bg-white border-b border-[var(--n-200)] sticky top-0 z-10">
        <button onClick={() => router.back()} className="sp-link-muted flex items-center gap-2 bg-transparent border-none text-sm cursor-pointer text-[var(--n-500)]">
          <ArrowLeft size={16} /> ย้อนกลับ
        </button>
        <span className="sp-logo">Store<span className="sp-logo-accent">Portal</span></span>
        <div className="w-20" />
      </nav>

      <main className="max-w-[860px] mx-auto py-10 px-6">
        <div className="sp-animate mb-10">
          <span className="sp-section-eyebrow">Store Portal</span>
          <h1 className="sp-font-display sp-text-lg font-black">สร้างออเดอร์จัดส่ง</h1>
          <p className="text-[var(--n-500)] mt-1">เพิ่มรายการสินค้าและข้อมูลผู้รับพัสดุ</p>
        </div>

        <form onSubmit={handleSubmit} className="sp-stagger">
          {/* ── Section 1: รายการสินค้า (Multi-item) ── */}
          <OrderItemsSection
            items={items}
            products={products}
            onAddItem={addItem}
            onRemoveItem={removeItem}
            onUpdateItem={updateItem}
            onSetItems={setItems}
          />

          {/* ── Section 2: ข้อมูลผู้รับ ── */}
          <ReceiverInfoSection
            formData={formData}
            weatherChecking={weatherChecking}
            onChangeForm={setFormData}
            onCheckWeather={checkWeather}
          />

          {/* ── Section 3: Summary ── */}
          <OrderSummarySection
            items={items}
            formData={formData}
            weatherData={weatherData}
            surgeAmount={surgeAmount}
            grandTotal={grandTotal}
            onChangeForm={setFormData}
          />

          <button id="btn-submit-order" type="submit" disabled={loading} className="sp-btn-touch sp-btn-touch-full">
            {loading ? <span className="sp-spinner" /> : <>ยืนยันและสร้างออเดอร์</>}
          </button>
        </form>
      </main>
    </div>
  );
}
