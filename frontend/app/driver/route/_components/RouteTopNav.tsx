'use client';

import Link from 'next/link';
import { ArrowLeft, RefreshCw } from 'lucide-react';
import ThemeToggle from '@/components/ThemeToggle';

interface RouteTopNavProps {
  isRefreshing: boolean;
  onRefresh: () => void;
}

export default function RouteTopNav({ isRefreshing, onRefresh }: RouteTopNavProps) {
  return (
    <nav className="sp-nav">
      <div className="flex items-center gap-3">
        <Link
          href="/driver"
          className="flex items-center gap-1.5 text-[var(--n-600)] hover:text-[var(--n-900)] text-xs font-bold uppercase transition-colors"
        >
          <ArrowLeft size={16} /> แดชบอร์ด
        </Link>
        <span className="sp-caps text-[var(--n-400)] border-l border-[var(--n-200)] pl-3">
          Route Optimizer
        </span>
      </div>
      <div className="flex items-center gap-3">
        <ThemeToggle />
        <button
          onClick={onRefresh}
          disabled={isRefreshing}
          className="sp-btn-ghost text-xs px-3 py-1.5 flex items-center gap-1.5 rounded-lg border border-[var(--n-200)] hover:bg-[var(--n-100)]"
        >
          <RefreshCw size={14} className={isRefreshing ? 'animate-spin text-[var(--brand-500)]' : ''} />
          <span className="hidden sm:inline">คำนวณใหม่</span>
        </button>
      </div>
    </nav>
  );
}
