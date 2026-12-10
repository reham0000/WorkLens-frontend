'use client';

import { useEffect, useRef, useState, type ReactNode } from 'react';
import { cn } from '@/lib/cn';
import { initials, scoreLevel, type ScoreKey } from '@/lib/format';
import type { ActiveCategory } from '@/lib/types';
import type { IconComponent } from './Icons';

const reducedMotion = (): boolean =>
  typeof window !== 'undefined' && !!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

/** Counts up from the previous value to the new one. */
export function AnimatedNumber({
  value,
  format = (v) => Math.round(v),
  duration = 900,
}: {
  value: number | string;
  format?: (v: number) => number | string;
  duration?: number;
}) {
  const target = Number(value) || 0;
  const [shown, setShown] = useState<number>(reducedMotion() ? target : 0);
  const from = useRef(reducedMotion() ? target : 0);

  useEffect(() => {
    if (reducedMotion()) {
      setShown(target);
      from.current = target;
      return;
    }
    const start = performance.now();
    const a = from.current;
    let raf = 0;
    const step = (t: number) => {
      const p = Math.min(1, (t - start) / duration);
      setShown(a + (target - a) * (1 - Math.pow(1 - p, 3)));
      if (p < 1) raf = requestAnimationFrame(step);
      else from.current = target;
    };
    raf = requestAnimationFrame(step);
    return () => {
      cancelAnimationFrame(raf);
      from.current = target;
    };
  }, [target, duration]);

  return <>{format(shown)}</>;
}

/* ---------- stat tile: each tone has its own color ---------- */
const TONES = {
  blue: { bar: 'from-blue-600 to-blue-400', icon: 'from-blue-600 to-blue-400 shadow-blue-500/30', tint: 'bg-blue-50' },
  green: { bar: 'from-emerald-600 to-emerald-400', icon: 'from-emerald-600 to-emerald-400 shadow-emerald-500/30', tint: 'bg-emerald-50' },
  red: { bar: 'from-red-600 to-red-400', icon: 'from-red-600 to-red-400 shadow-red-500/30', tint: 'bg-red-50' },
  purple: { bar: 'from-violet-600 to-violet-400', icon: 'from-violet-600 to-violet-400 shadow-violet-500/30', tint: 'bg-violet-50' },
  amber: { bar: 'from-amber-600 to-amber-400', icon: 'from-amber-600 to-amber-400 shadow-amber-500/30', tint: 'bg-amber-50' },
  teal: { bar: 'from-teal-600 to-teal-400', icon: 'from-teal-600 to-teal-400 shadow-teal-500/30', tint: 'bg-teal-50' },
  pink: { bar: 'from-pink-600 to-pink-400', icon: 'from-pink-600 to-pink-400 shadow-pink-500/30', tint: 'bg-pink-50' },
  slate: { bar: 'from-slate-500 to-slate-300', icon: 'from-slate-500 to-slate-400 shadow-slate-500/30', tint: 'bg-slate-50' },
};

export type Tone = keyof typeof TONES;

export function Stat({
  icon: Icon,
  label,
  value,
  sub,
  tone = 'slate',
  delay = 0,
}: {
  icon?: IconComponent;
  label: ReactNode;
  value: ReactNode;
  sub?: ReactNode;
  tone?: Tone;
  delay?: number;
}) {
  const t = TONES[tone] || TONES.slate;
  return (
    <div
      className="relative animate-fade-up overflow-hidden rounded-2xl border border-line bg-white px-[18px] py-4 shadow-card transition duration-300 ease-snappy hover:-translate-y-1 hover:shadow-lift"
      style={{ animationDelay: `${delay}ms` }}
    >
      <span className={cn('absolute inset-x-0 top-0 h-1 bg-gradient-to-r', t.bar)} />
      <span className={cn('absolute -right-8 -bottom-8 size-24 rounded-full opacity-50', t.tint)} />
      <div className="relative flex items-center justify-between">
        <span className="text-[13px] font-semibold text-ink-2">{label}</span>
        {Icon && (
          <span className={cn('grid size-[34px] place-items-center rounded-[10px] bg-gradient-to-br text-white shadow-md', t.icon)}>
            <Icon size={17} />
          </span>
        )}
      </div>
      <div className="relative mt-2 text-[28px] font-extrabold tracking-tight tabular-nums">{value}</div>
      {sub && <div className="relative mt-0.5 text-xs text-ink-2">{sub}</div>}
    </div>
  );
}

export function StatGrid({ children }: { children: ReactNode }) {
  return <div className="mb-[18px] grid grid-cols-[repeat(auto-fit,minmax(190px,1fr))] gap-3.5">{children}</div>;
}

export function Card({
  title,
  subtitle,
  icon: Icon,
  actions,
  children,
  className = '',
  flush = false,
  delay = 0,
}: {
  title?: ReactNode;
  subtitle?: ReactNode;
  icon?: IconComponent;
  actions?: ReactNode;
  children?: ReactNode;
  className?: string;
  flush?: boolean;
  delay?: number;
}) {
  return (
    <section
      className={cn(
        'mb-[18px] min-w-0 animate-fade-up rounded-2xl border border-line bg-white shadow-card transition-shadow duration-300 hover:shadow-lift',
        flush ? 'overflow-hidden' : 'p-5',
        className
      )}
      style={{ animationDelay: `${delay}ms` }}
    >
      {(title || actions) && (
        <div className={cn('mb-3.5 flex flex-wrap items-start justify-between gap-3', flush && 'px-5 pt-[18px]')}>
          <div className="flex items-center gap-2.5">
            {Icon && (
              <span className="grid size-8 flex-none place-items-center rounded-[10px] bg-brand-soft text-brand">
                <Icon size={16} />
              </span>
            )}
            <div>
              {title && <h2 className="text-[15px] font-semibold">{title}</h2>}
              {subtitle && <p className="mt-0.5 text-xs text-ink-2">{subtitle}</p>}
            </div>
          </div>
          {actions && <div className="no-print flex flex-wrap items-center gap-2">{actions}</div>}
        </div>
      )}
      {children}
    </section>
  );
}

export function Grid({ cols = '2', children }: { cols?: '2' | '3-1'; children: ReactNode }) {
  const layout = cols === '3-1' ? 'lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]' : 'lg:grid-cols-2';
  return <div className={cn('grid grid-cols-1 gap-[18px]', layout)}>{children}</div>;
}

/* ---------- hero banner with a plain-language verdict ---------- */
const HERO_TONES = {
  info: 'from-slate-800 to-indigo-800',
  good: 'from-emerald-800 to-teal-700',
  fair: 'from-amber-700 to-orange-800',
  low: 'from-rose-800 to-red-900',
};

export type HeroTone = keyof typeof HERO_TONES;

export function Hero({
  emoji,
  title,
  children,
  tone = 'info',
  side,
}: {
  emoji?: ReactNode;
  title?: ReactNode;
  children?: ReactNode;
  tone?: HeroTone;
  side?: ReactNode;
}) {
  return (
    <section
      className={cn(
        'relative mb-[18px] flex animate-fade-up flex-wrap items-center justify-between gap-6 overflow-hidden rounded-2xl bg-gradient-to-r px-6 py-5 text-white shadow-lg shadow-slate-900/15 print:bg-none print:text-ink',
        HERO_TONES[tone]
      )}
    >
      <span className="pointer-events-none absolute -top-20 -right-16 size-56 rounded-full bg-white/[0.06]" />
      <div className="relative z-10 flex min-w-0 flex-1 items-center gap-4">
        {emoji && (
          <span className="grid size-11 flex-none place-items-center rounded-xl bg-white/15 text-[24px] leading-none" aria-hidden>
            {emoji}
          </span>
        )}
        <div className="min-w-0">
          {title && <h2 className="mb-1 text-[19px] font-bold tracking-tight">{title}</h2>}
          <div className="max-w-3xl text-[14px] leading-relaxed text-white/85 print:text-ink [&_b]:font-semibold [&_b]:text-white print:[&_b]:text-ink">{children}</div>
        </div>
      </div>
      {side && <div className="relative z-10 flex flex-wrap items-center gap-3">{side}</div>}
    </section>
  );
}

export function HeroPill({ label, value }: { label: ReactNode; value: ReactNode }) {
  return (
    <div className="min-w-[108px] rounded-xl border border-white/20 bg-white/[0.12] px-4 py-2.5 backdrop-blur-sm">
      <small className="block text-xs text-white/80">{label}</small>
      <b className="block text-[20px] font-bold tabular-nums">{value}</b>
    </div>
  );
}

export function verdict(score: number, hasData = true): { tone: HeroTone; emoji: string; title: string } {
  if (!hasData) return { tone: 'info', emoji: '🗓️', title: 'No activity yet' };
  if (score >= 70) return { tone: 'good', emoji: '📈', title: 'Strong productivity' };
  if (score >= 40) return { tone: 'fair', emoji: '📊', title: 'Moderate productivity' };
  return { tone: 'low', emoji: '⚠️', title: 'Needs attention' };
}

/* ---------- score badge (number + word, never color alone) ---------- */
const BADGE: Record<ScoreKey, { wrap: string; num: string }> = {
  good: { wrap: 'bg-[#e7f7ea] text-good-text', num: 'bg-good text-white' },
  fair: { wrap: 'bg-[#fff5dc] text-warn-text', num: 'bg-warn text-[#0b0b0b]' },
  low: { wrap: 'bg-[#fdecec] text-bad-text', num: 'bg-bad text-white' },
};

export function ScoreBadge({ score }: { score: number }) {
  const lvl = scoreLevel(score);
  const s = BADGE[lvl.key];
  return (
    <span className={cn('inline-flex items-center gap-1.5 rounded-full py-[3px] pr-2.5 pl-1 text-xs font-semibold whitespace-nowrap', s.wrap)} title={`${lvl.label} (score ${score}/100)`}>
      <span className={cn('inline-grid h-[22px] min-w-7 place-items-center rounded-full px-1 text-xs tabular-nums', s.num)}>{score}</span>
      {lvl.label}
    </span>
  );
}

/* ---------- circular score gauge ---------- */
const RING: Record<ScoreKey, string> = { good: 'stroke-good', fair: 'stroke-warn', low: 'stroke-bad' };

export function ScoreRing({ score, size = 132, stroke = 12, onDark = false }: { score: number; size?: number; stroke?: number; onDark?: boolean }) {
  const lvl = scoreLevel(score);
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  const [offset, setOffset] = useState(c);
  useEffect(() => {
    const t = setTimeout(() => setOffset(c * (1 - Math.max(0, Math.min(100, score)) / 100)), 60);
    return () => clearTimeout(t);
  }, [score, c]);

  return (
    <div className="relative inline-block flex-none" style={{ width: size, height: size }} role="img" aria-label={`Score ${score} out of 100, ${lvl.label}`}>
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} className="block">
        <circle className={onDark ? 'stroke-white/25' : 'stroke-grid'} cx={size / 2} cy={size / 2} r={r} strokeWidth={stroke} fill="none" />
        <circle
          className={cn('transition-[stroke-dashoffset] duration-[1100ms] ease-snappy', onDark ? 'stroke-white' : RING[lvl.key])}
          cx={size / 2}
          cy={size / 2}
          r={r}
          strokeWidth={stroke}
          fill="none"
          strokeLinecap="round"
          strokeDasharray={c}
          strokeDashoffset={offset}
          transform={`rotate(-90 ${size / 2} ${size / 2})`}
        />
      </svg>
      <div className="absolute inset-0 grid place-content-center text-center">
        <b className="text-3xl leading-none font-extrabold tabular-nums">
          <AnimatedNumber value={score} />
        </b>
        <span className={cn('mt-1 text-xs font-semibold', onDark ? 'text-white/90' : 'text-ink-2')}>{lvl.label}</span>
      </div>
    </div>
  );
}

/* ---------- avatar with a stable color per name ---------- */
const AVATAR_COLORS = [
  'bg-blue-100 text-blue-700',
  'bg-violet-100 text-violet-700',
  'bg-pink-100 text-pink-700',
  'bg-green-100 text-green-700',
  'bg-orange-100 text-orange-700',
  'bg-cyan-100 text-cyan-700',
  'bg-yellow-100 text-yellow-700',
  'bg-indigo-100 text-indigo-700',
];

function avatarColor(name: string | null | undefined): string {
  let h = 0;
  for (const ch of String(name || '')) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  return AVATAR_COLORS[h % AVATAR_COLORS.length];
}

export function Avatar({ name, online, size }: { name: string; online?: boolean; size?: 'lg' | string }) {
  const lg = size === 'lg';
  return (
    <span
      className={cn(
        'relative inline-grid flex-none place-items-center font-extrabold',
        lg ? 'size-16 rounded-[18px] text-[22px]' : 'size-9 rounded-xl text-[13px]',
        avatarColor(name)
      )}
    >
      {initials(name)}
      {online !== undefined && (
        <i className={cn('absolute -right-0.5 -bottom-0.5 size-3 rounded-full border-2 border-white', online ? 'animate-pulse-dot bg-good' : 'bg-axis')} />
      )}
    </span>
  );
}

export function StatusPill({ online, text, light = false }: { online?: boolean; text?: ReactNode; light?: boolean }) {
  return (
    <span className={cn('inline-flex items-center gap-1.5 text-xs whitespace-nowrap', online ? 'font-semibold' : '', light ? 'text-white' : online ? 'text-good-text' : 'text-ink-2')}>
      <i className={cn('size-2 rounded-full', online ? 'animate-pulse-dot bg-good' : 'bg-axis')} />
      {text ?? (online ? 'Online' : 'Offline')}
    </span>
  );
}

/* ---------- universal spinner ---------- */
const SPINNER_PX: Record<'xs' | 'sm' | 'md' | 'lg' | 'xl', number> = { xs: 14, sm: 18, md: 26, lg: 40, xl: 56 };

/**
 * Three bouncing dots. Tints to the current text color, so set a color with a
 * class (defaults to brand). Use it anywhere:
 *   <Spinner />                      // default, brand
 *   <Spinner size="sm" />            // inside a button
 *   <Spinner size={22} className="text-white" />
 */
export function Spinner({ size = 'md', className }: { size?: keyof typeof SPINNER_PX | number; className?: string }) {
  const px = typeof size === 'number' ? size : SPINNER_PX[size];
  const dot = Math.max(4, Math.round(px * 0.3));
  return (
    <span
      role="status"
      aria-label="Loading"
      className={cn('inline-flex shrink-0 items-center text-brand', className)}
      style={{ gap: Math.max(2, Math.round(px * 0.16)), height: dot }}
    >
      {[0, 1, 2].map((i) => (
        <span
          key={i}
          className="animate-dot-bounce rounded-full bg-current"
          style={{ width: dot, height: dot, animationDelay: `${i * 0.16}s` }}
        />
      ))}
    </span>
  );
}

/**
 * Centered spinner with a label, for a section/card that is still loading.
 *   <Loading />                      // in-card placeholder
 *   <Loading text="Saving…" />
 *   <Loading full />                 // fills most of the screen (page load)
 *   <Loading overlay />              // covers the nearest positioned parent
 */
export function Loading({
  text = 'Loading…',
  size = 'lg',
  full = false,
  overlay = false,
}: {
  text?: string;
  size?: keyof typeof SPINNER_PX | number;
  full?: boolean;
  overlay?: boolean;
}) {
  const body = (
    <div className={cn('flex w-full flex-col items-center justify-center gap-3 text-ink-2', !overlay && (full ? 'min-h-[70vh]' : 'py-9'))}>
      <Spinner size={size} />
      {text && <span className="text-sm font-medium">{text}</span>}
    </div>
  );
  if (!overlay) return body;
  return <div className="absolute inset-0 z-20 grid place-items-center rounded-[inherit] bg-white/70 backdrop-blur-sm">{body}</div>;
}

export function Empty({ children }: { children: ReactNode }) {
  return <p className="py-7 text-center text-ink-2">{children}</p>;
}

const ALERT = {
  error: 'border-[#f6caca] bg-[#fdecec] text-bad-text',
  success: 'border-[#bfe8c6] bg-[#e7f7ea] text-good-text',
  info: 'border-[#d6d9fb] bg-brand-soft text-indigo-800',
};

export type AlertType = keyof typeof ALERT;

export function Alert({ type = 'info', children }: { type?: AlertType; children: ReactNode }) {
  return <div className={cn('mb-4 animate-fade-up rounded-xl border px-3.5 py-3', ALERT[type])}>{children}</div>;
}

export function ErrorBox({ error }: { error?: string }) {
  return error ? <Alert type="error">{error}</Alert> : null;
}

/* ---------- segmented control ---------- */
export interface SegOption {
  key: string;
  label: ReactNode;
  count?: number;
}

export function Segmented({ options, value, onChange }: { options: SegOption[]; value?: string; onChange: (key: string) => void }) {
  return (
    <span className="inline-flex gap-0.5 rounded-[11px] bg-[#eceef6] p-[3px]">
      {options.map((o) => (
        <button
          key={o.key}
          onClick={() => onChange(o.key)}
          className={cn(
            'inline-flex cursor-pointer items-center gap-1.5 rounded-lg px-3 py-1.5 font-semibold transition',
            value === o.key ? 'bg-white text-brand shadow-sm' : 'text-ink-2 hover:bg-white/60'
          )}
        >
          {o.label}
          {o.count !== undefined && (
            <span className={cn('min-w-5 rounded-full px-1.5 text-center text-[11px] leading-[18px]', value === o.key ? 'bg-brand-soft text-brand' : 'bg-[#e1e4f0] text-ink-2')}>
              {o.count}
            </span>
          )}
        </button>
      ))}
    </span>
  );
}

/* ---------- productive / neutral / unproductive label buttons ---------- */
const LABEL_ON: Record<ActiveCategory, string> = {
  productive: 'border-cat-productive bg-cat-productive text-white',
  neutral: 'border-[#7d7d7d] bg-[#7d7d7d] text-white',
  unproductive: 'border-cat-unproductive bg-cat-unproductive text-white',
};

const ACTIVE_LABELS: ActiveCategory[] = ['productive', 'neutral', 'unproductive'];

export function LabelButtons({ value, onChange }: { value?: string; onChange: (label: ActiveCategory) => void }) {
  return (
    <div className="flex gap-1">
      {ACTIVE_LABELS.map((l) => (
        <button key={l} className={cn('btn btn-sm', value === l && LABEL_ON[l])} onClick={() => onChange(l)}>
          {l[0].toUpperCase() + l.slice(1, 4)}
        </button>
      ))}
    </div>
  );
}

export function SearchInput({
  value,
  onChange,
  placeholder = 'Search…',
  className = 'w-60',
}: {
  value: string;
  onChange: (v: string) => void;
  placeholder?: string;
  className?: string;
}) {
  return (
    <span className="relative inline-flex items-center">
      <svg className="pointer-events-none absolute left-2.5 text-ink-3" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden>
        <circle cx="11" cy="11" r="7" />
        <path d="m21 21-4.35-4.35" />
      </svg>
      <input className={cn('pl-8', className)} placeholder={placeholder} value={value} onChange={(e) => onChange(e.target.value)} />
    </span>
  );
}
