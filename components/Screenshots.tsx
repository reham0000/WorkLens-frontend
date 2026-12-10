'use client';

import { useCallback, useEffect, useState } from 'react';
import { api, errMsg, getToken } from '@/lib/api';
import { cn } from '@/lib/cn';
import { time } from '@/lib/format';
import type { Screenshot, ScreenshotStats } from '@/lib/types';
import { Card, Empty, Loading } from './UI';
import { Swatch } from './Charts';
import { IconCamera, IconCheck, IconTrash } from './Icons';
import { useFeedback } from './Feedback';
import { useLive } from '@/lib/useLive';

/** Loads the image with the auth token (a plain <img> cannot send headers) */
function AuthImage({ id, size, alt, className }: { id: string; size: string; alt?: string; className?: string }) {
  const [src, setSrc] = useState<string | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let url: string | undefined;
    let cancelled = false;
    setSrc(null);
    setFailed(false);
    fetch(`/api/screenshots/${id}/image?size=${size}`, { headers: { Authorization: `Bearer ${getToken()}` } })
      .then((r) => (r.ok ? r.blob() : Promise.reject()))
      .then((b) => {
        if (cancelled) return;
        url = URL.createObjectURL(b);
        setSrc(url);
      })
      .catch(() => !cancelled && setFailed(true));
    return () => {
      cancelled = true;
      if (url) URL.revokeObjectURL(url);
    };
  }, [id, size]);

  if (failed || !src) {
    return <div className={cn(className, 'flex items-center justify-center text-xs text-ink-2')}>{failed ? 'Image unavailable' : 'Loading…'}</div>;
  }
  return <img src={src} alt={alt} className={className} />;
}

const mb = (bytes: number): string => `${(bytes / 1024 / 1024).toFixed(1)} MB`;
const darkBtn = 'btn border-[#3a3f4d] bg-[#262a35] text-white hover:bg-[#313644] hover:border-[#3a3f4d]';

export default function Screenshots({ employeeId, date }: { employeeId: string; date: string }) {
  const [list, setList] = useState<Screenshot[] | null>(null);
  const [stats, setStats] = useState<ScreenshotStats | null>(null);
  const [open, setOpen] = useState(-1); // index in list, -1 = closed
  const [selecting, setSelecting] = useState(false); // multi-select mode
  const [sel, setSel] = useState<Set<string>>(new Set()); // picked screenshot ids
  const [deleting, setDeleting] = useState(false);
  const { toast, confirm } = useFeedback();

  const load = useCallback(() => {
    api<Screenshot[]>(`/screenshots?employeeId=${encodeURIComponent(employeeId)}&date=${date}`).then(setList).catch(() => setList([]));
    api<ScreenshotStats>('/screenshots/stats').then(setStats).catch(() => {});
  }, [employeeId, date]);

  useEffect(() => {
    setList(null);
    setSelecting(false);
    setSel(new Set());
    load();
    const t = setInterval(load, 120000); // fallback
    return () => clearInterval(t);
  }, [load]);

  useLive(['screenshots'], load);

  // keyboard: ← → Esc
  useEffect(() => {
    if (open < 0 || !list) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(-1);
      if (e.key === 'ArrowRight') setOpen((i) => Math.min(i + 1, list.length - 1));
      if (e.key === 'ArrowLeft') setOpen((i) => Math.max(i - 1, 0));
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, list]);

  async function remove(s: Screenshot) {
    const ok = await confirm({ title: 'Delete this screenshot?', message: 'It will be removed permanently.', danger: true, confirmLabel: 'Delete' });
    if (!ok) return;
    try {
      await api(`/screenshots/${s._id}`, { method: 'DELETE' });
      setOpen(-1);
      toast.success('Screenshot deleted');
      load();
    } catch (e) {
      toast.error(errMsg(e));
    }
  }

  const toggleSel = (id: string) =>
    setSel((prev) => {
      const n = new Set(prev);
      n.has(id) ? n.delete(id) : n.add(id);
      return n;
    });

  const allSelected = !!list && list.length > 0 && sel.size === list.length;

  function selectAll() {
    if (!list) return;
    setSel(allSelected ? new Set() : new Set(list.map((s) => s._id)));
  }

  function cancelSelect() {
    setSelecting(false);
    setSel(new Set());
  }

  async function bulkRemove() {
    const n = sel.size;
    if (!n) return;
    const ok = await confirm({
      title: `Delete ${n} screenshot${n > 1 ? 's' : ''}?`,
      message: 'The selected screenshots will be removed permanently.',
      danger: true,
      confirmLabel: `Delete ${n}`,
    });
    if (!ok) return;
    setDeleting(true);
    try {
      await Promise.all([...sel].map((id) => api(`/screenshots/${id}`, { method: 'DELETE' })));
      toast.success(`Deleted ${n} screenshot${n > 1 ? 's' : ''}`);
      cancelSelect();
      load();
    } catch (e) {
      toast.error(errMsg(e));
    } finally {
      setDeleting(false);
    }
  }

  const cur = open >= 0 && list ? list[open] : null;

  return (
    <Card
      icon={IconCamera}
      title={`Screenshots ${list ? `(${list.length})` : ''}`}
      subtitle={stats ? `${stats.count} stored in total · ${mb(stats.bytes)} used · deleted automatically after ${stats.retentionDays} days` : ''}
      actions={
        list && list.length > 0 ? (
          selecting ? (
            <>
              <span className="text-xs font-semibold text-ink-2">{sel.size} selected</span>
              <button className="btn btn-sm" onClick={selectAll}>
                {allSelected ? 'Clear all' : 'Select all'}
              </button>
              <button
                className="btn btn-sm border-0 bg-bad text-white hover:bg-red-600 disabled:opacity-50"
                onClick={bulkRemove}
                disabled={!sel.size || deleting}
              >
                <IconTrash size={14} /> {deleting ? 'Deleting…' : `Delete${sel.size ? ` (${sel.size})` : ''}`}
              </button>
              <button className="btn btn-sm" onClick={cancelSelect} disabled={deleting}>
                Cancel
              </button>
            </>
          ) : (
            <button className="btn btn-sm" onClick={() => setSelecting(true)}>
              <IconCheck size={14} /> Select
            </button>
          )
        ) : null
      }
    >
      {!list ? (
        <Loading />
      ) : list.length === 0 ? (
        <Empty>No screenshots on this day. The agent captures on a set interval, and skips it while the employee is idle.</Empty>
      ) : (
        <div className="grid grid-cols-[repeat(auto-fill,minmax(200px,1fr))] gap-3.5">
          {list.map((s, i) => {
            const picked = sel.has(s._id);
            return (
            <button
              key={s._id}
              onClick={() => (selecting ? toggleSel(s._id) : setOpen(i))}
              title={s.title}
              className={cn(
                'group relative block animate-fade-up cursor-pointer overflow-hidden rounded-xl border bg-white p-0 text-left transition duration-300 ease-snappy hover:-translate-y-1 hover:shadow-lift',
                selecting && picked ? 'border-brand ring-2 ring-brand' : 'border-line hover:border-brand'
              )}
              style={{ animationDelay: `${Math.min(i * 30, 400)}ms` }}
            >
              {selecting && (
                <span
                  className={cn(
                    'absolute top-2 left-2 z-10 grid size-5 place-items-center rounded-md border-2 shadow-sm',
                    picked ? 'border-brand bg-brand text-white' : 'border-white bg-black/30 text-transparent'
                  )}
                >
                  <IconCheck size={12} />
                </span>
              )}
              <div className="overflow-hidden">
                <AuthImage id={s._id} size="thumb" alt={s.title} className="block aspect-video w-full bg-grid object-cover transition duration-300 group-hover:scale-105" />
              </div>
              <div className="flex items-center justify-between gap-2 px-2.5 py-2 text-xs">
                <span className="font-semibold tabular-nums">{time(s.takenAt)}</span>
                <span className="inline-flex min-w-0 items-center gap-1.5 truncate text-ink-2">
                  <Swatch cat={s.label} /> {s.app}
                </span>
              </div>
            </button>
            );
          })}
        </div>
      )}

      {cur && list && (
        <div className="fixed inset-0 z-[300] flex animate-fade-in flex-col bg-[#080a14]/92" onClick={() => setOpen(-1)}>
          <div className="flex items-center justify-between gap-3 px-4 py-2.5 text-[13px] text-white" onClick={(e) => e.stopPropagation()}>
            <span className="truncate">
              <b>{time(cur.takenAt)}</b> · {cur.app} · <span className="text-gray-400">{cur.title}</span>
            </span>
            <span className="flex flex-none items-center gap-2">
              <span className="text-gray-400 tabular-nums">
                {open + 1} / {list.length}
              </span>
              <button className={darkBtn} onClick={() => setOpen(Math.max(open - 1, 0))} disabled={open === 0}>← Prev</button>
              <button className={darkBtn} onClick={() => setOpen(Math.min(open + 1, list.length - 1))} disabled={open === list.length - 1}>Next →</button>
              <button className={darkBtn} onClick={() => remove(cur)}>Delete</button>
              <button className={darkBtn} onClick={() => setOpen(-1)}>✕ Close</button>
            </span>
          </div>
          <div className="flex min-h-0 flex-1 items-center justify-center px-4 pb-4" onClick={(e) => e.stopPropagation()}>
            <AuthImage id={cur._id} size="full" alt={cur.title} className="max-h-full max-w-full animate-fade-in rounded-md object-contain text-gray-400" />
          </div>
        </div>
      )}
    </Card>
  );
}
