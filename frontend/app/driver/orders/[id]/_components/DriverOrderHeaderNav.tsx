'use client';

import { ArrowLeft, MessageSquare } from 'lucide-react';
import { ChatPeer } from './types';

interface DriverOrderHeaderNavProps {
  trackingNumber: string;
  chatPeer: ChatPeer | null;
  onBack: () => void;
  onOpenChat: () => void;
}

export default function DriverOrderHeaderNav({
  trackingNumber,
  chatPeer,
  onBack,
  onOpenChat,
}: DriverOrderHeaderNavProps) {
  return (
    <nav className="sp-nav">
      <button onClick={onBack} className="sp-btn-danger opacity-80">
        <ArrowLeft size={18} />
      </button>
      <div className="text-center">
        <p className="sp-caps text-[var(--n-500)] text-[0.6rem]">รหัสพัสดุ</p>
        <span className="sp-logo text-base">{trackingNumber}</span>
      </div>
      <button
        onClick={onOpenChat}
        disabled={!chatPeer}
        title={chatPeer ? `แชทกับ${chatPeer.role === 'Customer' ? 'ลูกค้า' : 'ร้านค้า'}` : 'ยังไม่มีคู่สนทนาสำหรับออเดอร์นี้'}
        className={`sp-btn-brand w-10 h-10 rounded-full p-0 flex items-center justify-center ${chatPeer ? 'opacity-100 cursor-pointer' : 'opacity-40 cursor-not-allowed'}`}
      >
        <MessageSquare size={18} />
      </button>
    </nav>
  );
}
