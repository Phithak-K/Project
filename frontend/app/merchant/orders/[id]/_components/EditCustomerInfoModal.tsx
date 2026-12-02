'use client';

import { Edit3, X } from 'lucide-react';
import { EditCustomerForm } from './types';

interface EditCustomerInfoModalProps {
  isOpen: boolean;
  savingEdit: boolean;
  editForm: EditCustomerForm;
  onChangeForm: React.Dispatch<React.SetStateAction<EditCustomerForm>>;
  onClose: () => void;
  onSubmit: (e: React.FormEvent) => Promise<void>;
}

export default function EditCustomerInfoModal({
  isOpen,
  savingEdit,
  editForm,
  onChangeForm,
  onClose,
  onSubmit,
}: EditCustomerInfoModalProps) {
  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 bg-black/40 backdrop-blur-sm z-[9999] flex items-center justify-center p-4">
      <div className="bg-[var(--bg-panel)] rounded-2xl w-full max-w-[480px] shadow-2xl overflow-hidden border border-[var(--n-200)]">
        <div className="flex justify-between items-center px-6 py-5 border-b border-[var(--n-200)]">
          <div className="flex items-center gap-2.5">
            <div className="bg-[rgba(25,118,210,0.1)] p-2 rounded-xl text-[var(--brand-500)] flex">
              <Edit3 size={18} />
            </div>
            <h3 className="m-0 text-lg font-extrabold text-[var(--n-900)]">แก้ไขข้อมูลการจัดส่ง</h3>
          </div>
          <button
            onClick={onClose}
            disabled={savingEdit}
            className="bg-transparent border-0 cursor-pointer text-[var(--n-400)] p-1 hover:text-[var(--n-600)]"
          >
            <X size={20} />
          </button>
        </div>

        <form onSubmit={onSubmit}>
          <div className="p-6 flex flex-col gap-4 max-h-[70vh] overflow-y-auto">
            <div>
              <label className="block sp-caps text-xs text-[var(--n-600)] mb-1">
                ชื่อผู้รับ <span className="text-[var(--error-text)]">*</span>
              </label>
              <input
                type="text"
                className="sp-input"
                value={editForm.receiverName}
                onChange={(e) => onChangeForm((prev) => ({ ...prev, receiverName: e.target.value }))}
                placeholder="เช่น สมชาย ใจดี"
                required
              />
            </div>

            <div>
              <label className="block sp-caps text-xs text-[var(--n-600)] mb-1">
                เบอร์โทรศัพท์ <span className="text-[var(--error-text)]">*</span>
              </label>
              <input
                type="tel"
                className="sp-input"
                value={editForm.receiverPhone}
                onChange={(e) => onChangeForm((prev) => ({ ...prev, receiverPhone: e.target.value }))}
                placeholder="เช่น 0812345678"
                required
              />
            </div>

            <div>
              <label className="block sp-caps text-xs text-[var(--n-600)] mb-1">
                ที่อยู่จัดส่ง <span className="text-[var(--error-text)]">*</span>
              </label>
              <textarea
                className="sp-input"
                rows={3}
                value={editForm.address}
                onChange={(e) => onChangeForm((prev) => ({ ...prev, address: e.target.value }))}
                placeholder="ระบุบ้านเลขที่ ซอย ถนน แขวง/ตำบล เขต/อำเภอ จังหวัด"
                required
              />
            </div>

            <div>
              <label className="block sp-caps text-xs text-[var(--n-600)] mb-1">
                รายละเอียดสินค้า / หมายเหตุ
              </label>
              <textarea
                className="sp-input"
                rows={2}
                value={editForm.productDetail}
                onChange={(e) => onChangeForm((prev) => ({ ...prev, productDetail: e.target.value }))}
                placeholder="ระบุรายละเอียด เช่น วางไว้หน้าประตู"
              />
            </div>
          </div>

          <div className="px-6 py-4 bg-[var(--bg-body)] border-t border-[var(--n-200)] flex gap-2.5 justify-end">
            <button
              type="button"
              onClick={onClose}
              disabled={savingEdit}
              className="sp-btn-secondary py-2 px-4 rounded-lg"
            >
              ยกเลิก
            </button>
            <button
              type="submit"
              disabled={savingEdit}
              className="sp-btn-primary py-2 px-5 rounded-lg"
            >
              {savingEdit ? 'กำลังบันทึก...' : 'บันทึกการแก้ไข'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
