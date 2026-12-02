'use client';

import ChatBox from '@/components/ChatBox';
import PremiumModal from '@/components/PremiumModal';
import { ChatPeer, DriverModalConfig } from './types';

interface DriverOrderOverlaysProps {
  orderId: number;
  chatPeer: ChatPeer | null;
  isChatOpen: boolean;
  onCloseChat: () => void;
  modalConfig: DriverModalConfig;
  onCloseModal: () => void;
}

export default function DriverOrderOverlays({
  orderId,
  chatPeer,
  isChatOpen,
  onCloseChat,
  modalConfig,
  onCloseModal,
}: DriverOrderOverlaysProps) {
  return (
    <>
      {chatPeer && (
        <ChatBox
          orderId={orderId}
          currentRole="Driver"
          receiverRole={chatPeer.role}
          receiverId={chatPeer.id}
          isOpen={isChatOpen}
          onClose={onCloseChat}
        />
      )}
      <PremiumModal {...modalConfig} onClose={onCloseModal} />
    </>
  );
}
