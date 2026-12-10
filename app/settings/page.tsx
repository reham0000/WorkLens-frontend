'use client';

import Link from 'next/link';
import { useCallback, useEffect, useState } from 'react';
import Shell, { PageHeader } from '@/components/Shell';
import { Card, ErrorBox, Loading } from '@/components/UI';
import { IconBell, IconCamera, IconDatabase, IconRefresh } from '@/components/Icons';
import { api, errMsg } from '@/lib/api';
import { useLive } from '@/lib/useLive';
import { useFeedback } from '@/components/Feedback';
import { bytes } from '@/lib/format';
import { cn } from '@/lib/cn';
import type { ScreenshotConfig, StorageInfo } from '@/lib/types';

export default function SettingsPage() {
  return (
    <Shell>
      <Settings />
    </Shell>
  );
}

function Settings() {
  return (
    <>
      <PageHeader title="Settings" subtitle="Settings here apply to every monitored PC" />
      <StorageCard />
      <ScreenshotCaptureCard />
      <Card icon={IconBell} title="Alert rules" subtitle="Idle, distraction and offline-agent notifications">
        <p className="text-sm text-ink-2">
          Alert thresholds and on/off switches live on the{' '}
          <Link href="/alerts" className="font-semibold text-brand">
            Alerts page
          </Link>
          .
        </p>
      </Card>
    </>
  );
}

/* ---------------- storage ---------------- */

const COLLECTION_LABEL: Record<string, string> = {
  screenshots: 'Screenshots',
  activities: 'Activity log',
  models: 'AI models',
  labels: 'Training labels',
  employees: 'Employees',
  invites: 'Invites',
  alerts: 'Alerts',
  settings: 'Settings',
};

function StorageCard() {
  const [s, setS] = useState<StorageInfo | null>(null);
  const [error, setError] = useState('');

  const load = useCallback(() => {
    api<StorageInfo>('/storage')
      .then(setS)
      .catch((e) => setError(errMsg(e)));
  }, []);

  useEffect(() => {
    load();
    const t = setInterval(load, 120000);
    return () => clearInterval(t);
  }, [load]);

  // New screenshots/activity grow the database — refresh the numbers live.
  useLive(['screenshots', 'activity', 'model'], load, { debounceMs: 2000 });

  const pct = s?.pct ?? 0;
  const level = pct >= 85 ? 'bad' : pct >= 60 ? 'warn' : 'good';
  const bar = { good: 'bg-good', warn: 'bg-warn', bad: 'bg-bad' }[level];
  const text = { good: 'text-good-text', warn: 'text-warn-text', bad: 'text-bad-text' }[level];

  const shots = s?.screenshots;
  const projPct = s && s.limitBytes ? Math.min(100, (shots!.projectedBytes / s.limitBytes) * 100) : 0;

  return (
    <Card
      icon={IconDatabase}
      title="Storage used"
      subtitle="How much of the database the system is using"
      actions={
        <button className="btn btn-icon btn-sm" onClick={load} title="Refresh" aria-label="Refresh">
          <IconRefresh size={15} />
        </button>
      }
    >
      <ErrorBox error={error} />
      {!s ? (
        <Loading />
      ) : (
        <div className="flex flex-col gap-4">
          {/* headline bar */}
          <div>
            <div className="mb-1.5 flex flex-wrap items-end justify-between gap-2">
              <b className="text-2xl font-extrabold tabular-nums">
                {bytes(s.usedBytes)} <span className="text-sm font-semibold text-ink-2">of {bytes(s.limitBytes)}</span>
              </b>
              <span className={cn('text-sm font-bold tabular-nums', text)}>{pct}% used</span>
            </div>
            <div className="h-3 w-full overflow-hidden rounded-full bg-grid">
              <div className={cn('h-full rounded-full transition-[width] duration-700 ease-snappy', bar)} style={{ width: `${Math.max(pct, 0.6)}%` }} />
            </div>
            <p className="mt-1.5 text-xs text-ink-2">
              {level === 'good' && '✅ Plenty of room left.'}
              {level === 'warn' && '⚠️ Getting full — consider a longer capture interval or shorter retention.'}
              {level === 'bad' && '🔴 Almost full — increase the screenshot interval or lower retention now.'}
            </p>
          </div>

          {/* what is using it */}
          <div>
            <div className="mb-1.5 text-xs font-semibold text-ink-2">What is using it</div>
            <div className="flex flex-col gap-1">
              {s.collections
                .filter((c) => c.bytes > 0)
                .slice(0, 6)
                .map((c) => {
                  const w = s.usedBytes ? (c.bytes / s.usedBytes) * 100 : 0;
                  return (
                    <div key={c.name} className="flex items-center gap-2.5 text-xs">
                      <span className="w-28 flex-none truncate font-semibold">{COLLECTION_LABEL[c.name] || c.name}</span>
                      <span className="h-2 flex-1 overflow-hidden rounded-full bg-grid">
                        <span className="block h-full rounded-full bg-brand-grad" style={{ width: `${Math.max(w, 1)}%` }} />
                      </span>
                      <span className="w-16 flex-none text-right tabular-nums text-ink-2">{bytes(c.bytes)}</span>
                      <span className="w-20 flex-none text-right tabular-nums text-ink-3">{c.docs.toLocaleString()} rows</span>
                    </div>
                  );
                })}
            </div>
          </div>

          {/* screenshot growth forecast */}
          {shots && (
            <div className="rounded-xl border border-line bg-soft px-3.5 py-3 text-sm">
              <b className="block text-[13px]">📸 Screenshots</b>
              <p className="mt-1 text-xs text-ink-2">
                {shots.count.toLocaleString()} stored · about <b className="text-ink">{bytes(shots.avgBytes)}</b> each ·{' '}
                <b className="text-ink">{shots.perDay}</b> taken in the last 24 h · kept for <b className="text-ink">{shots.retentionDays} days</b>.
              </p>
              <p className="mt-1.5 text-xs text-ink-2">
                At this rate they will level off around <b className={cn(projPct >= 85 ? 'text-bad-text' : projPct >= 60 ? 'text-warn-text' : 'text-good-text')}>{bytes(shots.projectedBytes)}</b>{' '}
                ({Math.round(projPct)}% of the quota) once the oldest ones start expiring.
              </p>
            </div>
          )}
        </div>
      )}
    </Card>
  );
}

// Common capture intervals (seconds). "0" means screenshots are turned off.
const SHOT_PRESETS: ReadonlyArray<{ sec: number; label: string }> = [
  { sec: 60, label: 'Every 1 minute' },
  { sec: 120, label: 'Every 2 minutes' },
  { sec: 300, label: 'Every 5 minutes' },
  { sec: 600, label: 'Every 10 minutes' },
  { sec: 900, label: 'Every 15 minutes' },
  { sec: 1800, label: 'Every 30 minutes' },
  { sec: 3600, label: 'Every 1 hour' },
];

function ScreenshotCaptureCard() {
  const [cfg, setCfg] = useState<ScreenshotConfig | null>(null);
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);
  const { toast } = useFeedback();

  const load = useCallback(() => {
    api<ScreenshotConfig>('/screenshot-config')
      .then(setCfg)
      .catch((e) => setError(errMsg(e)));
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  // If another tab (or admin) changes the capture setting, follow along.
  useLive('settings', load);

  const save = async (body: ScreenshotConfig, note: string) => {
    setSaving(true);
    setError('');
    try {
      const next = await api<ScreenshotConfig>('/screenshot-config', { method: 'PUT', body });
      setCfg(next);
      toast.success(note);
    } catch (e) {
      setError(errMsg(e));
    } finally {
      setSaving(false);
    }
  };

  const interval = cfg?.screenshotIntervalSec ?? 300;
  const options = SHOT_PRESETS.some((p) => p.sec === interval)
    ? SHOT_PRESETS
    : [...SHOT_PRESETS, { sec: interval, label: `Every ${Math.round(interval / 60)} min` }].sort((a, b) => a.sec - b.sec);

  return (
    <Card icon={IconCamera} title="Screenshot capture" subtitle="How often every agent takes a screenshot">
      <ErrorBox error={error} />
      {!cfg ? (
        <Loading />
      ) : (
        <div className="flex flex-col gap-4">
          <div className="rounded-xl bg-brand-soft px-3.5 py-2.5 text-sm text-indigo-800">
            This applies to <b>all monitored PCs</b>. Running agents pick up the change within about a minute — no reinstall needed. Screenshots are skipped while a PC is idle.
          </div>

          {/* On / off */}
          <label className="flex cursor-pointer items-center justify-between gap-3 rounded-xl border border-line px-3.5 py-3">
            <span>
              <b className="block text-sm">Capture screenshots</b>
              <small className="text-xs text-ink-2">Turn screenshotting on or off for everyone</small>
            </span>
            <input
              type="checkbox"
              className="size-5"
              checked={cfg.screenshots}
              disabled={saving}
              onChange={(e) => save({ screenshots: e.target.checked, screenshotIntervalSec: cfg.screenshotIntervalSec }, e.target.checked ? 'Screenshots turned on' : 'Screenshots turned off')}
            />
          </label>

          {/* Interval */}
          <label className={cfg.screenshots ? 'flex flex-wrap items-center justify-between gap-3 rounded-xl border border-line px-3.5 py-3' : 'flex flex-wrap items-center justify-between gap-3 rounded-xl border border-line px-3.5 py-3 opacity-50'}>
            <span>
              <b className="block text-sm">Capture interval</b>
              <small className="text-xs text-ink-2">Time between screenshots on each PC</small>
            </span>
            <select
              className="font-semibold"
              value={interval}
              disabled={!cfg.screenshots || saving}
              onChange={(e) => save({ screenshots: true, screenshotIntervalSec: Number(e.target.value) }, `Screenshots: every ${Math.round(Number(e.target.value) / 60)} min`)}
            >
              {options.map((p) => (
                <option key={p.sec} value={p.sec}>
                  {p.label}
                </option>
              ))}
            </select>
          </label>

          <p className="text-xs text-ink-3">
            Currently: {cfg.screenshots ? <b className="text-ink">a screenshot every {Math.round(interval / 60)} minute{interval >= 120 ? 's' : ''} on every PC</b> : <b className="text-ink">screenshots are off</b>}.
          </p>
        </div>
      )}
    </Card>
  );
}
