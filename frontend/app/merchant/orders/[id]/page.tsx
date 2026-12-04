'use client';

import { use, useState, useEffect, useCallback } from 'react';
import { useRouter } from 'next/navigation';
import { io, Socket } from 'socket.io-client';
import { ArrowLeft } from 'lucide-react';
import { toast } from 'react-hot-toast';
import ChatBox from '@/components/ChatBox';
import PremiumModal from '@/components/PremiumModal';
import { shareTracking } from '@/lib/share';
import { getCookie } from '@/lib/cookies';
import {
  EditCustomerForm,
  MerchantModalConfig,
  MerchantOrder,
  STATUS_FLOW,
} from './_components/types';
import MerchantOrderHeader from './_components/MerchantOrderHeader';
import MerchantOrderTimelineAndDetails from './_components/MerchantOrderTimelineAndDetails';
import MerchantOrderSidebar from './_components/MerchantOrderSidebar';
import EditCustomerInfoModal from './_components/EditCustomerInfoModal';

export default function MerchantOrderDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const router = useRouter();
  const [order, setOrder] = useState<MerchantOrder | null>(null);
  const [loading, setLoading] = useState(true);
  const [cancelling, setCancelling] = useState(false);
  const [isChatOpen, setIsChatOpen] = useState(false);
  const [modalConfig, setModalConfig] = useState<MerchantModalConfig>({
    isOpen: false,
    type: 'confirm',
    title: '',
    message: '',
    onConfirm: () => {},
  });

  const [isEditModalOpen, setIsEditModalOpen] = useState(false);
  const [savingEdit, setSavingEdit] = useState(false);
  const [editForm, setEditForm] = useState<EditCustomerForm>({
    receiverName: '',
    receiverPhone: '',
    address: '',
    productDetail: '',
  });

  const openEditModal = () => {
    if (!order) return;
    setEditForm({
      receiverName: order.receiverName || '',
      receiverPhone: order.receiverPhone || '',
      address: order.address || '',
      productDetail: order.productDetail || '',
    });
    setIsEditModalOpen(true);
  };

  const SOCKET_URL = process.env.NEXT_PUBLIC_BACKEND_URL || (process.env.NODE_ENV === 'development' ? 'http://127.0.0.1:8000' : 'https://project-wi39.onrender.com');
  const { id: orderId } = use(params);

  const fetchOrder = useCallback(async () => {
    const role = getCookie('role');
    if (!role || role !== 'Merchant') { router.push('/login'); return; }
    try {
      const res = await fetch(`/api/proxy/orders/${orderId}`);
      if (res.ok) setOrder((await res.json()) as MerchantOrder);
      else        router.push('/merchant');
    } catch (err) { console.warn(err); }
    finally { setLoading(false); }
  }, [orderId, router]);

  const handleSaveCustomerInfo = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editForm.receiverName.trim()) {
      toast.error('กรุณาระบุชื่อผู้รับ');
      return;
    }
    if (!editForm.receiverPhone.trim()) {
      toast.error('กรุณาระบุเบอร์โทรศัพท์');
      return;
    }
    if (!editForm.address.trim()) {
      toast.error('กรุณาระบุที่อยู่จัดส่ง');
      return;
    }

    setSavingEdit(true);
    try {
      const res = await fetch(`/api/proxy/orders/${orderId}/customer-info`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(editForm),
      });

      if (res.ok) {
        toast.success('อัปเดตข้อมูลลูกค้าเรียบร้อยแล้ว');
        setIsEditModalOpen(false);
        await fetchOrder();
      } else {
        const errData = (await res.json().catch(() => ({}))) as { message?: string };
        toast.error(errData.message || 'ไม่สามารถอัปเดตข้อมูลได้');
      }
    } catch {
      toast.error('Network Error');
    } finally {
      setSavingEdit(false);
    }
  };

  useEffect(() => {
    let socket: Socket | null = null;
    let cancelled = false;

    const init = async () => {
      await fetchOrder();
      if (cancelled) return;

      let token = '';
      try {
        const tokenRes = await fetch('/api/auth/token');
        if (tokenRes.ok) {
          const tokenData = (await tokenRes.json()) as { token?: string };
          token = tokenData.token || '';
        }
      } catch (err) {
        console.error('Failed to fetch token for socket', err);
      }

      if (token && !cancelled) {
        socket = io(SOCKET_URL, { auth: { token: `Bearer ${token}` }, withCredentials: true });
        socket.emit('join_order', { orderId: Number(orderId) });
        socket.on('order_status_update', () => fetchOrder());
      }
    };

    void init();

    return () => {
      cancelled = true;
      if (socket) socket.disconnect();
    };
  }, [orderId, fetchOrder, SOCKET_URL]);

  if (loading) return (
    <div className="sp-page-loading">
      <span className="sp-spinner sp-spinner-lg" />
    </div>
  );

  if (!order) return null;

  const currentStepIndex = STATUS_FLOW.indexOf(order.status as (typeof STATUS_FLOW)[number]);

  const handleShareLine = async () => {
    // [BUG-03 FIX] ห้ามใช้ window.location.origin เพราะหน้านี้อยู่บน store.localhost:3000
    // ลิงก์ติดตามต้องชี้ Root Domain — ใช้ getTrackingUrl() ตัวเดียว
    // กับที่ og:image ใช้ ไม่งั้นการ์ดพรีวิวจะชี้คนละ URL กับลิงก์ที่ส่งจริง
    const text = `ร้านได้รับออเดอร์ของคุณแล้ว!\nตรวจสอบสถานะการจัดส่งได้ที่ลิงก์นี้เลยครับ:`;

    const result = await shareTracking(order.trackingNumber, text);
    if (result === 'copied') {
      toast.success('คัดลอกลิงก์สำเร็จ นำไปวางในแชท LINE ได้เลย');
    } else if (result === 'failed') {
      toast.error('ไม่สามารถคัดลอกข้อความได้');
    }
    // 'shared' / 'cancelled' — share sheet ของเครื่องบอกผลเองอยู่แล้ว ไม่ต้อง toast ซ้ำ
  };

  const handleDownloadPdf = async () => {
    const role = getCookie('role');
    if (!role) {
      toast.error('กรุณาเข้าสู่ระบบก่อน');
      return;
    }

    try {
      toast.loading('กำลังสร้างไฟล์ PDF...', { id: 'pdf' });
      const res = await fetch(`/api/proxy/orders/${orderId}/pdf`);

      if (!res.ok) throw new Error('Failed to fetch PDF');

      const blob = await res.blob();
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `delivery-order-${order.trackingNumber}.pdf`;
      document.body.appendChild(a);
      a.click();
      window.URL.revokeObjectURL(url);
      document.body.removeChild(a);
      toast.success('ดาวน์โหลดสำเร็จ', { id: 'pdf' });
    } catch (err) {
      console.warn(err);
      toast.error('ไม่สามารถดาวน์โหลดไฟล์ได้', { id: 'pdf' });
    }
  };

  const handleCancelOrder = () => {
    setModalConfig({
      isOpen: true,
      type: 'danger',
      title: 'ยกเลิกออเดอร์',
      message: `ยืนยันการยกเลิกออเดอร์ ${order.trackingNumber} ใช่หรือไม่?`,
      onConfirm: async () => {
        setCancelling(true);
        try {
          const res = await fetch(`/api/proxy/orders/${orderId}/cancel`, { method: 'PATCH' });
          if (res.ok) {
            toast.success('ยกเลิกออเดอร์เรียบร้อยแล้ว');
            await fetchOrder();
          } else {
            const errData = (await res.json()) as { message?: string };
            toast.error(errData.message || 'ไม่สามารถยกเลิกออเดอร์ได้');
          }
        } catch {
          toast.error('Network Error');
        } finally {
          setCancelling(false);
        }
      },
    });
  };

  return (
    <div className="sp-page">
      <nav className="sp-nav">
        <button onClick={() => router.push('/merchant')} className="sp-link-muted flex items-center gap-1.5 bg-transparent border-none cursor-pointer text-sm">
          <ArrowLeft size={16} /> กลับไปยังแดชบอร์ด
        </button>
        <span className="sp-logo">Swift<span className="sp-logo-accent">Path</span></span>
        <div className="w-[120px]" />
      </nav>

      <main className="max-w-[900px] mx-auto py-10 px-6">
        <MerchantOrderHeader
          order={order}
          cancelling={cancelling}
          onShareLine={handleShareLine}
          onOpenChat={() => setIsChatOpen(true)}
          onCancelOrder={handleCancelOrder}
        />

        <div className="sp-detail-grid">
          <MerchantOrderTimelineAndDetails
            order={order}
            currentStepIndex={currentStepIndex}
            onOpenEditModal={openEditModal}
          />

          <MerchantOrderSidebar order={order} onDownloadPdf={handleDownloadPdf} />
        </div>
      </main>

      {/* ChatBox Widget */}
      {order.driverId && (
        <ChatBox
          orderId={order.id}
          currentRole="Merchant"
          receiverRole="Driver"
          receiverId={order.driverId}
          isOpen={isChatOpen}
          onClose={() => setIsChatOpen(false)}
        />
      )}

      <PremiumModal {...modalConfig} onClose={() => setModalConfig((p) => ({ ...p, isOpen: false }))} />

      {/* Edit Customer Info Modal */}
      <EditCustomerInfoModal
        isOpen={isEditModalOpen}
        savingEdit={savingEdit}
        editForm={editForm}
        onChangeForm={setEditForm}
        onClose={() => setIsEditModalOpen(false)}
        onSubmit={handleSaveCustomerInfo}
      />
    </div>
  );
}
