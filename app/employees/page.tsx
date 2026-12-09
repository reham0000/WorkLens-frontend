'use client';

import { useRouter } from 'next/navigation';
import { useCallback, useEffect, useMemo, useState } from 'react';
import Shell, { PageHeader } from '@/components/Shell';
import DateRangePicker from '@/components/DateRangePicker';
import { Legend, StackedBar, useTooltip } from '@/components/Charts';
import { Avatar, Card, Empty, ErrorBox, Loading, ScoreBadge, SearchInput, Segmented, Stat, StatGrid, StatusPill } from '@/components/UI';
import { IconActivity, IconAlert, IconDownload, IconTrendUp, IconUsers } from '@/components/Icons';
import { api, download, errMsg, qs } from '@/lib/api';
import { cn } from '@/lib/cn';
import { ago, dur, rangeLabel, time } from '@/lib/format';
import { useDateRange } from '@/lib/useDateRange';
import { useLive } from '@/lib/useLive';
import type { EmployeeRow, SummaryResponse } from '@/lib/types';

interface Column {
  key: string;
  label: string;
  r?: boolean;
  sortable?: boolean;
}

const COLUMNS: Column[] = [
  { key: 'name', label: 'Employee' },
  { key: 'online', label: 'Status' },
  { key: 'breakdown', label: 'Breakdown', sortable: false },
  { key: 'activeSec', label: 'Active', r: true },
  { key: 'idleSec', label: 'Idle', r: true },
  { key: 'productiveSec', label: 'Productive', r: true },
  { key: 'unproductiveSec', label: 'Unproductive', r: true },
  { key: 'productivePct', label: 'Productive %', r: true },
  { key: 'score', label: 'Score', r: true },
  { key: 'firstSeen', label: 'First / last seen' },
];

type SortState = { key: string; dir: 'asc' | 'desc' };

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

  useLive(['activity', 'employees'], load);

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
                <tr>
                  {COLUMNS.map((c) => (
                    <th
                      key={c.key}
                      className={cn(c.r && 'text-right', c.sortable !== false && 'cursor-pointer select-none hover:text-brand')}
                      onClick={c.sortable === false ? undefined : () => toggleSort(c.key)}
                      aria-sort={sort.key === c.key ? (sort.dir === 'asc' ? 'ascending' : 'descending') : undefined}
                    >
                      {c.label}
                      {sort.key === c.key && <span className="ml-1 text-brand">{sort.dir === 'asc' ? '▲' : '▼'}</span>}
                    </th>
                  ))}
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
                    <td className="w-[18%]">
                      <StackedBar data={e} tooltip={tooltip} title={e.name} />
                    </td>
                    <td className="text-right tabular-nums">{dur(e.activeSec)}</td>
                    <td className="text-right tabular-nums">{dur(e.idleSec)}</td>
                    <td className="text-right tabular-nums">{dur(e.productiveSec)}</td>
                    <td className="text-right tabular-nums">{dur(e.unproductiveSec)}</td>
                    <td className="text-right tabular-nums">{e.productivePct}%</td>
                    <td className="text-right">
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
      <p className="mt-3 text-xs text-ink-2">
        Score = (productive + ½ neutral) ÷ total tracked time. Idle = no keyboard or mouse input for more than 2 minutes. Click a column to sort, click a row to open the employee.
      </p>
      {tooltip.node}
    </>
  );
}
