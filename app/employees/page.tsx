'use client';

import { useRouter } from 'next/navigation';
import { useCallback, useEffect, useMemo, useState, type ReactNode } from 'react';
import Shell, { PageHeader } from '@/components/Shell';
import DateRangePicker from '@/components/DateRangePicker';
import { Legend, StackedBar, useTooltip } from '@/components/Charts';
import { Avatar, Card, Empty, ErrorBox, Loading, ScoreBadge, SearchInput, Segmented, Stat, StatGrid, StatusPill } from '@/components/UI';
import { IconActivity, IconAlert, IconClock, IconDownload, IconTrendUp, IconUsers } from '@/components/Icons';
import { api, download, errMsg, qs } from '@/lib/api';
import { cn } from '@/lib/cn';
import { ago, dur, rangeLabel, time } from '@/lib/format';
import { useDateRange } from '@/lib/useDateRange';
import { useLive } from '@/lib/useLive';
import type { EmployeeRow, SummaryResponse } from '@/lib/types';

type SortState = { key: string; dir: 'asc' | 'desc' };

/** Vertical rule that separates one column group from the next. */
const sep = 'border-l border-line';

const share = (part: number, whole: number): string => (whole > 0 ? `${Math.round((part / whole) * 100)}%` : '—');

/** A duration cell with its share of the total underneath, so the numbers explain themselves. */
function TimeCell({ sec, of, className = '' }: { sec: number; of: number; className?: string }) {
  return (
    <td className={cn('text-right tabular-nums', className)}>
      <b className="block font-semibold">{sec > 0 ? dur(sec) : '—'}</b>
      <small className="text-[11px] text-ink-3">{share(sec, of)}</small>
    </td>
  );
}

export default function EmployeesPage() {
  return (
    <Shell>
      <Employees />
    </Shell>
  );
}

function Employees() {
  const router = useRouter();
  const [range, setRange] = useDateRange('today');
  const [data, setData] = useState<SummaryResponse | null>(null);
  const [error, setError] = useState('');
  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState('all');
  const [sort, setSort] = useState<SortState>({ key: 'score', dir: 'desc' });
  const tooltip = useTooltip();

  const load = useCallback(() => {
    api<SummaryResponse>(`/reports/summary${qs({ from: range.from, to: range.to })}`)
      .then(setData)
      .catch((e) => setError(errMsg(e)));
  }, [range.from, range.to]);

  useEffect(() => {
    setData(null);
    load();
    const t = setInterval(load, 60000); // also refreshes online/offline over time
    return () => clearInterval(t);
  }, [load]);

  useLive(['activity', 'employees', 'labels', 'model'], load);

  const all = data?.employees ?? [];
  const counts = {
    all: all.length,
    online: all.filter((e) => e.online).length,
    active: all.filter((e) => e.trackedSec > 0).length,
    none: all.filter((e) => e.trackedSec === 0).length,
  };

  const rows = useMemo(() => {
    const q = search.trim().toLowerCase();
    let list = all.filter((e) => {
      if (q && !`${e.name} ${e.hostname} ${e.username ?? ''}`.toLowerCase().includes(q)) return false;
      if (filter === 'online') return e.online;
      if (filter === 'active') return e.trackedSec > 0;
      if (filter === 'none') return e.trackedSec === 0;
      return true;
    });
    const m = sort.dir === 'asc' ? 1 : -1;
    list = [...list].sort((a, b) => {
      const x = a[sort.key as keyof EmployeeRow];
      const y = b[sort.key as keyof EmployeeRow];
      if (typeof x === 'string' || typeof y === 'string') return String(x ?? '').localeCompare(String(y ?? '')) * m;
      return ((Number(x) || 0) - (Number(y) || 0)) * m || a.name.localeCompare(b.name);
    });
    return list;
  }, [all, search, filter, sort]);

  function toggleSort(key: string) {
    setSort((s) => (s.key === key ? { key, dir: s.dir === 'asc' ? 'desc' : 'asc' } : { key, dir: key === 'name' ? 'asc' : 'desc' }));
  }

  /** Sortable header cell. Pass `k` to make it sortable; hover shows what the column means. */
  function Th({
    k,
    right,
    rowSpan,
    className,
    title,
    children,
  }: {
    k?: string;
    right?: boolean;
    rowSpan?: number;
    className?: string;
    title?: string;
    children: ReactNode;
  }) {
    return (
      <th
        rowSpan={rowSpan}
        title={title}
        className={cn(right && 'text-right', rowSpan === 2 && 'align-bottom', k && 'cursor-pointer select-none hover:text-brand', className)}
        onClick={k ? () => toggleSort(k) : undefined}
        aria-sort={k && sort.key === k ? (sort.dir === 'asc' ? 'ascending' : 'descending') : undefined}
      >
        {children}
        {k && sort.key === k && <span className="ml-1 text-brand">{sort.dir === 'asc' ? '▲' : '▼'}</span>}
      </th>
    );
  }

  function exportCsv() {
    const ids = rows.map((r) => r.employeeId);
    const sortKey = sort.key === 'online' ? 'name' : sort.key;
    download(`/reports/export${qs({ kind: 'summary', from: range.from, to: range.to, employeeIds: ids, sort: sortKey, dir: sort.dir })}`);
  }

  return (
    <>
      <PageHeader title="Employees" subtitle={rangeLabel(range.from, range.to)}>
        <DateRangePicker value={range} onChange={setRange} />
        <button className="btn btn-primary" onClick={exportCsv} disabled={!rows.length}>
          <IconDownload size={16} /> Export CSV
        </button>
      </PageHeader>
      <ErrorBox error={error} />

      {data && (
        <StatGrid>
          <Stat icon={IconUsers} tone="blue" label="Employees" value={counts.all} sub={`${counts.online} online now`} />
          <Stat icon={IconClock} tone="teal" delay={50} label="PC on time" value={dur(data.team.trackedSec)} sub="All PCs together" />
          <Stat icon={IconActivity} tone="green" delay={50} label="Worked in this period" value={counts.active} sub={`${counts.none} with no activity`} />
          <Stat icon={IconTrendUp} tone="purple" delay={100} label="Productive share" value={`${data.team.productivePct}%`} sub={`${dur(data.team.productiveSec)} productive`} />
          <Stat icon={IconAlert} tone="red" delay={150} label="Unproductive time" value={dur(data.team.unproductiveSec)} sub="Across all employees" />
        </StatGrid>
      )}

      <Card flush>
        <div className="flex flex-wrap items-center justify-between gap-3 px-5 pt-[18px] pb-3.5">
          <div className="flex flex-wrap items-center gap-2">
            <SearchInput value={search} onChange={setSearch} placeholder="Search name or computer…" />
            <Segmented
              value={filter}
              onChange={setFilter}
              options={[
                { key: 'all', label: 'All', count: counts.all },
                { key: 'online', label: 'Online', count: counts.online },
                { key: 'active', label: 'Active', count: counts.active },
                { key: 'none', label: 'No activity', count: counts.none },
              ]}
            />
          </div>
          <Legend />
        </div>

        {!data ? (
          <Loading />
        ) : all.length === 0 ? (
          <Empty>No employees yet. Install the agent on an employee PC to get started (see README).</Empty>
        ) : rows.length === 0 ? (
          <Empty>No employees match your search.</Empty>
        ) : (
          <div className="overflow-x-auto">
            <table className="tbl">
              <thead>
                {/* group row: says what the columns underneath mean */}
                <tr>
                  <Th k="name" rowSpan={2} title="Who, and which computer">
                    Employee
                  </Th>
                  <Th k="online" rowSpan={2} title="Is the PC sending data right now?">
                    Status
                  </Th>
                  <Th k="trackedSec" rowSpan={2} right title="Total time the PC was on and tracked (active + idle)">
                    PC on
                  </Th>
                  <th colSpan={3} className={cn('text-center text-[11px] tracking-wide text-ink-3 uppercase', sep)}>
                    How that time split
                  </th>
                  <th colSpan={2} className={cn('text-center text-[11px] tracking-wide text-ink-3 uppercase', sep)}>
                    Within active time
                  </th>
                  <Th k="score" rowSpan={2} right className={sep} title="(productive + ½ neutral) ÷ PC on time">
                    Score
                  </Th>
                  <Th k="firstSeen" rowSpan={2} title="First and last activity of the day">
                    Work window
                  </Th>
                </tr>
                <tr>
                  <th className={cn('text-left', sep)}>Breakdown</th>
                  <Th k="activeSec" right title="Keyboard / mouse was in use">
                    Active
                  </Th>
                  <Th k="idleSec" right title="No input for more than 2 minutes">
                    Idle
                  </Th>
                  <Th k="productiveSec" right className={sep} title="Work apps and sites">
                    Productive
                  </Th>
                  <Th k="unproductiveSec" right title="Distracting apps and sites">
                    Unproductive
                  </Th>
                </tr>
              </thead>
              <tbody>
                {rows.map((e, i) => (
                  <tr
                    key={e.employeeId}
                    className="cursor-pointer [&:hover_td]:bg-[#f6f7ff]"
                    style={{ animationDelay: `${Math.min(i * 30, 300)}ms` }}
                    onClick={() => router.push(`/employee/${encodeURIComponent(e.employeeId)}${range.from === range.to ? `?date=${range.to}` : ''}`)}
                  >
                    <td>
                      <span className="flex items-center gap-2.5">
                        <Avatar name={e.name} online={e.online} />
                        <span>
                          <b className="block font-semibold">{e.name}</b>
                          <small className="text-xs text-ink-2">{e.hostname}</small>
                        </span>
                      </span>
                    </td>
                    <td>
                      <StatusPill online={e.online} text={e.online ? 'Online' : ago(e.lastSeenEver)} />
                    </td>
                    <td className="text-right tabular-nums">
                      <b className="block text-[15px] font-bold">{e.trackedSec > 0 ? dur(e.trackedSec) : '—'}</b>
                      <small className="text-[11px] text-ink-3">{e.daysActive > 1 ? `${e.daysActive} days` : 'total'}</small>
                    </td>
                    <td className={cn('w-[16%]', sep)}>
                      <StackedBar data={e} tooltip={tooltip} title={e.name} />
                    </td>
                    <TimeCell sec={e.activeSec} of={e.trackedSec} />
                    <TimeCell sec={e.idleSec} of={e.trackedSec} />
                    <TimeCell sec={e.productiveSec} of={e.activeSec} className={sep} />
                    <TimeCell sec={e.unproductiveSec} of={e.activeSec} />
                    <td className={cn('text-right', sep)}>
                      <ScoreBadge score={e.score} />
                    </td>
                    <td className="text-xs whitespace-nowrap text-ink-2 tabular-nums">{e.firstSeen ? `${time(e.firstSeen)} – ${time(e.lastSeen)}` : '—'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>
      <div className="mt-3 flex flex-wrap gap-x-5 gap-y-1 text-xs text-ink-2">
        <span>
          <b className="text-ink">PC on</b> = how long the PC was running and tracked (active + idle).
        </span>
        <span>
          <b className="text-ink">Active / Idle</b> split that time — idle means no keyboard or mouse for over 2 minutes.
        </span>
        <span>
          <b className="text-ink">Productive / Unproductive</b> are shares of the <i>active</i> time only.
        </span>
        <span>
          <b className="text-ink">Score</b> = (productive + ½ neutral) ÷ PC on time.
        </span>
        <span>Click a column to sort · click a row to open the employee.</span>
      </div>
      {tooltip.node}
    </>
  );
}
