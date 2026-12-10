'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import Shell, { PageHeader } from '@/components/Shell';
import { Card, ErrorBox, Loading } from '@/components/UI';
import { IconBell, IconCamera } from '@/components/Icons';
import { api, errMsg } from '@/lib/api';
import { useFeedback } from '@/components/Feedback';
import type { ScreenshotConfig } from '@/lib/types';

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

  useEffect(() => {
    api<ScreenshotConfig>('/screenshot-config')
      .then(setCfg)
      .catch((e) => setError(errMsg(e)));
  }, []);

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
