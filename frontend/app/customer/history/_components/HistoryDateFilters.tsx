'use client';

interface HistoryDateFiltersProps {
  startDate: string;
  endDate: string;
  onChangeStartDate: (val: string) => void;
  onChangeEndDate: (val: string) => void;
}

export default function HistoryDateFilters({
  startDate,
  endDate,
  onChangeStartDate,
  onChangeEndDate,
}: HistoryDateFiltersProps) {
  return (
    <div className="sp-no-print" style={{ display: 'flex', flexDirection: 'column', gap: '1rem', marginBottom: '2rem', background: '#fff', padding: '1.25rem', borderRadius: '16px', border: '1px solid var(--n-200)', boxShadow: '0 4px 12px rgba(0,0,0,0.02)' }}>
      {/* Quick Select Buttons */}
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.5rem' }}>
        <button
          onClick={() => {
            const today = new Date().toLocaleDateString('sv-SE', { timeZone: 'Asia/Bangkok' });
            onChangeStartDate(today);
            onChangeEndDate(today);
          }}
          style={{ padding: '0.4rem 0.75rem', background: 'var(--brand-500)', border: 'none', borderRadius: '20px', color: '#fff', fontSize: '0.75rem', fontWeight: 600, cursor: 'pointer' }}
        >
          วันนี้
        </button>
        <button
          onClick={() => {
            const yesterday = new Date(Date.now() - 24 * 60 * 60 * 1000).toLocaleDateString('sv-SE', { timeZone: 'Asia/Bangkok' });
            onChangeStartDate(yesterday);
            onChangeEndDate(yesterday);
          }}
          style={{ padding: '0.4rem 0.75rem', background: 'var(--n-100)', border: '1px solid var(--n-200)', borderRadius: '20px', color: 'var(--n-700)', fontSize: '0.75rem', fontWeight: 600, cursor: 'pointer' }}
        >
          เมื่อวาน
        </button>
        <button
          onClick={() => {
            const today = new Date().toLocaleDateString('sv-SE', { timeZone: 'Asia/Bangkok' });
            const last7 = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000).toLocaleDateString('sv-SE', { timeZone: 'Asia/Bangkok' });
            onChangeStartDate(last7);
            onChangeEndDate(today);
          }}
          style={{ padding: '0.4rem 0.75rem', background: 'var(--n-100)', border: '1px solid var(--n-200)', borderRadius: '20px', color: 'var(--n-700)', fontSize: '0.75rem', fontWeight: 600, cursor: 'pointer' }}
        >
          7 วันล่าสุด
        </button>
        <button
          onClick={() => {
            const today = new Date().toLocaleDateString('sv-SE', { timeZone: 'Asia/Bangkok' });
            const firstDay = `${today.slice(0, 7)}-01`;
            onChangeStartDate(firstDay);
            onChangeEndDate(today);
          }}
          style={{ padding: '0.4rem 0.75rem', background: 'var(--n-100)', border: '1px solid var(--n-200)', borderRadius: '20px', color: 'var(--n-700)', fontSize: '0.75rem', fontWeight: 600, cursor: 'pointer' }}
        >
          เดือนนี้
        </button>
        <button
          onClick={() => { onChangeStartDate(''); onChangeEndDate(''); }}
          style={{ padding: '0.4rem 0.75rem', background: 'transparent', border: '1px solid var(--n-300)', borderRadius: '20px', color: 'var(--n-500)', fontSize: '0.75rem', fontWeight: 600, cursor: 'pointer' }}
        >
          ล้างค่า
        </button>
      </div>

      <div style={{ display: 'flex', flexWrap: 'wrap', gap: '1rem' }}>
        <div style={{ flex: '1 1 120px' }}>
          <label style={{ display: 'block', fontSize: '0.7rem', color: 'var(--n-500)', fontWeight: 600, marginBottom: '0.25rem' }}>เริ่มต้น</label>
          <input
            type="date"
            value={startDate}
            onChange={(e) => onChangeStartDate(e.target.value)}
            onClick={(e) => 'showPicker' in e.currentTarget && e.currentTarget.showPicker()}
            className="sp-input"
            style={{ width: '100%', padding: '0.5rem', fontSize: '0.8rem', cursor: 'pointer' }}
          />
        </div>
        <div style={{ flex: '1 1 120px' }}>
          <label style={{ display: 'block', fontSize: '0.7rem', color: 'var(--n-500)', fontWeight: 600, marginBottom: '0.25rem' }}>สิ้นสุด</label>
          <input
            type="date"
            value={endDate}
            onChange={(e) => onChangeEndDate(e.target.value)}
            onClick={(e) => 'showPicker' in e.currentTarget && e.currentTarget.showPicker()}
            className="sp-input"
            style={{ width: '100%', padding: '0.5rem', fontSize: '0.8rem', cursor: 'pointer' }}
          />
        </div>
      </div>
    </div>
  );
}
