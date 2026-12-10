import type { Category } from './types';

export function dur(sec: number): string {
  sec = Math.round(sec || 0);
  const h = Math.floor(sec / 3600);
  const m = Math.floor((sec % 3600) / 60);
  if (h) return `${h}h ${m}m`;
  if (m) return `${m}m`;
  return `${sec}s`;
}

/** Human-readable file size: 812 KB, 4.3 MB, 1.21 GB */
export function bytes(n: number): string {
  const b = Math.max(0, n || 0);
  const mb = b / 1048576;
  if (mb >= 1024) return `${(mb / 1024).toFixed(2)} GB`;
  if (mb >= 1) return `${mb.toFixed(1)} MB`;
  if (b >= 1024) return `${Math.round(b / 1024)} KB`;
  return `${Math.round(b)} B`;
}

type DateInput = string | number | Date | null | undefined;

export function time(d: DateInput): string {
  if (!d) return '—';
  return new Date(d).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
}

export function ago(d: DateInput): string {
  if (!d) return 'Never';
  const s = (Date.now() - new Date(d).getTime()) / 1000;
  if (s < 60) return 'Just now';
  if (s < 3600) return `${Math.floor(s / 60)} min ago`;
  if (s < 86400) return `${Math.floor(s / 3600)} h ago`;
  return new Date(d).toLocaleDateString();
}

/** Local 'YYYY-MM-DD' */
export function today(): string {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

export function addDays(dateStr: string, n: number): string {
  const d = new Date(`${dateStr}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}

/** '2026-12-08' -> 'Tue, 8 Dec' */
export function prettyDate(
  dateStr: string,
  opts: Intl.DateTimeFormatOptions = { weekday: 'short', day: 'numeric', month: 'short' }
): string {
  return new Date(`${dateStr}T00:00:00`).toLocaleDateString('en-GB', opts);
}

export function rangeLabel(from: string, to: string): string {
  if (from === to) return prettyDate(from, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
  return `${prettyDate(from, { day: 'numeric', month: 'short' })} – ${prettyDate(to, { day: 'numeric', month: 'short', year: 'numeric' })}`;
}

export function hourLabel(h: number): string {
  return `${h % 12 || 12}${h < 12 ? 'am' : 'pm'}`;
}

export function initials(name: string | null | undefined): string {
  return String(name || '?')
    .replace(/\(.*?\)/g, '') // drop "(demo)" etc.
    .split(/[^\p{L}\p{N}]+/u)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0].toUpperCase())
    .join('');
}

export type ScoreKey = 'good' | 'fair' | 'low';

export function scoreLevel(score: number): { key: ScoreKey; label: string } {
  if (score >= 70) return { key: 'good', label: 'Good' };
  if (score >= 40) return { key: 'fair', label: 'Fair' };
  return { key: 'low', label: 'Low' };
}

export const CATS: ReadonlyArray<{ key: Category; label: string }> = [
  { key: 'productive', label: 'Productive' },
  { key: 'neutral', label: 'Neutral' },
  { key: 'unproductive', label: 'Unproductive' },
  { key: 'idle', label: 'Idle' },
];

export const catLabel = (key: string): string => CATS.find((c) => c.key === key)?.label ?? key;

/** Tailwind background class for each category (full strings so Tailwind can find them). */
export const CAT_BG: Record<Category, string> = {
  productive: 'bg-cat-productive',
  neutral: 'bg-cat-neutral',
  unproductive: 'bg-cat-unproductive',
  idle: 'bg-idle',
};
