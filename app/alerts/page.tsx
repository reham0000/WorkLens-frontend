'use client';

import Link from 'next/link';
import { useCallback, useEffect, useState, type ReactNode } from 'react';
import Shell, { PageHeader } from '@/components/Shell';
import { ALERT_META } from '@/components/AlertBell';
import { Card, Empty, ErrorBox, Loading, Segmented, Stat, StatGrid } from '@/components/UI';
import { IconBell, IconCheck, IconRefresh, IconSettings, IconTrash } from '@/components/Icons';
import { api, errMsg } from '@/lib/api';
import { ago } from '@/lib/format';
import { cn } from '@/lib/cn';
import { useLive } from '@/lib/useLive';
import type { AlertSettings, AlertsResponse, MonitorAlert } from '@/lib/types';

export default function AlertsPage() {
  return (
    <Shell>
      <Alerts />
    </Shell>
  );
}

function Alerts() {
  const [status, setStatus] = useState<'active' | 'all'>('active');
  const [data, setData] = useState<AlertsResponse | null>(null);
  const [error, setError] = useState('');

  const load = useCallback(() => {
    setError('');
    api<AlertsResponse>(`/alerts?status=${status}&limit=200`)
      .then(setData)
      .catch((e) => setError(errMsg(e)));
  }, [status]);

  useEffect(() => {
    setData(null);
    load();
    const t = setInterval(load, 60000);
    return () => clearInterval(t);
  }, [load]);

  useLive(['alerts', 'activity', 'employees'], load, { debounceMs: 800 });

  const ack = async (id: string) => {
    await api(`/alerts/${id}/ack`, { method: 'POST' }).catch(() => {});
    load();
  };
  const remove = async (id: string) => {
    await api(`/alerts/${id}`, { method: 'DELETE' }).catch(() => {});
    load();
  };
  const ackAll = async () => {
    await api('/alerts/ack-all', { method: 'POST' }).catch(() => {});
    load();
  };
  const checkNow = async () => {
    await api('/alerts/evaluate', { method: 'POST' }).catch(() => {});
    load();
  };

  const alerts = data?.alerts ?? [];
  const active = data?.active ?? 0;
  const critical = alerts.filter((a) => a.severity === 'critical' && !a.acknowledged).length;

  return (
    <>
      <PageHeader title="Alerts" subtitle="Idle, distraction and offline-agent notifications">
        <button className="btn" onClick={checkNow} title="Run the rules now">
          <IconRefresh size={16} /> Check now
        </button>
        {active > 0 && (
          <button className="btn btn-primary" onClick={ackAll}>
            <IconCheck size={16} /> Mark all read
          </button>
        )}
      </PageHeader>

      <ErrorBox error={error} />

      <StatGrid>
        <Stat icon={IconBell} label="Unread alerts" value={active} tone={active ? 'amber' : 'slate'} />
        <Stat icon={IconBell} label="Critical (unread)" value={critical} tone={critical ? 'red' : 'slate'} />
      </StatGrid>

      <AlertSettingsCard />

      <Card
        icon={IconBell}
        title="Notifications"
        subtitle={status === 'active' ? 'Unread alerts' : 'All alerts (last 30 days)'}
        actions={
          <Segmented
            value={status}
            onChange={(k) => setStatus(k as 'active' | 'all')}
            options={[
              { key: 'active', label: 'Unread', count: active },
              { key: 'all', label: 'All' },
            ]}
          />
        }
      >
        {!data ? (
          <Loading />
        ) : alerts.length === 0 ? (
          <Empty>{status === 'active' ? '🎉 No active alerts — everything looks normal.' : 'No alerts recorded yet.'}</Empty>
        ) : (
          <div className="flex flex-col gap-2">
            {alerts.map((a) => (
              <AlertItem key={a._id} alert={a} onAck={ack} onRemove={remove} />
            ))}
          </div>
        )}
      </Card>
    </>
  );
}

function AlertItem({ alert: a, onAck, onRemove }: { alert: MonitorAlert; onAck: (id: string) => void; onRemove: (id: string) => void }) {
  const meta = ALERT_META[a.type];
  const crit = a.severity === 'critical';
  return (
    <div
      className={cn(
        'flex items-start gap-3 rounded-xl border px-3.5 py-3 transition',
        a.acknowledged ? 'border-line bg-[#fafbfe] opacity-70' : crit ? 'border-[#f6caca] bg-[#fdecec]' : 'border-[#f1e3bf] bg-[#fff9ec]'
      )}
    >
      <span className={cn('grid size-9 flex-none place-items-center rounded-lg text-lg', crit ? 'bg-[#fbd9d9]' : a.acknowledged ? 'bg-slate-100' : 'bg-[#fdefc6]')}>
        {meta?.emoji || '🔔'}
      </span>
      <div className="min-w-0 flex-1">
        <Link href={`/employee/${encodeURIComponent(a.employeeId)}`} className="block text-sm font-medium text-ink hover:text-brand hover:no-underline">
          {a.message}
        </Link>
        <div className="mt-1 flex flex-wrap items-center gap-2 text-[11px]">
          <span className={cn('rounded-full px-2 py-0.5 font-semibold', crit ? 'bg-bad text-white' : 'bg-warn text-[#0b0b0b]')}>{meta?.label || a.type}</span>
          {a.hostname && <span className="text-ink-3">{a.hostname}</span>}
          <span className="text-ink-3">· {ago(a.createdAt)}</span>
          {a.acknowledged && <span className="text-ink-3">· read</span>}
        </div>
      </div>
      <div className="flex flex-none items-center gap-1">
        {!a.acknowledged && (
          <button className="btn btn-icon btn-sm" title="Mark read" onClick={() => onAck(a._id)}>
            <IconCheck size={15} />
          </button>
        )}
        <button className="btn btn-icon btn-sm text-bad-text" title="Delete" onClick={() => onRemove(a._id)}>
          <IconTrash size={15} />
        </button>
      </div>
    </div>
  );
}

function AlertSettingsCard() {
  const [s, setS] = useState<AlertSettings | null>(null);
  const [saved, setSaved] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    api<AlertSettings>('/alert-settings').then(setS).catch((e) => setError(errMsg(e)));
  }, []);

  const save = async () => {
    if (!s) return;
    setSaving(true);
    setError('');
    try {
      const next = await api<AlertSettings>('/alert-settings', { method: 'PUT', body: s });
      setS(next);
      setSaved(true);
      setTimeout(() => setSaved(false), 2000);
    } catch (e) {
      setError(errMsg(e));
    } finally {
      setSaving(false);
    }
  };

  const set = (patch: Partial<AlertSettings>) => setS((p) => (p ? { ...p, ...patch } : p));

  return (
    <Card icon={IconSettings} title="Alert rules" subtitle="Choose which alerts fire and their thresholds">
      <ErrorBox error={error} />
      {!s ? (
        <Loading />
      ) : (
        <div className="flex flex-col gap-3">
          <RuleRow
            emoji="💤"
            title="Idle / AFK alert"
            desc="Someone is online but has done nothing for too long"
            enabled={s.idleAfk}
            onToggle={(v) => set({ idleAfk: v })}
            field={
              <label className="flex items-center gap-1.5 text-sm text-ink-2">
                after
                <input type="number" min={1} max={480} className="w-20" value={s.idleMinutes} onChange={(e) => set({ idleMinutes: Number(e.target.value) })} />
                min
              </label>
            }
          />
          <RuleRow
            emoji="🎯"
            title="Distraction threshold"
            desc="Too much time on distracting apps in a day"
            enabled={s.distraction}
            onToggle={(v) => set({ distraction: v })}
            field={
              <label className="flex items-center gap-1.5 text-sm text-ink-2">
                over
                <input type="number" min={0.25} max={24} step={0.25} className="w-20" value={s.distractionHours} onChange={(e) => set({ distractionHours: Number(e.target.value) })} />
                hours
              </label>
            }
          />
          <RuleRow
            emoji="🔌"
            title="Agent offline alert"
            desc="A PC that was active today stopped sending data"
            enabled={s.agentOffline}
            onToggle={(v) => set({ agentOffline: v })}
          />
          <div className="flex items-center gap-3 pt-1">
            <button className="btn btn-primary" onClick={save} disabled={saving}>
              {saving ? 'Saving…' : 'Save rules'}
            </button>
            {saved && <span className="text-sm font-semibold text-good-text">✓ Saved</span>}
          </div>
        </div>
      )}
    </Card>
  );
}

function RuleRow({
  emoji,
  title,
  desc,
  enabled,
  onToggle,
  field,
}: {
  emoji: string;
  title: string;
  desc: string;
  enabled: boolean;
  onToggle: (v: boolean) => void;
  field?: ReactNode;
}) {
  return (
    <div className={cn('flex flex-wrap items-center gap-3 rounded-xl border border-line px-3.5 py-3 transition', !enabled && 'opacity-60')}>
      <span className="grid size-9 flex-none place-items-center rounded-lg bg-brand-soft text-lg">{emoji}</span>
      <div className="min-w-0 flex-1">
        <b className="block text-sm">{title}</b>
        <small className="text-xs text-ink-2">{desc}</small>
      </div>
      {enabled && field}
      <label className="flex cursor-pointer items-center gap-2 text-sm font-semibold">
        <input type="checkbox" checked={enabled} onChange={(e) => onToggle(e.target.checked)} />
        {enabled ? 'On' : 'Off'}
      </label>
    </div>
  );
}
