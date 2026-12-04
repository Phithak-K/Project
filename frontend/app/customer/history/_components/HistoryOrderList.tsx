'use client';

import { Calendar, CheckCircle, Package, User } from 'lucide-react';
import { CustomerHistoryOrder } from './types';

interface HistoryOrderListProps {
  orders?: CustomerHistoryOrder[];
  onDownloadPdf: () => void;
}

export default function HistoryOrderList({
  orders,
  onDownloadPdf,
}: HistoryOrderListProps) {
  return (
    <>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1rem' }}>
        <h2 style={{ fontSize: '1.1rem', fontWeight: 800, color: 'var(--n-800)', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
          <Calendar size={18} style={{ color: 'var(--brand-600)' }} /> ประวัติย้อนหลัง
        </h2>
        <button
          className="sp-no-print sp-btn-primary"
          onClick={onDownloadPdf}
          style={{ padding: '0.4rem 1rem', fontSize: '0.8rem', borderRadius: '20px', display: 'flex', alignItems: 'center', gap: '0.4rem' }}
        >
          🖨️ ดาวน์โหลดไฟล์ PDF
        </button>
      </div>

      {!orders || orders.length === 0 ? (
        <div className="sp-card sp-animate-d1" style={{ textAlign: 'center', padding: '4rem 2rem', background: '#fff' }}>
          <Package size={48} style={{ color: 'var(--n-300)', margin: '0 auto 1rem' }} />
          <p style={{ color: 'var(--n-500)', fontSize: '1rem' }}>ยังไม่มีประวัติการรับพัสดุในช่วงเวลานี้</p>
        </div>
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
          {orders.map((order, idx) => (
            <div key={order.id} className="sp-card sp-animate" style={{ animationDelay: `${Math.min(idx * 0.05, 0.5)}s`, padding: '1.5rem', background: '#fff', border: '1px solid var(--n-200)', boxShadow: '0 4px 12px rgba(0,0,0,0.02)', borderRadius: '12px' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: '1.25rem' }}>
                <div>
                  <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.375rem', background: 'rgba(46, 125, 50, 0.1)', color: 'rgb(30, 100, 35)', padding: '0.35rem 0.65rem', borderRadius: '6px', fontSize: '0.7rem', fontWeight: 800, marginBottom: '0.75rem' }}>
                    <CheckCircle size={14} /> DELIVERED
                  </span>
                  <h3 style={{ color: 'var(--n-900)', fontSize: '1rem', fontWeight: 700 }}>#{order.trackingNumber}</h3>
                  <p style={{ color: 'var(--n-500)', fontSize: '0.8rem', marginTop: '0.25rem' }}>
                    {new Date(order.updatedAt).toLocaleString('th-TH', { timeZone: 'Asia/Bangkok', dateStyle: 'medium', timeStyle: 'short' })}
                  </p>
                </div>
                <div style={{ textAlign: 'right' }}>
                  <div style={{ color: 'var(--brand-700)', fontWeight: 800, fontSize: '1.1rem' }}>
                    - ฿{Number(order.totalPrice || order.price || 0).toLocaleString()}
                  </div>
                  <div style={{ color: 'var(--n-500)', fontSize: '0.75rem', fontWeight: 600, marginTop: '0.25rem' }}>
                    {order.paymentMethod === 'COD' || order.paymentStatus === 'Unpaid' ? 'เก็บเงินปลายทาง (COD)' : 'ชำระล่วงหน้าแล้ว'}
                  </div>
                </div>
              </div>

              <div style={{ background: 'var(--n-50)', borderRadius: '8px', padding: '0.75rem', display: 'flex', flexDirection: 'column', gap: '0.5rem', border: '1px solid var(--n-200)' }}>
                <div style={{ display: 'flex', gap: '0.75rem', alignItems: 'flex-start' }}>
                  <User size={16} style={{ color: 'var(--brand-500)', marginTop: '2px', flexShrink: 0 }} />
                  <div>
                    <p style={{ color: 'var(--n-700)', fontSize: '0.875rem', fontWeight: 600 }}>จัดส่งโดย: {order.driver?.name || 'ไม่ระบุคนขับ'}</p>
                    <p style={{ color: 'var(--n-500)', fontSize: '0.8rem', marginTop: '0.125rem' }}>เบอร์โทร: {order.driver?.phone || '-'}</p>
                  </div>
                </div>
              </div>

              {order.proofOfDelivery && (
                <div style={{ marginTop: '1rem', display: 'flex', alignItems: 'center', gap: '0.5rem', background: '#fff', padding: '0.5rem', borderRadius: '8px', border: '1px solid var(--n-200)' }}>
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={
                      order.proofOfDelivery.startsWith('http') || order.proofOfDelivery.startsWith('data:')
                        ? order.proofOfDelivery
                        : `${process.env.NEXT_PUBLIC_BACKEND_URL || (process.env.NODE_ENV === 'development' ? 'http://localhost:8000' : 'https://project-wi39.onrender.com')}${order.proofOfDelivery.startsWith('/') ? '' : '/'}${order.proofOfDelivery}`
                    }
                    alt="Proof"
                    style={{ width: '40px', height: '40px', objectFit: 'cover', borderRadius: '4px', border: '1px solid var(--n-200)' }}
                    crossOrigin="anonymous"
                  />
                  <div style={{ flex: 1 }}>
                    <p style={{ fontSize: '0.75rem', color: 'var(--n-700)', fontWeight: 600 }}>หลักฐานการส่งมอบ</p>
                    <p style={{ fontSize: '0.7rem', color: 'var(--n-500)' }}>อัปโหลดแล้ว</p>
                  </div>
                  <CheckCircle size={16} style={{ color: 'rgb(46, 125, 50)', marginRight: '0.5rem' }} />
                </div>
              )}
            </div>
          ))}
        </div>
      )}
    </>
  );
}
