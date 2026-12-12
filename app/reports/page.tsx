'use client';

import { useEffect, useMemo, useState } from 'react';
import Shell, { PageHeader } from '@/components/Shell';
import DateRangePicker from '@/components/DateRangePicker';
import { CategoryChip } from '@/components/Charts';
import { Card, Empty, ErrorBox, Hero, Loading, SearchInput, Segmented } from '@/components/UI';
import { IconActivity, IconCalendar, IconDownload, IconMonitor, IconPrint, IconReport, IconUsers, type IconComponent } from '@/components/Icons';
import { useFeedback } from '@/components/Feedback';
import { api, download, errMsg, qs } from '@/lib/api';
import { useLive } from '@/lib/useLive';
import { cn } from '@/lib/cn';
import { dur, rangeLabel } from '@/lib/format';
import { useDateRange } from '@/lib/useDateRange';
import type { ApiEmployee, Category, PrintData, ReportColumn, ReportData, ReportRow, ReportType } from '@/lib/types';

const TYPE_STYLE: Record<string, { icon: IconComponent; color: string; desc: string }> = {
  summary: { icon: IconUsers, color: 'from-blue-600 to-blue-400', desc: 'One row per employee with totals and score' },
  daily: { icon: IconCalendar, color: 'from-violet-600 to-violet-400', desc: 'One row per employee per day' },
  apps: { icon: IconMonitor, color: 'from-teal-600 to-teal-400', desc: 'Time spent in each app, per employee' },
  windows: { icon: IconActivity, color: 'from-amber-600 to-amber-400', desc: 'Websites and window titles, per employee' },
  activities: { icon: IconReport, color: 'from-pink-600 to-pink-400', desc: 'Every recorded activity segment (detailed)' },
};

const NUMERIC = ['hours', 'num', 'pct'];

export default function ReportsPage() {
  return (
    <Shell>
      <Reports />
    </Shell>
  );
}

function Step({ n, title, children, delay }: { n: string; title: string; children: React.ReactNode; delay?: number }) {
  return (
    <Card className="no-print" delay={delay}>
      <div className="mb-3.5 flex items-center gap-2.5">
        <span className="grid size-7 place-items-center rounded-full bg-brand-grad text-xs font-bold text-white shadow-md shadow-brand/30">{n}</span>
        <h2 className="text-[15px] font-semibold">{title}</h2>
      </div>
      {children}
    </Card>
  );
}

type BusyState = '' | 'pdf' | 'csv' | 'xlsx';

function Reports() {
  const [range, setRange] = useDateRange('7d');
  const [types, setTypes] = useState<ReportType[] | null>(null);
  const [kind, setKind] = useState('summary');
  const [employees, setEmployees] = useState<ApiEmployee[] | null>(null);
  const [selected, setSelected] = useState<Set<string> | null>(null); // null = everyone
  const [empSearch, setEmpSearch] = useState('');
  const [sort, setSort] = useState<{ key: string; dir: string } | null>(null);
  const [preview, setPreview] = useState<ReportData | null>(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState<BusyState>('');
  const [printData, setPrintData] = useState<PrintData | null>(null);
  const [tick, setTick] = useState(0); // bumped by live events to refetch the preview
  const { toast } = useFeedback();

  useEffect(() => {
    api<ReportType[]>('/reports/types').then(setTypes).catch((e) => setError(errMsg(e)));
    api<ApiEmployee[]>('/employees').then(setEmployees).catch((e) => setError(errMsg(e)));
  }, []);

  const type = types?.find((t) => t.kind === kind);
  const effectiveSort = sort && type?.columns.some((c) => c.key === sort.key) ? sort : type ? { key: type.defaultSort[0], dir: type.defaultSort[1] } : null;

  const params = useMemo(
    () => ({ kind, from: range.from, to: range.to, employeeIds: selected ? [...selected] : [], sort: effectiveSort?.key, dir: effectiveSort?.dir }),
    [kind, range.from, range.to, selected, effectiveSort?.key, effectiveSort?.dir]
  );

  useEffect(() => {
    if (!type) return;
    if (selected && selected.size === 0) return setPreview({ rows: [], total: 0, columns: type.columns });
    setPreview(null);
    api<ReportData>(`/reports/export${qs({ ...params, format: 'json', limit: 100 })}`)
      .then(setPreview)
      .catch((e) => setError(errMsg(e)));
  }, [params, type, selected, tick]);

  // New activity, a label change or a retrain all change the numbers — refresh
  // the employee list and the live preview (bumping `tick` re-runs the effect above).
  useLive(['activity', 'employees', 'labels', 'model'], () => {
    api<ApiEmployee[]>('/employees').then(setEmployees).catch(() => {});
    setTick((n) => n + 1);
  });

  function toggleEmployee(id: string) {
    if (!employees) return;
    const all = employees.map((e) => e._id);
    const next = new Set(selected ?? all);
    next.has(id) ? next.delete(id) : next.add(id);
    setSelected(next.size === all.length ? null : next);
  }

  async function doDownload(format: 'csv' | 'xlsx') {
    setBusy(format);
    try {
      const ext = format === 'xlsx' ? 'xlsx' : 'csv';
      await download(`/reports/export${qs({ ...params, format: format === 'xlsx' ? 'xlsx' : undefined })}`, `${kind}-report.${ext}`);
      toast.success(format === 'xlsx' ? 'Excel file downloaded' : 'CSV file downloaded');
    } catch (e) {
      toast.error(errMsg(e));
    } finally {
      setBusy('');
    }
  }

  async function doPrint() {
    setBusy('pdf');
    try {
      const full = await api<ReportData>(`/reports/export${qs({ ...params, format: 'json', limit: 5000 })}`);
      setPrintData({ ...full, title: type?.title, rangeLabel: rangeLabel(range.from, range.to), scope: selected ? `${selected.size} selected` : `All employees` });
    } catch (e) {
      toast.error(errMsg(e));
      setBusy('');
    }
  }

  // once the full data for printing is ready, open the browser print dialog
  useEffect(() => {
    if (!printData) return;
    const t = setTimeout(() => window.print(), 60);
    const done = () => {
      setPrintData(null);
      setBusy('');
    };
    window.addEventListener('afterprint', done);
    return () => {
      clearTimeout(t);
      window.removeEventListener('afterprint', done);
    };
  }, [printData]);

  const visibleEmployees = (employees || []).filter((e) => `${e.name} ${e.hostname}`.toLowerCase().includes(empSearch.toLowerCase()));
  const selectedCount = selected ? selected.size : employees?.length ?? 0;

  return (
    <>
      <div className="no-print">
      <PageHeader title="Reports" subtitle="Pick what you want to see, check the preview, then download.">
        <button className="btn" onClick={doPrint} disabled={!!busy || !preview?.total}>
          <IconPrint size={16} /> {busy === 'pdf' ? 'Preparing…' : 'PDF'}
        </button>
        <button className="btn" onClick={() => doDownload('csv')} disabled={!!busy || !preview?.total}>
          <IconDownload size={16} /> {busy === 'csv' ? 'Preparing…' : 'CSV'}
        </button>
        <button className="btn btn-primary" onClick={() => doDownload('xlsx')} disabled={!!busy || !preview?.total}>
          <IconDownload size={16} /> {busy === 'xlsx' ? 'Preparing…' : 'Download Excel'}
        </button>
      </PageHeader>
      <ErrorBox error={error} />

      <div className="no-print">
        <Hero tone="info" emoji="📊" title="Download any report in 3 steps">
          ① Choose a report type &nbsp;→&nbsp; ② Choose dates and people &nbsp;→&nbsp; ③ Click <b>Download CSV</b> (opens in Excel) or <b>Print / PDF</b>.
          <span className="mt-1.5 block text-[13px] text-white/75">Weekly days off (Friday) are left out so they never lower averages, scores or attendance.</span>
        </Hero>
      </div>

      <Step n="1" title="Report type">
        {!types ? (
          <Loading />
        ) : (
          <div className="grid grid-cols-[repeat(auto-fill,minmax(200px,1fr))] gap-3">
            {types.map((t) => {
              const s = TYPE_STYLE[t.kind] || TYPE_STYLE.summary;
              const Icon = s.icon;
              const on = kind === t.kind;
              return (
                <button
                  key={t.kind}
                  onClick={() => {
                    setKind(t.kind);
                    setSort(null);
                  }}
                  className={cn(
                    'btn items-start gap-3 rounded-2xl p-3.5 text-left',
                    on && 'border-brand bg-brand-soft shadow-[inset_0_0_0_2px_var(--color-brand)] hover:border-brand hover:bg-brand-soft'
                  )}
                >
                  <span className={cn('grid size-9 flex-none place-items-center rounded-[10px] bg-gradient-to-br text-white shadow-md', s.color)}>
                    <Icon size={17} />
                  </span>
                  <span>
                    <b className="block text-[13px]">{t.title}</b>
                    <span className="mt-0.5 block text-xs font-normal text-ink-2">{s.desc}</span>
                  </span>
                </button>
              );
            })}
          </div>
        )}
      </Step>

      <Step n="2" title="Dates, people and sorting" delay={80}>
        <div className="grid grid-cols-1 gap-[18px] lg:grid-cols-2">
          <div className="lg:col-span-2">
            <span className="mb-1.5 block text-xs font-semibold text-ink-2">Date range</span>
            <DateRangePicker value={range} onChange={setRange} />
          </div>
          <div>
            <span className="mb-1.5 block text-xs font-semibold text-ink-2">Sort by</span>
            <div className="flex flex-wrap items-center gap-2">
              <select value={effectiveSort?.key || ''} onChange={(e) => setSort({ key: e.target.value, dir: effectiveSort?.dir || 'desc' })}>
                {type?.columns.map((c) => (
                  <option key={c.key} value={c.key}>
                    {c.label}
                  </option>
                ))}
              </select>
              <Segmented
                value={effectiveSort?.dir}
                onChange={(dir) => setSort({ key: effectiveSort?.key ?? type?.defaultSort[0] ?? '', dir })}
                options={[
                  { key: 'asc', label: '↑ Low to high' },
                  { key: 'desc', label: '↓ High to low' },
                ]}
              />
            </div>
          </div>
          <div>
            <span className="mb-1.5 block text-xs font-semibold text-ink-2">
              Employees ({selectedCount} of {employees?.length ?? 0} selected)
            </span>
            <div className="mb-1.5 flex flex-wrap items-center gap-2">
              <SearchInput value={empSearch} onChange={setEmpSearch} className="w-40" />
              <button className="btn" onClick={() => setSelected(null)}>
                All
              </button>
              <button className="btn" onClick={() => setSelected(new Set())}>
                None
              </button>
            </div>
            <div className="max-h-[210px] overflow-y-auto rounded-xl border border-line p-1.5">
              {visibleEmployees.map((e) => (
                <label key={e._id} className="flex cursor-pointer items-center gap-2 rounded-lg px-2 py-1.5 text-[13px] hover:bg-soft">
                  <input type="checkbox" checked={!selected || selected.has(e._id)} onChange={() => toggleEmployee(e._id)} />
                  {e.name} <span className="text-xs text-ink-2">{e.hostname}</span>
                </label>
              ))}
              {employees && visibleEmployees.length === 0 && <p className="p-2 text-xs text-ink-2">No match</p>}
            </div>
          </div>
        </div>
      </Step>

      <Card
        flush
        icon={IconReport}
        title={type ? `${type.title} · ${rangeLabel(range.from, range.to)}` : 'Preview'}
        subtitle={preview ? `${preview.total} rows${preview.total > preview.rows.length ? ` · showing first ${preview.rows.length} (the download has all rows)` : ''}` : ''}
      >
        {!preview ? (
          <Loading />
        ) : preview.rows.length === 0 ? (
          <Empty>No data for these filters.</Empty>
        ) : (
          <div className="overflow-x-auto">
            <table className="tbl">
              <thead>
                <tr>
                  {preview.columns.map((c) => (
                    <th
                      key={c.key}
                      className={cn('cursor-pointer select-none hover:text-brand', NUMERIC.includes(c.type ?? '') && 'text-right')}
                      onClick={() => setSort({ key: c.key, dir: effectiveSort?.key === c.key && effectiveSort.dir === 'desc' ? 'asc' : 'desc' })}
                    >
                      {c.label.replace(' (h)', '')}
                      {effectiveSort?.key === c.key && <span className="ml-1 text-brand">{effectiveSort.dir === 'asc' ? '▲' : '▼'}</span>}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {preview.rows.map((r, i) => (
                  <tr key={i} className="[&:hover_td]:bg-[#f6f7ff]">
                    {preview.columns.map((c) => (
                      <td
                        key={c.key}
                        className={cn(
                          NUMERIC.includes(c.type ?? '') && 'text-right whitespace-nowrap tabular-nums',
                          c.type === 'datetime' && 'text-xs whitespace-nowrap',
                          c.key === 'title' && 'max-w-[420px] truncate'
                        )}
                        title={c.key === 'title' ? String(r[c.key] ?? '') : undefined}
                      >
                        {formatCell(r[c.key], c)}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>
      </div>

      {printData && <ReportDocument data={printData} />}
    </>
  );
}

function ReportDocument({ data }: { data: PrintData }) {
  const cols = data.columns || [];
  const rows = data.rows || [];
  const total = data.total ?? rows.length;
  return (
    <div className="report-doc print-only hidden">
      <div className="rd-head">
        <div className="rd-brand">
          <b>Prohori</b>
          <div className="rd-gen">
            Generated {new Date().toLocaleString([], { dateStyle: 'medium', timeStyle: 'short' })}
          </div>
        </div>
        <h1>{data.title || 'Report'}</h1>
        <div className="rd-meta">
          <span>
            Period: <b>{data.rangeLabel}</b>
          </span>
          <span>
            Scope: <b>{data.scope}</b>
          </span>
          <span>
            Total rows: <b>{total}</b>
          </span>
        </div>
      </div>

      <table>
        <thead>
          <tr>
            {cols.map((c) => (
              <th key={c.key} className={cn(NUMERIC.includes(c.type ?? '') && 'rd-num')}>
                {c.label.replace(' (h)', '')}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((r, i) => (
            <tr key={i}>
              {cols.map((c) => (
                <td key={c.key} className={cn(NUMERIC.includes(c.type ?? '') && 'rd-num')}>
                  {printCell(r[c.key], c)}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>

      <div className="rd-foot">
        <span>Prohori — confidential</span>
        <span>{data.title}</span>
      </div>
    </div>
  );
}

function scoreClass(v: string | number | null): string {
  const n = Number(v);
  if (Number.isNaN(n)) return '';
  if (n >= 70) return 'rd-good';
  if (n >= 40) return 'rd-warn';
  return 'rd-bad';
}

function printCell(v: string | number | null, col: ReportColumn): React.ReactNode {
  if (v === null || v === undefined || v === '') return '—';
  if (col.type === 'hours') return dur(Number(v));
  if (col.type === 'pct') return `${v}%`;
  if (col.type === 'datetime') return new Date(v).toLocaleString([], { dateStyle: 'short', timeStyle: 'short' });
  if (col.key === 'score') return <span className={cn('rd-score', scoreClass(v))}>{v}</span>;
  return String(v);
}

function formatCell(v: string | number | null, col: ReportColumn): React.ReactNode {
  if (v === null || v === undefined || v === '') return <span className="text-ink-3">—</span>;
  if (col.type === 'hours') return dur(Number(v));
  if (col.type === 'pct') return `${v}%`;
  if (col.type === 'datetime') return new Date(v).toLocaleString([], { dateStyle: 'short', timeStyle: 'short' });
  if (col.key === 'label') return <CategoryChip label={v as Category} />;
  if (col.key === 'score') return <b>{v}</b>;
  return String(v);
}
