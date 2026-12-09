'use client';

import { useEffect, useState, type Dispatch, type SetStateAction } from 'react';
import { addDays, today } from './format';
import type { DateRange } from './types';

const KEY = 'om_range';

export const PRESETS: ReadonlyArray<{ key: string; label: string }> = [
  { key: 'today', label: 'Today' },
  { key: 'yesterday', label: 'Yesterday' },
  { key: '7d', label: 'Last 7 days' },
  { key: '30d', label: 'Last 30 days' },
  { key: 'month', label: 'This month' },
  { key: 'lastmonth', label: 'Last month' },
  { key: 'custom', label: 'Custom range' },
];

export function presetRange(key: string): { from: string; to: string } {
  const t = today();
  switch (key) {
    case 'yesterday': {
      const y = addDays(t, -1);
      return { from: y, to: y };
    }
    case '7d':
      return { from: addDays(t, -6), to: t };
    case '30d':
      return { from: addDays(t, -29), to: t };
    case 'month':
      return { from: `${t.slice(0, 8)}01`, to: t };
    case 'lastmonth': {
      const end = addDays(`${t.slice(0, 8)}01`, -1);
      return { from: `${end.slice(0, 8)}01`, to: end };
    }
    default:
      return { from: t, to: t };
  }
}

/** Date range shared across pages (kept for the browser session). */
export function useDateRange(defaultPreset = 'today'): [DateRange, Dispatch<SetStateAction<DateRange>>] {
  const [range, setRange] = useState<DateRange>(() => {
    try {
      const saved = JSON.parse(sessionStorage.getItem(KEY) || 'null') as DateRange | null;
      // A range saved on an earlier day is stale — start fresh on the default (usually "today").
      if (saved?.savedOn === today()) {
        if (saved.preset === 'custom' && saved.from && saved.to) return saved;
        if (saved.preset) return { preset: saved.preset, ...presetRange(saved.preset) };
      }
    } catch {}
    return { preset: defaultPreset, ...presetRange(defaultPreset) };
  });

  useEffect(() => {
    sessionStorage.setItem(KEY, JSON.stringify({ ...range, savedOn: today() }));
  }, [range]);

  return [range, setRange];
}
