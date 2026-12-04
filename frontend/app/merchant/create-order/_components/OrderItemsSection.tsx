'use client';

import { Package, Plus, Trash2 } from 'lucide-react';
import { OrderItem, Product } from './types';

interface OrderItemsSectionProps {
  items: OrderItem[];
  products: Product[];
  onAddItem: () => void;
  onRemoveItem: (idx: number) => void;
  onUpdateItem: (idx: number, field: keyof OrderItem, value: string | number | boolean) => void;
  onSetItems: React.Dispatch<React.SetStateAction<OrderItem[]>>;
}

export default function OrderItemsSection({
  items,
  products,
  onAddItem,
  onRemoveItem,
  onUpdateItem,
  onSetItems,
}: OrderItemsSectionProps) {
  return (
    <div className="sp-card mb-6 bg-white">
      <div className="flex justify-between items-center mb-5">
        <h3 className="sp-caps text-[var(--n-400)] flex items-center gap-2">
          <Package size={14} /> รายการสินค้า
        </h3>
        <button type="button" onClick={onAddItem} className="sp-btn-ghost text-[0.8rem] py-1.5 px-3">
          <Plus size={14} /> เพิ่มรายการ
        </button>
      </div>

      <div className="flex flex-col gap-4">
        {items.map((item, idx) => (
          <div key={idx} className="relative p-5 border border-[var(--n-200)] rounded-xl bg-[var(--n-50)]">
            <div className="flex justify-between items-center mb-3">
              <span className="sp-caps text-[var(--n-500)] text-[0.7rem]">รายการที่ {idx + 1}</span>
              <div className="flex gap-2 items-center">
                {items.length > 1 && (
                  <button type="button" onClick={() => onRemoveItem(idx)} className="bg-transparent border-none cursor-pointer text-[var(--n-300)] p-1">
                    <Trash2 size={15} />
                  </button>
                )}
              </div>
            </div>

            <div className="grid grid-cols-[2fr_1fr_1fr] gap-3 mb-2">
              <div className="sp-field">
                <label className="sp-label">ชื่อสินค้า</label>
                {item.isCustom ? (
                  <div className="flex gap-2">
                    <input
                      type="text"
                      required
                      value={item.productName}
                      onChange={e => onUpdateItem(idx, 'productName', e.target.value)}
                      className="sp-input flex-1"
                      placeholder="พิมพ์ชื่อสินค้า..."
                    />
                    <button type="button" onClick={() => onUpdateItem(idx, 'isCustom', false)} className="sp-btn-ghost p-2 text-[0.8rem]">
                      ยกเลิก
                    </button>
                  </div>
                ) : (
                  <select
                    className="sp-input"
                    required
                    value={item.productId || ''}
                    onChange={e => {
                      const val = e.target.value;
                      if (val === 'CUSTOM') {
                        onSetItems(prev => prev.map((it, i) => i !== idx ? it : { ...it, isCustom: true, productId: undefined, productName: '', unitPrice: 0 }));
                      } else if (val) {
                        const p = products.find(prod => prod.id === parseInt(val));
                        if (p) {
                          onSetItems(prev => prev.map((it, i) => i !== idx ? it : { ...it, isCustom: false, productId: p.id, productName: p.name, unitPrice: Number(p.defaultPrice) }));
                        }
                      } else {
                        onSetItems(prev => prev.map((it, i) => i !== idx ? it : { ...it, isCustom: false, productId: undefined, productName: '', unitPrice: 0 }));
                      }
                    }}
                  >
                    <option value="">-- เลือกสินค้าจากแคตตาล็อก --</option>
                    {products.map(p => (
                      <option key={p.id} value={p.id}>{p.name} (฿{Number(p.defaultPrice).toFixed(2)} / {p.unit || 'ชิ้น'})</option>
                    ))}
                    <option value="CUSTOM">+ พิมพ์รายการอื่นเอง (Custom Item)</option>
                  </select>
                )}
              </div>
              <div className="sp-field">
                <label className="sp-label">
                  จำนวน{item.productId && products.find(p => p.id === item.productId)?.unit ? ` (${products.find(p => p.id === item.productId)?.unit})` : ''}
                </label>
                <input
                  type="number"
                  min="0.01"
                  step="any"
                  required
                  value={item.quantity}
                  onChange={e => {
                    const raw = e.target.value;
                    // ✅ อนุญาตให้ว่างได้ขณะพิมพ์ ไม่บังคับเด้งกลับ 1
                    onUpdateItem(idx, 'quantity', raw === '' ? '' : parseFloat(raw));
                  }}
                  onBlur={e => {
                    // ✅ ตอน blur: ถ้ายังว่างหรือ <= 0 ให้แจ้งเตือน
                    const v = parseFloat(e.target.value);
                    if (!v || v <= 0) onUpdateItem(idx, 'quantity', '');
                  }}
                  placeholder="0.5"
                  className="sp-input"
                />
              </div>
              <div className="sp-field">
                <label className="sp-label">ราคา/หน่วย (฿)</label>
                <input
                  type="number"
                  min="0"
                  step="0.01"
                  required
                  value={item.unitPrice || ''}
                  onChange={e => onUpdateItem(idx, 'unitPrice', parseFloat(e.target.value) || 0)}
                  className="sp-input"
                  placeholder="0.00"
                />
              </div>
            </div>
            <div className="sp-field">
              <label className="sp-label">หมายเหตุรายการ (ไม่บังคับ)</label>
              <input
                type="text"
                value={item.note}
                onChange={e => onUpdateItem(idx, 'note', e.target.value)}
                className="sp-input"
                placeholder="เช่น ขอสีเทา, พับให้ด้วย"
              />
            </div>
            <div className="mt-2 text-right text-[0.8rem] text-[var(--n-500)]">
              รวม: <strong className="text-[var(--n-800)]">฿{((Number(item.unitPrice) || 0) * (Number(item.quantity) || 0)).toLocaleString('th-TH', { minimumFractionDigits: 2 })}</strong>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
