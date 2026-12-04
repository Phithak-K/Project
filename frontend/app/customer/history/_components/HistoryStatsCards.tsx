'use client';

import { DollarSign, Package } from 'lucide-react';
import { CustomerHistoryStats } from './types';

interface HistoryStatsCardsProps {
  stats?: CustomerHistoryStats;
}

export default function HistoryStatsCards({ stats }: HistoryStatsCardsProps) {
  return (
    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem', marginBottom: '2.5rem' }}>
      <div className="sp-card sp-animate" style={{ background: '#fff', border: '1px solid var(--n-200)', boxShadow: '0 4px 12px rgba(0,0,0,0.03)', borderRadius: '16px', padding: '1.5rem' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', marginBottom: '1rem' }}>
          <div style={{ padding: '0.6rem', background: 'var(--brand-50)', borderRadius: '10px' }}>
            <Package size={20} style={{ color: 'var(--brand-600)' }} />
          </div>
          <span style={{ fontSize: '0.9rem', color: 'var(--n-600)', fontWeight: 700 }}>พัสดุรับแล้ว</span>
        </div>
        <div style={{ fontSize: '2.5rem', fontWeight: 900, color: 'var(--n-900)' }}>
          {stats?.totalDelivered || 0} <span style={{ fontSize: '1rem', color: 'var(--n-500)', fontWeight: 600 }}>รายการ</span>
        </div>
      </div>

      <div className="sp-card sp-animate" style={{ animationDelay: '0.1s', background: '#fff', border: '1px solid var(--n-200)', boxShadow: '0 4px 12px rgba(0,0,0,0.03)', borderRadius: '16px', padding: '1.5rem' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', marginBottom: '1rem' }}>
          <div style={{ padding: '0.6rem', background: 'rgba(46, 125, 50, 0.1)', borderRadius: '10px' }}>
            <DollarSign size={20} style={{ color: 'rgb(46, 125, 50)' }} />
          </div>
          <span style={{ fontSize: '0.875rem', color: 'var(--n-600)', fontWeight: 600 }}>ยอดใช้จ่ายรวม</span>
        </div>
        <div style={{ fontSize: '2rem', fontWeight: 900, color: 'var(--n-900)' }}>
          <span style={{ fontSize: '1.25rem', color: 'var(--n-500)', marginRight: '0.25rem' }}>฿</span>
          {Number(stats?.totalSpent || 0).toLocaleString()}
        </div>
      </div>
    </div>
  );
}
