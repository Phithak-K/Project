'use client';

import { CustomerHistoryData } from './types';

interface HistoryPdfTemplateProps {
  data: CustomerHistoryData | null;
  startDate: string;
  endDate: string;
}

export default function HistoryPdfTemplate({
  data,
  startDate,
  endDate,
}: HistoryPdfTemplateProps) {
  return (
    <div id="formal-pdf-report" style={{ display: 'none', background: '#fff', color: '#000', padding: '40px', width: '700px', boxSizing: 'border-box', margin: '0 auto', fontFamily: 'Tahoma, "Kanit", sans-serif' }}>
      {/* Header */}
      <div style={{ textAlign: 'center', marginBottom: '25px', borderBottom: '3px solid #111', paddingBottom: '15px' }}>
        <h1 style={{ fontSize: '26px', fontWeight: 800, margin: 0, color: '#111', letterSpacing: '0.05em' }}>SWIFTPATH LOGISTICS</h1>
        <h2 style={{ fontSize: '18px', fontWeight: 600, margin: '8px 0', color: '#444' }}>รายงานสรุปยอดใช้จ่ายของลูกค้า (Expense Report)</h2>
        <p style={{ fontSize: '13px', margin: 0, color: '#666' }}>
          รอบระยะเวลา: <span style={{ color: '#111', fontWeight: 600 }}>{startDate ? new Date(startDate).toLocaleDateString('th-TH', { timeZone: 'Asia/Bangkok' }) : 'เริ่มต้น'}</span> ถึง <span style={{ color: '#111', fontWeight: 600 }}>{endDate ? new Date(endDate).toLocaleDateString('th-TH', { timeZone: 'Asia/Bangkok' }) : 'ปัจจุบัน'}</span>
        </p>
        <p style={{ fontSize: '11px', margin: '5px 0 0 0', color: '#888' }}>พิมพ์เมื่อ: {new Date().toLocaleString('th-TH', { timeZone: 'Asia/Bangkok' })}</p>
      </div>

      {/* Executive Summary */}
      <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '25px', padding: '15px 30px', background: '#f8f9fa', border: '1px solid #e9ecef', borderRadius: '8px' }}>
        <div style={{ textAlign: 'center', flex: 1, borderRight: '1px solid #dee2e6' }}>
          <p style={{ margin: 0, fontSize: '13px', fontWeight: 700, color: '#6c757d', textTransform: 'uppercase' }}>จำนวนพัสดุรับแล้ว</p>
          <p style={{ margin: '8px 0 0', fontSize: '24px', fontWeight: 800, color: '#2e7d32' }}>{data?.stats?.totalDelivered || 0} <span style={{ fontSize: '14px', fontWeight: 600, color: '#555' }}>รายการ</span></p>
        </div>
        <div style={{ textAlign: 'center', flex: 1 }}>
          <p style={{ margin: 0, fontSize: '13px', fontWeight: 700, color: '#6c757d', textTransform: 'uppercase' }}>ยอดใช้จ่ายสุทธิ (Total Spent)</p>
          <p style={{ margin: '8px 0 0', fontSize: '24px', fontWeight: 800, color: '#c62828' }}>฿{Number(data?.stats?.totalSpent || 0).toLocaleString()}</p>
        </div>
      </div>

      {/* Detailed Table */}
      <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '12px', marginBottom: '40px', tableLayout: 'fixed' }}>
        <thead>
          <tr style={{ background: '#f1f3f5', borderBottom: '2px solid #adb5bd' }}>
            <th style={{ padding: '10px 8px', textAlign: 'center', color: '#212529', width: '8%' }}>ลำดับ</th>
            <th style={{ padding: '10px 8px', textAlign: 'left', color: '#212529', width: '22%' }}>หมายเลขพัสดุ</th>
            <th style={{ padding: '10px 8px', textAlign: 'left', color: '#212529', width: '18%' }}>วันที่ได้รับ</th>
            <th style={{ padding: '10px 8px', textAlign: 'left', color: '#212529', width: '22%' }}>ชื่อร้านค้า (หรือผู้ส่ง)</th>
            <th style={{ padding: '10px 8px', textAlign: 'center', color: '#212529', width: '15%' }}>รูปแบบชำระ</th>
            <th style={{ padding: '10px 8px', textAlign: 'right', color: '#212529', width: '15%' }}>ยอดเงิน (฿)</th>
          </tr>
        </thead>
        <tbody>
          {data?.orders?.length === 0 ? (
            <tr><td colSpan={6} style={{ padding: '20px', textAlign: 'center', color: '#868e96', fontStyle: 'italic' }}>ไม่มีข้อมูลพัสดุในช่วงเวลานี้</td></tr>
          ) : (
            data?.orders?.map((order, idx) => (
              <tr key={order.id} style={{ borderBottom: '1px solid #e9ecef', background: idx % 2 === 0 ? '#ffffff' : '#f8f9fa' }}>
                <td style={{ padding: '10px 8px', color: '#495057', textAlign: 'center' }}>{idx + 1}</td>
                <td style={{ padding: '10px 8px', fontWeight: 700, color: '#212529' }}>{order.trackingNumber}</td>
                <td style={{ padding: '10px 8px', color: '#495057' }}>{new Date(order.updatedAt).toLocaleDateString('th-TH', { timeZone: 'Asia/Bangkok' })}</td>
                <td style={{ padding: '10px 8px', color: '#212529', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{order.merchant?.storeName || order.merchant?.name || '-'}</td>
                <td style={{ padding: '10px 8px', textAlign: 'center', color: order.paymentMethod === 'COD' ? '#e65100' : '#2e7d32', fontWeight: 600 }}>
                  {order.paymentMethod === 'COD' ? 'COD' : 'Prepaid'}
                </td>
                <td style={{ padding: '10px 8px', textAlign: 'right', fontWeight: 800, color: '#212529' }}>
                  {Number(order.totalPrice || order.price || 0).toLocaleString()}
                </td>
              </tr>
            ))
          )}
        </tbody>
      </table>

      {/* Signatures */}
      <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: '60px', padding: '0 30px' }}>
        <div style={{ textAlign: 'center', width: '220px' }}>
          <div style={{ borderBottom: '1px solid #343a40', height: '30px', marginBottom: '12px' }}></div>
          <p style={{ fontSize: '13px', margin: 0, color: '#212529', fontWeight: 600 }}>ผู้จัดทำรายงาน (ลูกค้า)</p>
          <p style={{ fontSize: '11px', color: '#868e96', marginTop: '4px' }}>(ลงชื่อ และ วันที่)</p>
        </div>
      </div>
    </div>
  );
}
