'use client';

import { PRESETS, presetRange } from '@/lib/useDateRange';
import { addDays, today } from '@/lib/format';
import type { DateRange } from '@/lib/types';
import { IconCalendar, IconChevronLeft, IconChevronRight } from './Icons';
import DatePicker from './DatePicker';

/** Preset dropdown + from/to inputs. value = { preset, from, to } */
export default function DateRangePicker({ value, onChange }: { value: DateRange; onChange: (r: DateRange) => void }) {
  const max = today();

  function setPreset(preset: string) {
    if (preset === 'custom') onChange({ ...value, preset });
    else onChange({ preset, ...presetRange(preset) });
  }

  function setDates(from: string, to: string) {
    if (from > to) [from, to] = [to, from];
    onChange({ preset: 'custom', from, to });
  }

  // move the whole range back/forward by its own length
  function shift(dir: number) {
    const len = Math.round((new Date(value.to).getTime() - new Date(value.from).getTime()) / 86400000) + 1;
    const from = addDays(value.from, dir * len);
    const to = addDays(value.to, dir * len);
    if (to > max) return;
    onChange({ preset: 'custom', from, to });
  }

  return (
    <div className="flex flex-wrap items-center gap-1.5">
      <span className="relative inline-flex items-center">
        <IconCalendar size={16} className="pointer-events-none absolute left-2.5 text-brand" />
        <select className="pl-8 font-semibold" value={value.preset} onChange={(e) => setPreset(e.target.value)} aria-label="Date range">
          {PRESETS.map((p) => (
            <option key={p.key} value={p.key}>
              {p.label}
            </option>
          ))}
        </select>
      </span>
      <button className="btn btn-icon" onClick={() => shift(-1)} title="Previous period" aria-label="Previous period">
        <IconChevronLeft size={16} />
      </button>
      <DatePicker value={value.from} max={max} onChange={(d) => setDates(d, value.to)} label="From" />
      <span className="text-ink-3">–</span>
      <DatePicker value={value.to} min={value.from} max={max} onChange={(d) => setDates(value.from, d)} label="To" align="right" />
      <button className="btn btn-icon" onClick={() => shift(1)} disabled={value.to >= max} title="Next period" aria-label="Next period">
        <IconChevronRight size={16} />
      </button>
    </div>
  );
}
