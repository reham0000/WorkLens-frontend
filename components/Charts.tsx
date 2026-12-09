'use client';

import { useEffect, useState, type ReactNode } from 'react';
import { cn } from '@/lib/cn';
import { CAT_BG, CATS, catLabel, dur, time } from '@/lib/format';
import type { CatData, Category, TimelineBlock } from '@/lib/types';

export interface Tooltip {
  show: (e: { clientX: number; clientY: number }, content: ReactNode) => void;
  hide: () => void;
  node: ReactNode;
}

/* ---------- tooltip ---------- */
export function useTooltip(): Tooltip {
  const [tip, setTip] = useState<{ x: number; y: number; content: ReactNode } | null>(null);
  const show = (e: { clientX: number; clientY: number }, content: ReactNode) => {
    const x = Math.min(e.clientX + 14, window.innerWidth - 300);
    const y = Math.min(e.clientY + 14, window.innerHeight - 160);
    setTip({ x, y, content });
  };
  const hide = () => setTip(null);
  const node = tip ? (
    <div
      className="pointer-events-none fixed z-[400] max-w-[300px] animate-fade-in rounded-[10px] bg-gray-900 px-3 py-2 text-xs leading-relaxed text-white shadow-2xl"
      style={{ left: tip.x, top: tip.y }}
    >
      {tip.content}
    </div>
  ) : null;
  return { show, hide, node };
}

export function Swatch({ cat }: { cat: Category }) {
  return <i className={cn('inline-block size-2.5 flex-none rounded-[3px]', CAT_BG[cat])} />;
}

export function TipRows({ title, data, withIdle = true }: { title?: ReactNode; data: CatData; withIdle?: boolean }) {
  return (
    <>
      {title && <div className="mb-0.5 font-semibold">{title}</div>}
      {CATS.filter((c) => withIdle || c.key !== 'idle').map((c) => (
        <div className="flex items-center justify-between gap-3.5" key={c.key}>
          <span className="inline-flex items-center gap-1.5">
            <Swatch cat={c.key} /> {c.label}
          </span>
          <span className="tabular-nums">{dur(data[`${c.key}Sec`])}</span>
        </div>
      ))}
    </>
  );
}

/* ---------- legend ---------- */
export function Legend({ withIdle = true }: { withIdle?: boolean }) {
  return (
    <div className="mb-3 flex flex-wrap gap-4 text-xs text-ink-2">
      {CATS.filter((c) => withIdle || c.key !== 'idle').map((c) => (
        <span className="inline-flex items-center gap-1.5" key={c.key}>
          <Swatch cat={c.key} /> {c.label}
        </span>
      ))}
    </div>
  );
}

export function CategoryChip({ label }: { label: Category }) {
  return (
    <span className="inline-flex items-center gap-1.5 text-xs whitespace-nowrap">
      <Swatch cat={label} /> {catLabel(label)}
    </span>
  );
}

/* ---------- 100% stacked bar ---------- */
export function StackedBar({
  data,
  tooltip,
  title,
  withIdle = true,
  height = 10,
}: {
  data: CatData;
  tooltip?: Tooltip;
  title?: ReactNode;
  withIdle?: boolean;
  height?: number;
}) {
  const cats = CATS.filter((c) => withIdle || c.key !== 'idle');
  const total = cats.reduce((s, c) => s + (data[`${c.key}Sec`] || 0), 0);
  if (!total) return <div className="w-full min-w-[120px] rounded bg-grid" style={{ height }} />;
  const parts = cats.filter((c) => (data[`${c.key}Sec`] || 0) > 0);
  return (
    <div
      className="flex w-full min-w-[120px] origin-left animate-grow-x gap-0.5 hover:brightness-105"
      style={{ height }}
      onMouseMove={tooltip ? (e) => tooltip.show(e, <TipRows title={title} data={data} withIdle={withIdle} />) : undefined}
      onMouseLeave={tooltip?.hide}
    >
      {parts.map((c, i) => (
        <div
          key={c.key}
          className={cn('h-full', CAT_BG[c.key], i === 0 && 'rounded-l', i === parts.length - 1 && 'rounded-r')}
          style={{ width: `${(data[`${c.key}Sec`] / total) * 100}%` }}
        />
      ))}
    </div>
  );
}

/* ---------- stacked columns (per day / per hour) ---------- */
function niceMax(v: number): number {
  if (v <= 0) return 3600;
  const hours = v / 3600;
  const steps = [0.5, 1, 2, 4, 6, 8, 10, 12, 16, 20, 24, 40, 60, 80, 100, 150, 200, 300, 500, 1000];
  return (steps.find((s) => s >= hours) ?? Math.ceil(hours)) * 3600;
}

export interface ColumnItem {
  key: string | number;
  label: ReactNode;
  tickLabel?: ReactNode;
  data: CatData;
}

/** items: [{ key, label, tickLabel, data }] */
export function StackedColumns({
  items,
  tooltip,
  max,
  height = 200,
  withIdle = true,
}: {
  items: ColumnItem[];
  tooltip: Tooltip;
  max?: number;
  height?: number;
  withIdle?: boolean;
}) {
  const cats = CATS.filter((c) => withIdle || c.key !== 'idle');
  const totalOf = (d: CatData) => cats.reduce((s, c) => s + (d[`${c.key}Sec`] || 0), 0);
  const top = max ?? niceMax(Math.max(0, ...items.map((i) => totalOf(i.data))));

  return (
    <div className="grid grid-cols-[44px_1fr] gap-1.5">
      <div className="flex flex-col justify-between text-right text-[11px] text-ink-2" style={{ height }}>
        <span>{dur(top)}</span>
        <span>{dur(top / 2)}</span>
        <span>0</span>
      </div>
      <div className="relative flex items-end gap-[3px] border-b border-axis" style={{ height }}>
        <div className="absolute inset-x-0 top-0 border-t border-dashed border-grid" />
        <div className="absolute inset-x-0 top-1/2 border-t border-dashed border-grid" />
        {items.map((it, i) => (
          <div
            key={it.key}
            className="relative flex h-full flex-1 origin-bottom animate-grow-y flex-col-reverse gap-0.5 rounded-t-md transition-colors hover:bg-brand/5"
            style={{ animationDelay: `${i * 30}ms` }}
            onMouseMove={(e) => tooltip.show(e, <TipRows title={it.label} data={it.data} withIdle={withIdle} />)}
            onMouseLeave={tooltip.hide}
          >
            {cats.map((c) => {
              const v = it.data[`${c.key}Sec`] || 0;
              return v > 0 ? <div key={c.key} className={cn('last:rounded-t', CAT_BG[c.key])} style={{ height: `${Math.min(v / top, 1) * 100}%` }} /> : null;
            })}
          </div>
        ))}
      </div>
      <div className="col-start-2 flex gap-[3px] text-[11px] text-ink-2">
        {items.map((it) => (
          <span key={it.key} className="flex-1 overflow-hidden text-center whitespace-nowrap">
            {it.tickLabel ?? ''}
          </span>
        ))}
      </div>
    </div>
  );
}

/* ---------- donut (part of whole, max 4 parts) ---------- */
const DONUT_COLORS: Record<Category, string> = {
  productive: 'var(--color-cat-productive)',
  neutral: 'var(--color-cat-neutral)',
  unproductive: 'var(--color-cat-unproductive)',
  idle: 'url(#hatch-idle)',
};

export function Donut({
  data,
  tooltip,
  size = 180,
  stroke = 26,
  center,
}: {
  data: CatData;
  tooltip?: Tooltip;
  size?: number;
  stroke?: number;
  center?: ReactNode;
}) {
  const parts = CATS.map((c) => ({ ...c, value: data[`${c.key}Sec`] || 0 })).filter((p) => p.value > 0);
  const total = parts.reduce((s, p) => s + p.value, 0);
  const r = (size - stroke) / 2;
  const circ = 2 * Math.PI * r;
  const gap = parts.length > 1 ? 3 : 0; // surface gap between segments
  const [drawn, setDrawn] = useState(false);
  useEffect(() => {
    const t = setTimeout(() => setDrawn(true), 60);
    return () => clearTimeout(t);
  }, []);

  let acc = 0;
  return (
    <div className="relative flex-none" style={{ width: size, height: size }}>
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} className="block" role="img" aria-label="Time split">
        <defs>
          <pattern id="hatch-idle" width="5" height="5" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
            <rect width="5" height="5" fill="#e7e7e7" />
            <rect width="1.4" height="5" fill="#c4c4c4" />
          </pattern>
        </defs>
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="var(--color-grid)" strokeWidth={stroke} />
        {total > 0 &&
          parts.map((p) => {
            const len = (p.value / total) * circ;
            const dash = Math.max(len - gap, 0.5);
            const offset = -acc;
            acc += len;
            return (
              <circle
                key={p.key}
                className="transition-[stroke-dasharray] duration-1000 ease-snappy hover:opacity-85"
                cx={size / 2}
                cy={size / 2}
                r={r}
                fill="none"
                stroke={DONUT_COLORS[p.key]}
                strokeWidth={stroke}
                strokeDasharray={drawn ? `${dash} ${circ - dash}` : `0 ${circ}`}
                strokeDashoffset={offset}
                transform={`rotate(-90 ${size / 2} ${size / 2})`}
                onMouseMove={tooltip ? (e) => tooltip.show(e, <TipRows title="Time split" data={data} />) : undefined}
                onMouseLeave={tooltip?.hide}
              />
            );
          })}
      </svg>
      {center && <div className="absolute inset-0 grid place-content-center text-center">{center}</div>}
    </div>
  );
}

/* ---------- day timeline ---------- */
export function Timeline({ timeline, tooltip }: { timeline: TimelineBlock[]; tooltip: Tooltip }) {
  if (!timeline.length) return <p className="py-7 text-center text-ink-2">No activity recorded on this day.</p>;
  const first = new Date(timeline[0].start).getTime();
  const last = new Date(timeline[timeline.length - 1].end).getTime();
  const span = Math.max(last - first, 60000);
  const ticks = 6;

  return (
    <div>
      <div className="relative h-[34px] overflow-hidden rounded-[10px] bg-grid">
        {timeline.map((b, i) => {
          const s = new Date(b.start).getTime();
          const e = new Date(b.end).getTime();
          return (
            <div
              key={i}
              className={cn('absolute inset-y-0 animate-fade-in transition hover:brightness-110', CAT_BG[b.label])}
              style={{ animationDelay: `${Math.min(i * 12, 600)}ms`, left: `${((s - first) / span) * 100}%`, width: `max(1px, ${((e - s) / span) * 100}%)` }}
              onMouseMove={(ev) =>
                tooltip.show(
                  ev,
                  <>
                    <div className="mb-0.5 font-semibold">
                      {time(b.start)} – {time(b.end)} · {dur(b.seconds)}
                    </div>
                    <div className="inline-flex items-center gap-1.5">
                      <Swatch cat={b.label} /> {catLabel(b.label)}
                    </div>
                    {b.label !== 'idle' && (
                      <div className="text-gray-300">
                        {b.app} · {b.title?.slice(0, 80)}
                      </div>
                    )}
                  </>
                )
              }
              onMouseLeave={tooltip.hide}
            />
          );
        })}
      </div>
      <div className="mt-1.5 flex justify-between text-[11px] text-ink-2">
        {Array.from({ length: ticks + 1 }, (_, i) => (
          <span key={i}>{time(new Date(first + (span * i) / ticks))}</span>
        ))}
      </div>
    </div>
  );
}

/* ---------- ranked list ---------- */
const MEDALS = ['bg-gradient-to-br from-amber-300 to-amber-500 text-white', 'bg-gradient-to-br from-slate-300 to-slate-400 text-white', 'bg-gradient-to-br from-orange-300 to-orange-700 text-white'];

export interface RankItem {
  key: string;
  main: ReactNode;
  side: ReactNode;
}

export function RankList({ items, medals = false }: { items: RankItem[]; medals?: boolean }) {
  return (
    <ol className="m-0 list-none p-0">
      {items.map((it, i) => (
        <li
          key={it.key}
          className="grid animate-fade-up grid-cols-[28px_minmax(0,1fr)_auto] items-center gap-2.5 rounded-[10px] px-1.5 py-2.5 transition-colors hover:bg-soft"
          style={{ animationDelay: `${Math.min(i * 50, 300)}ms` }}
        >
          <span className={cn('grid size-[26px] place-items-center rounded-lg text-xs font-bold', medals && i < 3 ? MEDALS[i] : 'bg-[#eceef6] text-ink-2')}>{i + 1}</span>
          <span className="min-w-0">{it.main}</span>
          <span>{it.side}</span>
        </li>
      ))}
    </ol>
  );
}
