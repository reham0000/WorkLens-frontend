'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useCallback, useEffect, useRef, useState } from 'react';
import { api } from '@/lib/api';
import { ago } from '@/lib/format';
import { cn } from '@/lib/cn';
import { useLive } from '@/lib/useLive';
import { IconBell, IconCheck } from './Icons';
import type { AlertKind, AlertsResponse, MonitorAlert } from '@/lib/types';

export const ALERT_META: Record<AlertKind, { emoji: string; label: string }> = {
  'agent-offline': { emoji: '🔌', label: 'Agent offline' },
  'idle-afk': { emoji: '💤', label: 'Idle / away' },
  distraction: { emoji: '🎯', label: 'Distraction' },
};

// Live notification bell. Polls on an interval (to catch time-based alerts) and
// refreshes instantly when the server pushes an 'alerts' event.
export default function AlertBell() {
  const [data, setData] = useState<AlertsResponse>({ alerts: [], active: 0 });
  const [open, setOpen] = useState(false);
  const boxRef = useRef<HTMLDivElement>(null);
  const path = usePathname();

  const load = useCallback(() => {
    api<AlertsResponse>('/alerts?status=active&limit=30').then(setData).catch(() => {});
  }, []);

  useEffect(() => {
    load();
    const t = setInterval(load, 60000);
    return () => clearInterval(t);
  }, [load]);

  useLive(['alerts', 'activity', 'employees'], load, { debounceMs: 800 });

  useEffect(() => setOpen(false), [path]); // close on navigation

  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => {
      if (boxRef.current && !boxRef.current.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener('mousedown', onDown);
    return () => document.removeEventListener('mousedown', onDown);
  }, [open]);

  const ack = async (id: string) => {
    setData((d) => ({ alerts: d.alerts.filter((a) => a._id !== id), active: Math.max(0, d.active - 1) }));
    await api(`/alerts/${id}/ack`, { method: 'POST' }).catch(() => {});
    load();
  };

  const ackAll = async () => {
    setData({ alerts: [], active: 0 });
    await api('/alerts/ack-all', { method: 'POST' }).catch(() => {});
    load();
  };

  const { active, alerts } = data;

  return (
    <div className="relative" ref={boxRef}>
      <button
        className="btn btn-icon relative"
        onClick={() => setOpen((o) => !o)}
        aria-label={`Alerts${active ? ` (${active} unread)` : ''}`}
      >
        <IconBell />
        {active > 0 && (
          <span className="absolute -top-1 -right-1 grid h-[18px] min-w-[18px] animate-pop place-items-center rounded-full bg-bad px-1 text-[10px] font-bold text-white tabular-nums shadow">
            {active > 99 ? '99+' : active}
          </span>
        )}
      </button>

      {open && (
        <div className="animate-fade-up absolute right-0 z-50 mt-2 w-[min(380px,calc(100vw-2rem))] overflow-hidden rounded-2xl border border-line bg-white shadow-lift">
          <div className="flex items-center justify-between border-b border-line px-4 py-3">
            <b className="text-sm">Alerts {active > 0 && <span className="text-ink-2">({active})</span>}</b>
            {active > 0 && (
              <button className="text-xs font-semibold text-brand hover:underline" onClick={ackAll}>
                Mark all read
              </button>
            )}
          </div>

          <div className="max-h-[min(60vh,420px)] overflow-y-auto">
            {alerts.length === 0 ? (
              <p className="flex flex-col items-center gap-1 px-4 py-8 text-center text-sm text-ink-2">
                <span className="text-2xl">✅</span> No active alerts
              </p>
            ) : (
              alerts.map((a: MonitorAlert) => {
                const meta = ALERT_META[a.type];
                return (
                  <div key={a._id} className="group flex items-start gap-2.5 border-b border-line/70 px-4 py-3 last:border-0 hover:bg-[#f7f8fc]">
                    <span className={cn('grid size-8 flex-none place-items-center rounded-lg text-base', a.severity === 'critical' ? 'bg-[#fdecec]' : 'bg-[#fff5dc]')}>
                      {meta?.emoji || '🔔'}
                    </span>
                    <div className="min-w-0 flex-1">
                      <Link href={`/employee/${encodeURIComponent(a.employeeId)}`} className="block text-sm leading-snug font-medium text-ink hover:text-brand hover:no-underline">
                        {a.message}
                      </Link>
                      <div className="mt-0.5 flex items-center gap-2 text-[11px] text-ink-3">
                        <span className={cn('font-semibold', a.severity === 'critical' ? 'text-bad-text' : 'text-warn-text')}>{meta?.label}</span>
                        <span>·</span>
                        <span>{ago(a.createdAt)}</span>
                      </div>
                    </div>
                    <button
                      className="btn btn-icon btn-sm flex-none opacity-0 transition group-hover:opacity-100"
                      title="Mark read"
                      onClick={() => ack(a._id)}
                    >
                      <IconCheck />
                    </button>
                  </div>
                );
              })
            )}
          </div>

          <Link href="/alerts" className="block border-t border-line px-4 py-2.5 text-center text-xs font-semibold text-brand hover:bg-[#f7f8fc] hover:no-underline">
            View all alerts & settings
          </Link>
        </div>
      )}
    </div>
  );
}
