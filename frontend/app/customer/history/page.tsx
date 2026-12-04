'use client';

import { useState, useEffect, useCallback } from 'react';
import { useRouter } from 'next/navigation';
import { ArrowLeft } from 'lucide-react';
import { getCookie } from '@/lib/cookies';
import { CustomerHistoryData } from './_components/types';
import HistoryDateFilters from './_components/HistoryDateFilters';
import HistoryStatsCards from './_components/HistoryStatsCards';
import HistoryOrderList from './_components/HistoryOrderList';
import HistoryPdfTemplate from './_components/HistoryPdfTemplate';

export default function CustomerHistoryPage() {
  const router = useRouter();
  const [data, setData] = useState<CustomerHistoryData | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  // Date Filters
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');

  const fetchHistory = useCallback(async () => {
    const role = getCookie('role');
    if (!role || role !== 'Customer') {
      router.push('/login');
      return;
    }

    try {
      const queryParams = new URLSearchParams();
      if (startDate) queryParams.append('startDate', startDate);
      if (endDate) queryParams.append('endDate', endDate);

      const res = await fetch(`/api/proxy/orders/customer/history?${queryParams.toString()}`);
      if (res.ok) {
        setData((await res.json()) as CustomerHistoryData);
      }
    } catch (err) {
      console.error(err);
    } finally {
      setIsLoading(false);
    }
  }, [router, startDate, endDate]);

  useEffect(() => {
    let cancelled = false;
    const load = async () => {
      if (!cancelled) {
        await fetchHistory();
      }
    };
    void load();
    return () => {
      cancelled = true;
    };
  }, [fetchHistory]);

  const downloadPDF = async () => {
    const element = document.getElementById('formal-pdf-report');
    if (!element) return;

    // Show the formal report temporarily for rendering
    element.style.display = 'block';

    try {
      // Dynamically import html2pdf.js to avoid SSR issues
      const html2pdf = (await import('html2pdf.js')).default;
      const opt = {
        margin: 0.4,
        filename: `รายงานสรุปยอดใช้จ่าย_${startDate || 'ทั้งหมด'}_ถึง_${endDate || 'ปัจจุบัน'}.pdf`,
        image: { type: 'jpeg' as const, quality: 1 },
        html2canvas: { scale: 2, useCORS: true },
        jsPDF: { unit: 'in', format: 'a4', orientation: 'portrait' as const },
      };
      await html2pdf().set(opt).from(element).save();
    } catch (err) {
      console.error('Error generating PDF:', err);
    } finally {
      // Hide it again
      element.style.display = 'none';
    }
  };

  if (isLoading) {
    return (
      <div className="sp-page-loading" style={{ background: 'var(--n-50)' }}>
        <span className="sp-spinner sp-spinner-lg" style={{ borderTopColor: 'var(--brand-500)' }} />
      </div>
    );
  }

  return (
    <div className="sp-page" style={{ minHeight: '100vh', background: 'var(--n-50)', paddingBottom: '4rem' }}>
      {/* ── Nav ── */}
      <nav className="sp-nav" style={{ background: '#fff', borderBottom: '1px solid var(--n-200)', position: 'sticky', top: 0, zIndex: 10, padding: 0 }}>
        <div className="sp-container" style={{ display: 'flex', alignItems: 'center', gap: '1rem', width: '100%', height: '100%' }}>
          <button onClick={() => router.push('/')} style={{ background: 'none', border: 'none', color: 'var(--n-600)', cursor: 'pointer', display: 'flex' }}>
            <ArrowLeft size={20} />
          </button>
          <span style={{ fontSize: '1.1rem', fontWeight: 700, color: 'var(--n-900)' }}>ประวัติการสั่งซื้อย้อนหลัง</span>
        </div>
      </nav>

      <main id="report-content" className="sp-container" style={{ paddingTop: '2rem', paddingBottom: '2rem', background: 'var(--n-50)' }}>
        {/* ── Date Filters ── */}
        <HistoryDateFilters
          startDate={startDate}
          endDate={endDate}
          onChangeStartDate={(val) => {
            setIsLoading(true);
            setStartDate(val);
          }}
          onChangeEndDate={(val) => {
            setIsLoading(true);
            setEndDate(val);
          }}
        />

        {/* ── KPI Stats ── */}
        <HistoryStatsCards stats={data?.stats} />

        {/* ── Order History List ── */}
        <HistoryOrderList orders={data?.orders} onDownloadPdf={downloadPDF} />

        {/* Formal PDF Report Template (Hidden from screen, used only for PDF generation) */}
        <HistoryPdfTemplate data={data} startDate={startDate} endDate={endDate} />
      </main>
    </div>
  );
}
