'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { cn } from '@/lib/cn';
import { today } from '@/lib/format';
import { IconCalendar, IconChevronLeft, IconChevronRight } from './Icons';

/* ---------- local-date helpers (plain 'YYYY-MM-DD' strings, no timezone surprises) ---------- */

const pad = (n: number) => String(n).padStart(2, '0');
const ymd = (y: number, m: number, d: number) => `${y}-${pad(m + 1)}-${pad(d)}`;

function parts(date: string): { y: number; m: number; d: number } {
  const [y, m, d] = date.split('-').map(Number);
  return { y, m: (m || 1) - 1, d: d || 1 };
}

const monthLabel = (y: number, m: number) => new Date(y, m, 1).toLocaleDateString('en-GB', { month: 'long', year: 'numeric' });

const WEEKDAYS = ['Su', 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa'];

/** Pretty text for the button: "Today", "Yesterday", or "10 Dec 2026". */
function label(date: string): string {
  const t = today();
  if (date === t) return 'Today';
  const y = new Date();
  y.setDate(y.getDate() - 1);
  if (date === ymd(y.getFullYear(), y.getMonth(), y.getDate())) return 'Yesterday';
  const { y: yy, m, d } = parts(date);
  return new Date(yy, m, d).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });
}

export interface DatePickerProps {
  value: string;
  onChange: (date: string) => void;
  /** Latest selectable day (YYYY-MM-DD). Defaults to today. */
  max?: string;
  /** Earliest selectable day (YYYY-MM-DD). */
  min?: string;
  /** Which edge the calendar lines up with. */
  align?: 'left' | 'right';
  label?: string;
  className?: string;
}

/**
 * One reusable date field for the whole dashboard: a button showing the chosen day
 * that opens a styled calendar. Replaces the browser's native date input.
 */
export default function DatePicker({ value, onChange, max = today(), min, align = 'left', label: aria = 'Date', className = '' }: DatePickerProps) {
  const [open, setOpen] = useState(false);
  const [view, setView] = useState(() => parts(value));
  const box = useRef<HTMLDivElement>(null);

  // follow the selected day whenever the calendar is (re)opened or the value changes outside
  useEffect(() => {
    const p = parts(value);
    setView((v) => (v.y === p.y && v.m === p.m ? v : { ...p }));
  }, [value]);

  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => {
      if (box.current && !box.current.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(false);
    document.addEventListener('mousedown', onDown);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onDown);
      document.removeEventListener('keydown', onKey);
    };
  }, [open]);

  const days = useMemo(() => {
    const first = new Date(view.y, view.m, 1);
    const inMonth = new Date(view.y, view.m + 1, 0).getDate();
    const lead = first.getDay();
    const weeks = Math.ceil((lead + inMonth) / 7);
    return Array.from({ length: weeks * 7 }, (_, i) => new Date(view.y, view.m, 1 - lead + i));
  }, [view]);

  const t = today();
  const monthStart = ymd(view.y, view.m, 1);
  const prevDisabled = Boolean(min) && monthStart <= min!;
  const nextDisabled = ymd(view.y, view.m + 1, 1) > max;

  const step = (dir: number) => setView((v) => ({ ...v, ...parts(ymd(v.y, v.m + dir, 1)) }));

  function pick(date: string) {
    if (date > max || (min && date < min)) return;
    onChange(date);
    setOpen(false);
  }

  return (
    <div className={cn('relative', className)} ref={box}>
      <button
        type="button"
        className={cn('btn gap-2 font-semibold whitespace-nowrap', open && 'border-brand ring-3 ring-brand/15')}
        onClick={() => {
          if (!open) setView(parts(value)); // reopen on the selected day's month
          setOpen((o) => !o);
        }}
        aria-label={aria}
        aria-haspopup="dialog"
        aria-expanded={open}
      >
        <IconCalendar size={16} className="text-brand" />
        {label(value)}
      </button>

      {open && (
        <div
          role="dialog"
          aria-label={aria}
          className={cn(
            'absolute top-[calc(100%+6px)] z-50 w-[278px] animate-dialog-in rounded-2xl border border-line bg-white p-3 shadow-lift',
            align === 'right' ? 'right-0' : 'left-0'
          )}
        >
          {/* month navigation */}
          <div className="mb-2 flex items-center justify-between gap-1">
            <button type="button" className="btn btn-icon btn-sm" onClick={() => step(-1)} disabled={prevDisabled} aria-label="Previous month">
              <IconChevronLeft size={16} />
            </button>
            <b className="text-sm">{monthLabel(view.y, view.m)}</b>
            <button type="button" className="btn btn-icon btn-sm" onClick={() => step(1)} disabled={nextDisabled} aria-label="Next month">
              <IconChevronRight size={16} />
            </button>
          </div>

          {/* weekday row */}
          <div className="grid grid-cols-7 gap-0.5 pb-1">
            {WEEKDAYS.map((w) => (
              <span key={w} className="grid h-7 place-items-center text-[11px] font-semibold tracking-wide text-ink-3">
                {w}
              </span>
            ))}
          </div>

          {/* days */}
          <div className="grid grid-cols-7 gap-0.5">
            {days.map((d) => {
              const key = ymd(d.getFullYear(), d.getMonth(), d.getDate());
              const otherMonth = d.getMonth() !== view.m;
              const disabled = key > max || (min ? key < min : false);
              const selected = key === value;
              const isToday = key === t;
              return (
                <button
                  key={key}
                  type="button"
                  disabled={disabled}
                  onClick={() => pick(key)}
                  aria-current={selected ? 'date' : undefined}
                  className={cn(
                    'grid h-9 cursor-pointer place-items-center rounded-[10px] text-[13px] tabular-nums transition duration-150 ease-snappy',
                    selected
                      ? 'bg-brand-grad font-bold text-white shadow-md shadow-brand/30'
                      : disabled
                        ? 'cursor-not-allowed text-ink-3/40'
                        : otherMonth
                          ? 'text-ink-3 hover:bg-soft'
                          : 'text-ink hover:bg-brand-soft hover:text-brand',
                    !selected && isToday && 'font-bold text-brand ring-1 ring-brand/40 ring-inset'
                  )}
                >
                  {d.getDate()}
                </button>
              );
            })}
          </div>

          {/* quick action */}
          <div className="mt-2 flex items-center justify-between border-t border-line pt-2">
            <span className="text-[11px] text-ink-3">{monthLabel(view.y, view.m)}</span>
            <button type="button" className="btn btn-sm" onClick={() => pick(t > max ? max : t)}>
              Today
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
