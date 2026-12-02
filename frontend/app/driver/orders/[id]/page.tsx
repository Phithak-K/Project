'use client';

import { use, useState, useEffect, useCallback, useRef } from 'react';
import { useRouter } from 'next/navigation';
import { Socket } from 'socket.io-client';
import { toast } from 'react-hot-toast';
import OrderSkeleton from '@/components/OrderSkeleton';
import { getCookie } from '@/lib/cookies';
import { createAuthenticatedSocket } from '@/lib/socket';
import {
  ChatPeer,
  DriverModalConfig,
  DriverOrder,
  GpsStatus,
  PaymentTab,
} from './_components/types';
import DriverOrderHeaderNav from './_components/DriverOrderHeaderNav';
import DriverGpsStatusPanel from './_components/DriverGpsStatusPanel';
import DriverOrderInfoCards from './_components/DriverOrderInfoCards';
import DriverOrderActions from './_components/DriverOrderActions';
import DriverOrderOverlays from './_components/DriverOrderOverlays';

export default function DriverOrderWorkflowPage({ params }: { params: Promise<{ id: string }> }) {
  const router = useRouter();
  const [order, setOrder] = useState<DriverOrder | null>(null);
  const [loading, setLoading] = useState(true);
  const [modalConfig, setModalConfig] = useState<DriverModalConfig>({
    isOpen: false,
    type: 'prompt',
    title: '',
    message: '',
    placeholder: '',
    onConfirm: () => {},
  });
  const [proofImage, setProofImage] = useState<string | null>(null);
  const [updating, setUpdating] = useState(false);
  const [isChatOpen, setIsChatOpen] = useState(false);
  const [paymentTab, setPaymentTab] = useState<PaymentTab>('qr');

  // ─── Real-time GPS State ────────────────────────────────────────────────────
  const [isTracking, setIsTracking] = useState(false);
  const [isSimulating, setIsSimulating] = useState(false);
  const [gpsStatus, setGpsStatus] = useState<GpsStatus>('idle');
  const socketRef = useRef<Socket | null>(null);
  const watchIdRef = useRef<number | null>(null);
  const simulatorRef = useRef<NodeJS.Timeout | null>(null);

  const { id: orderId } = use(params);

  const fetchOrder = useCallback(async () => {
    const role = getCookie('role');
    if (!role || role !== 'Driver') { router.push('/login'); return; }
    try {
      const res = await fetch(`/api/proxy/orders/${orderId}`);
      if (res.ok) setOrder((await res.json()) as DriverOrder);
      else        router.push('/driver/radar');
    } catch { console.warn('Error fetching order'); }
    finally { setLoading(false); }
  }, [orderId, router]);

  // ─── หยุดติดตาม GPS ───────────────────────────────────────────────────────────
  const stopTracking = useCallback(() => {
    if (watchIdRef.current !== null) {
      navigator.geolocation.clearWatch(watchIdRef.current);
      watchIdRef.current = null;
    }
    if (simulatorRef.current) {
      clearInterval(simulatorRef.current);
      simulatorRef.current = null;
    }
    setIsTracking(false);
    setIsSimulating(false);
    setGpsStatus('idle');
  }, []);

  // ─── เชื่อมต่อ Socket.io เมื่อโหลดหน้า ──────────────────────────────────────
  useEffect(() => {
    let socket: Socket | null = null;
    let cancelled = false;

    const init = async () => {
      await fetchOrder();
      if (cancelled) return;
      socket = await createAuthenticatedSocket();
      if (socket && !cancelled) {
        socketRef.current = socket;
        socket.emit('join_order', { orderId: Number(orderId) });
        // [RT-03 FIX] Update status locally instead of full refetch
        socket.on('order_status_update', ({ status }: { status: string }) => {
          setOrder((prev) => (prev ? { ...prev, status } : prev));
        });
      } else if (socket && cancelled) {
        socket.disconnect();
      }
    };

    void init();

    return () => {
      cancelled = true;
      stopTracking();
      if (socket) socket.disconnect();
      socketRef.current = null;
    };
  }, [orderId, fetchOrder, stopTracking]);

  // ─── ส่งพิกัดผ่าน Socket.io ─────────────────────────────────────────────────
  const emitLocation = useCallback((lat: number, lng: number, heading?: number) => {
    if (!socketRef.current) return;
    socketRef.current.emit('update_location', {
      orderId: Number(orderId),
      lat,
      lng,
      heading,
    });
  }, [orderId]);

  // ─── เริ่มติดตาม GPS จริง ─────────────────────────────────────────────────────
  const startRealGPS = useCallback(() => {
    if (!order) return;

    if (order.status === 'ACCEPTED') {
      toast.error('กรุณากดยืนยันการรับพัสดุก่อนเริ่มแชร์ตำแหน่ง');
      return;
    }

    if (!navigator.geolocation) {
      toast.error('เบราว์เซอร์นี้ไม่รองรับ GPS');
      setGpsStatus('error');
      return;
    }

    setIsTracking(true);
    setGpsStatus('active');
    toast.success('เริ่มส่งพิกัด GPS แบบสดแล้ว', { icon: '📍' });

    watchIdRef.current = navigator.geolocation.watchPosition(
      (pos) => {
        const { latitude, longitude, heading } = pos.coords;
        emitLocation(latitude, longitude, heading ?? undefined);
      },
      (err) => {
        const gpsMessages: Record<number, string> = {
          1: 'กรุณาอนุญาตให้เว็บไซต์เข้าถึงตำแหน่ง หรือใช้โหมด Demo',
          2: 'ไม่พบสัญญาณ GPS กรุณาลองในพื้นที่เปิดหรือใช้โหมด Demo',
          3: 'GPS ใช้เวลาตอบสนองนานเกินไป กรุณาลองใหม่หรือใช้โหมด Demo',
        };
        toast.error(gpsMessages[err.code] || 'ไม่สามารถเข้าถึง GPS ได้ กรุณาใช้โหมด Demo');
        setGpsStatus('error');
        setIsTracking(false);
      },
      {
        enableHighAccuracy: true,
        timeout: 10000,
        maximumAge: 0,
      }
    );
  }, [order, emitLocation]);

  // ─── โหมดจำลองการขับรถ (Simulator) สำหรับ Demo ──────────────────────────────
  // ขยับพิกัดจาก กรุงเทพ (ร้านค้า) → ปทุมธานี (ลูกค้า) ทีละนิดทุกๆ 1.5 วินาที
  const startSimulator = useCallback(async () => {
    if (!order) return;

    if (order.status === 'ACCEPTED') {
      toast.error('กรุณากดยืนยันการรับพัสดุก่อนเริ่มจำลองการจัดส่ง');
      return;
    }

    // ถ้ายังเป็น PICKED_UP อยู่ ให้กดเริ่มการจัดส่ง (SHIPPING) อัตโนมัติ เพื่อให้สถานะใน DB สอดคล้องกับรถที่กำลังวิ่ง
    if (order.status === 'PICKED_UP') {
      try {
        const res = await fetch(`/api/proxy/orders/${orderId}/ship`, {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
        });
        if (res.ok) {
          const updated = (await res.json().catch(() => null)) as Partial<DriverOrder> | null;
          if (updated) setOrder((prev) => (prev ? { ...prev, ...updated } : prev));
        }
      } catch (e) {
        console.warn('Auto ship error:', e);
      }
    }

    // จุดเริ่มต้น: ตำแหน่งร้านค้า (หรือ Bangkok default)
    const startLat = order.merchant?.lat ?? 13.7563;
    const startLng = order.merchant?.lng ?? 100.5018;
    // จุดปลายทาง: ที่อยู่ลูกค้าจากออเดอร์ (หรือ Pathumthani default)
    const endLat   = order.lat ?? 13.9808;
    const endLng   = order.lng ?? 100.5954;

    const STEPS = 40; // จำนวนจุดบน path (40 * 1.5s ≈ 1 นาทีในการจำลอง)
    let step = 0;

    setIsSimulating(true);
    setIsTracking(true);
    setGpsStatus('simulating');
    toast.success('เริ่มโหมดจำลองเส้นทางส่งสินค้า 🚛', { duration: 3000 });

    simulatorRef.current = setInterval(() => {
      if (step >= STEPS) {
        clearInterval(simulatorRef.current!);
        simulatorRef.current = null;
        setIsSimulating(false);
        setIsTracking(false);
        setGpsStatus('idle');
        // จำลองรูปถ่ายหลักฐาน POD อัตโนมัติ เพื่อให้ผู้ใช้กด "ปิดเสร็จสิ้นงานส่ง" ได้ทันที
        setProofImage('data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=');
        toast.success('จำลองการเดินทางถึงที่หมายแล้ว! ถ่ายรูปหลักฐานพร้อมปิดงานได้เลย ✅', { duration: 4000 });
        return;
      }

      const progress = step / STEPS;
      // เพิ่ม noise เล็กน้อยเพื่อให้ดูเหมือนวิ่งบนถนนจริง
      const jitter = (Math.random() - 0.5) * 0.0004;
      const lat = startLat + (endLat - startLat) * progress + jitter;
      const lng = startLng + (endLng - startLng) * progress + jitter;

      // คำนวณหัวรถ (Heading) จากทิศทางการเคลื่อนที่
      const dLat = endLat - startLat;
      const dLng = endLng - startLng;
      const heading = (Math.atan2(dLng, dLat) * 180) / Math.PI;

      emitLocation(lat, lng, heading);
      step++;
    }, 1500);
  }, [order, orderId, emitLocation]);

  const updateStatus = async (endpoint: string, extraBody: Record<string, unknown> = {}) => {
    setUpdating(true);
    try {
      const res = await fetch(`/api/proxy/orders/${orderId}/${endpoint}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(extraBody)
      });
      if (!res.ok) {
        const err = (await res.json().catch(() => ({}))) as { message?: string | string[] };
        const message = Array.isArray(err.message) ? err.message[0] : err.message;
        toast.error(message || 'อัปเดตสถานะไม่สำเร็จ กรุณาลองใหม่');
      } else {
        const updated = (await res.json().catch(() => null)) as Partial<DriverOrder> | null;
        if (updated) {
          setOrder((prev) => (prev ? { ...prev, ...updated } : prev));
        }
        await fetchOrder();
        toast.success('อัปเดตสถานะสำเร็จ');
      }
    } catch { toast.error('เชื่อมต่อระบบไม่สำเร็จ กรุณาลองใหม่'); }
    finally { setUpdating(false); }
  };

  if (loading) {
    return (
      <div className="sp-page min-h-screen py-8 px-5">
        <div className="max-w-[480px] mx-auto pt-16">
          <OrderSkeleton />
          <OrderSkeleton />
        </div>
      </div>
    );
  }
  if (!order) return null;

  // ออเดอร์ที่ร้านค้าสร้างเองอาจไม่มีบัญชีลูกค้า (customerId = null)
  // กรณีนั้นให้คนขับคุยกับร้านค้าที่มอบหมายงานแทน
  const chatPeer: ChatPeer | null =
    order.customerId ? { role: 'Customer', id: order.customerId }
  : order.merchantId ? { role: 'Merchant', id: order.merchantId }
  : null;

  const handleReportIssue = () => {
    setModalConfig({
      isOpen: true,
      type: 'prompt',
      title: 'รายงานปัญหา',
      message: 'กรุณาระบุปัญหาที่พบเพื่อแจ้งให้ร้านค้าทราบ:',
      placeholder: 'เช่น ลูกค้าไม่อยู่, พัสดุเสียหาย',
      onConfirm: (reason?: string) => {
        if (reason) {
          toast.success('บันทึกการแจ้งปัญหาและแจ้งให้ร้านค้าทราบเรียบร้อยแล้ว');
          setTimeout(() => router.push('/driver/radar'), 1500);
        }
      },
    });
  };

  return (
    <div className="sp-page">
      <DriverOrderHeaderNav
        trackingNumber={order.trackingNumber}
        chatPeer={chatPeer}
        onBack={() => router.push('/driver/radar')}
        onOpenChat={() => setIsChatOpen(true)}
      />

      <main className="max-w-[480px] mx-auto py-8 px-5">
        <DriverGpsStatusPanel
          status={order.status}
          gpsStatus={gpsStatus}
          isTracking={isTracking}
          isSimulating={isSimulating}
          onStartRealGPS={startRealGPS}
          onStartSimulator={startSimulator}
          onStopTracking={stopTracking}
        />

        {/* Info Grid */}
        <div className="sp-stagger">
          <DriverOrderInfoCards order={order} />

          {/* Action Area */}
          <DriverOrderActions
            order={order}
            updating={updating}
            proofImage={proofImage}
            paymentTab={paymentTab}
            onSetProofImage={setProofImage}
            onSetPaymentTab={setPaymentTab}
            onUpdateStatus={updateStatus}
            onReportIssue={handleReportIssue}
          />
        </div>
      </main>

      {/* ChatBox Widget & Issue Modal */}
      <DriverOrderOverlays
        orderId={order.id}
        chatPeer={chatPeer}
        isChatOpen={isChatOpen}
        onCloseChat={() => setIsChatOpen(false)}
        modalConfig={modalConfig}
        onCloseModal={() => setModalConfig((p) => ({ ...p, isOpen: false }))}
      />
    </div>
  );
}
