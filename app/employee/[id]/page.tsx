'use client';

import { Suspense, useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { useParams, useRouter, useSearchParams } from 'next/navigation';
import Shell from '@/components/Shell';
import DatePicker from '@/components/DatePicker';
import Screenshots from '@/components/Screenshots';
import { CategoryChip, Donut, Legend, StackedBar, StackedColumns, Timeline, useTooltip } from '@/components/Charts';
import {
  AnimatedNumber, Avatar, Card, Empty, ErrorBox, Grid, Hero, LabelButtons, Loading, ScoreBadge, ScoreRing, Segmented, Stat, StatGrid, StatusPill, verdict,
} from '@/components/UI';
import {
  IconActivity, IconAlert, IconChevronLeft, IconChevronRight, IconClock, IconDownload, IconEdit, IconMonitor, IconPrint, IconTrash, IconTrendUp,
} from '@/components/Icons';
import { useFeedback } from '@/components/Feedback';
import { api, download, errMsg, qs } from '@/lib/api';
import { useLive } from '@/lib/useLive';
import { addDays, ago, dur, hourLabel, prettyDate, rangeLabel, time, today } from '@/lib/format';
import type { ActiveCategory, DailyResponse, EmployeeDetailResponse, HourlyTotal, WindowRow } from '@/lib/types';

export default function EmployeePage() {
  return (
    <Shell>
      <Suspense fallback={<Loading full />}>
        <EmployeeDetail />
      </Suspense>
    </Shell>
  );
}

function decodeId(raw: string): string {
  try {
    return decodeURIComponent(raw);
  } catch {
    return raw;
  }
}

function hourWindow(hourly: HourlyTotal[]): HourlyTotal[] {
  const withData = hourly.filter((h) => h.activeSec + h.idleSec > 0).map((h) => h.hour);
  const from = Math.min(8, ...withData);
  const to = Math.max(19, ...withData);
  return hourly.filter((h) => h.hour >= from && h.hour <= to);
}

function EmployeeDetail() {
  const params = useParams();
  const rawId = Array.isArray(params.id) ? params.id[0] : params.id ?? '';
  const id = decodeId(rawId); // the URL keeps it encoded (space -> %20)
  const search = useSearchParams();
  const router = useRouter();
  const date = search.get('date') || today();
  const [data, setData] = useState<EmployeeDetailResponse | null>(null);
  const [trend, setTrend] = useState<DailyResponse | null>(null);
  const [error, setError] = useState('');
  const [tab, setTab] = useState('apps');
  const tooltip = useTooltip();
  const { toast, confirm, prompt } = useFeedback();

  const goDate = (d: string) => router.push(`/employee/${encodeURIComponent(id)}?date=${d}`);

  const load = useCallback(() => {
    api<EmployeeDetailResponse>(`/reports/employee/${encodeURIComponent(id)}?date=${date}`).then(setData).catch((e) => setError(errMsg(e)));
    api<DailyResponse>(`/reports/daily${qs({ employeeId: id, from: addDays(date, -6), to: date })}`).then(setTrend).catch(() => {});
  }, [id, date]);

  useEffect(() => {
    setData(null);
    load();
    const t = setInterval(load, 60000); // fallback + keeps online status fresh
    return () => clearInterval(t);
  }, [load]);

  useLive(['activity', 'screenshots', 'employees', 'labels', 'model'], load);

  async function rename() {
    if (!data) return;
    const name = await prompt({ title: 'Rename employee', placeholder: 'Employee name', defaultValue: data.employee.name, confirmLabel: 'Save' });
    if (!name) return;
    try {
      await api(`/employees/${encodeURIComponent(id)}`, { method: 'PATCH', body: { name } });
      setData({ ...data, employee: { ...data.employee, name } });
      toast.success('Name updated');
    } catch (e) {
      toast.error(errMsg(e));
    }
  }

  async function relabel(w: WindowRow, label: ActiveCategory) {
    try {
      await api('/labels', { method: 'POST', body: { app: w.app, title: w.title, label } });
      setData(await api<EmployeeDetailResponse>(`/reports/employee/${encodeURIComponent(id)}?date=${date}`));
      toast.success('Category saved — retrain the AI model to learn it');
    } catch (e) {
      toast.error(errMsg(e));
    }
  }

  async function removeEmployee() {
    if (!data) return;
    const name = data.employee.name;
    const ok = await confirm({
      title: `Delete ${name}?`,
      message:
        'This permanently removes every activity record and screenshot for this PC. It cannot be undone.\n\nIf the agent is still running on that PC, uninstall it first — otherwise it will reappear.',
      danger: true,
      confirmLabel: 'Delete everything',
    });
    if (!ok) return;
    try {
      const r = await api<{ activities: number; screenshots: number }>(`/employees/${encodeURIComponent(id)}`, { method: 'DELETE' });
      toast.success(`${name} deleted — removed ${r.activities} activity records and ${r.screenshots} screenshots`);
      router.push('/employees');
    } catch (e) {
      toast.error(errMsg(e));
    }
  }

  if (error) return <ErrorBox error={error} />;
  if (!data) return <Loading full />;
  const t = data.totals;
  const emp = data.employee;
  const hasData = t.trackedSec > 0;
  const v = verdict(t.score, hasData);
  const distraction = data.windows.find((w) => w.label === 'unproductive');
  const topApp = data.apps[0];

  return (
    <>
      <div className="no-print mb-3 flex flex-wrap items-center justify-between gap-3">
        <Link href="/employees" className="text-xs">
          ← All employees
        </Link>
        <div className="flex flex-wrap items-center gap-2">
          <button className="btn btn-icon" onClick={() => goDate(addDays(date, -1))} title="Previous day" aria-label="Previous day">
            <IconChevronLeft size={16} />
          </button>
          <DatePicker value={date} max={today()} onChange={goDate} label="Day" />
          <button className="btn btn-icon" onClick={() => goDate(addDays(date, 1))} disabled={date >= today()} title="Next day" aria-label="Next day">
            <IconChevronRight size={16} />
          </button>
          <button className="btn" onClick={() => download(`/reports/export${qs({ kind: 'activities', from: date, to: date, employeeIds: [id] })}`)}>
            <IconDownload size={16} /> Activity log
          </button>
          <button className="btn" onClick={() => window.print()}>
            <IconPrint size={16} /> Print / PDF
          </button>
          <button className="btn hover:border-red-300 hover:bg-red-50 hover:text-bad-text" onClick={removeEmployee} title="Delete this employee and all their data">
            <IconTrash size={16} /> Delete
          </button>
        </div>
      </div>

      <Hero tone={v.tone} side={hasData && <ScoreRing score={t.score} onDark />}>
        <div className="flex items-center gap-4">
          <Avatar name={emp.name} online={emp.online} size="lg" />
          <div className="min-w-0">
            <h1 className="flex items-center gap-2 text-[26px] font-extrabold tracking-tight text-white print:text-ink">
              {emp.name}
              <button className="no-print btn btn-icon border-white/30 bg-white/20 text-white hover:border-white/40 hover:bg-white/30" onClick={rename} title="Rename" aria-label="Rename">
                <IconEdit size={14} />
              </button>
            </h1>
            <div className="mt-1 flex flex-wrap items-center gap-3 text-[13px] text-white/85 print:text-ink-2">
              <StatusPill light online={emp.online} text={emp.online ? 'Online now' : `Last seen ${ago(emp.lastSeen)}`} />
              <span>💻 {emp.hostname}</span>
              <span>📅 {rangeLabel(date, date)}</span>
            </div>
          </div>
        </div>
        <p className="mt-4 text-[15px]">
          {hasData ? (
            <>
              {v.emoji} <b>{v.title}</b> — Worked <b>{dur(t.activeSec)}</b>
              {data.firstSeen && (
                <>
                  {' '}between <b>{time(data.firstSeen)}</b> and <b>{time(data.lastSeen)}</b>
                </>
              )}
              . <b>{t.productivePct}%</b> of active time was productive.
              {topApp && (
                <>
                  {' '}Used <b>{topApp.app}</b> the most.
                </>
              )}
              {distraction && (
                <>
                  {' '}Biggest distraction: <b>{distraction.title.length > 40 ? `${distraction.title.slice(0, 40)}…` : distraction.title}</b> ({dur(distraction.seconds)}).
                </>
              )}
            </>
          ) : (
            <>💤 No activity recorded on this day.</>
          )}
        </p>
      </Hero>

      <StatGrid>
        <Stat icon={IconActivity} tone="blue" label="Active time" value={dur(t.activeSec)} sub={`Idle ${dur(t.idleSec)}`} />
        <Stat icon={IconTrendUp} tone="green" delay={50} label="Productive" value={dur(t.productiveSec)} sub={<><AnimatedNumber value={t.productivePct} />% of active time</>} />
        <Stat icon={IconAlert} tone="red" delay={100} label="Unproductive" value={dur(t.unproductiveSec)} sub={`Neutral ${dur(t.neutralSec)}`} />
        <Stat
          icon={IconClock}
          tone="purple"
          delay={150}
          label="Working hours"
          value={<span className="text-xl">{data.firstSeen ? `${time(data.firstSeen)} – ${time(data.lastSeen)}` : '—'}</span>}
          sub="First and last activity"
        />
      </StatGrid>

      <Card icon={IconClock} title="Day timeline" subtitle="Hover a block to see what was open">
        <Legend />
        <Timeline timeline={data.timeline} tooltip={tooltip} />
      </Card>

      <Grid cols="3-1">
        <Card icon={IconActivity} title="Hour by hour">
          <Legend />
          <StackedColumns
            tooltip={tooltip}
            max={3600}
            items={hourWindow(data.hourly).map((h) => ({
              key: h.hour,
              label: `${hourLabel(h.hour)} – ${hourLabel((h.hour + 1) % 24)}`,
              tickLabel: h.hour % 2 === 0 ? hourLabel(h.hour) : '',
              data: h,
            }))}
          />
        </Card>
        <Card icon={IconActivity} title="Where the time went" delay={80}>
          {hasData ? (
            <div className="flex justify-center">
              <Donut
                data={t}
                tooltip={tooltip}
                center={
                  <>
                    <b className="text-[26px] leading-tight font-extrabold">
                      <AnimatedNumber value={t.productivePct} />%
                    </b>
                    <span className="text-xs text-ink-2">productive</span>
                  </>
                }
              />
            </div>
          ) : (
            <Empty>No activity.</Empty>
          )}
          <div className="mt-4 flex justify-center">
            <Legend />
          </div>
        </Card>
      </Grid>

      <Card icon={IconTrendUp} title="Last 7 days" subtitle="Click a day to open it">
        <Legend />
        {trend ? (
          <div className="overflow-x-auto">
            <table className="tbl">
              <tbody>
                {[...trend.daily].reverse().map((d) => (
                  <tr key={d.date} className={`cursor-pointer [&:hover_td]:bg-[#f6f7ff] ${d.date === date ? '[&_td]:bg-brand-soft' : ''}`} onClick={() => goDate(d.date)}>
                    <td className="w-[110px] text-xs font-semibold whitespace-nowrap">{prettyDate(d.date)}</td>
                    <td>
                      <StackedBar data={d} tooltip={tooltip} title={prettyDate(d.date)} />
                    </td>
                    <td className="w-[70px] text-right whitespace-nowrap tabular-nums">{dur(d.activeSec)}</td>
                    <td className="w-[100px] text-right">{d.trackedSec ? <ScoreBadge score={d.score} /> : <span className="text-xs text-ink-3">—</span>}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <Loading />
        )}
      </Card>

      <Screenshots employeeId={id} date={date} />

      <Card
        icon={IconMonitor}
        title={tab === 'apps' ? 'Top apps' : 'Websites & windows'}
        actions={
          <Segmented
            value={tab}
            onChange={setTab}
            options={[
              { key: 'apps', label: 'Apps' },
              { key: 'windows', label: 'Websites & windows' },
            ]}
          />
        }
      >
        {tab === 'apps' ? (
          data.apps.length === 0 ? (
            <Empty>No app usage on this day.</Empty>
          ) : (
            <div className="overflow-x-auto">
              <table className="tbl">
                <thead>
                  <tr>
                    <th>App</th>
                    <th>Breakdown</th>
                    <th className="text-right">Time</th>
                  </tr>
                </thead>
                <tbody>
                  {data.apps.map((a) => (
                    <tr key={a.app}>
                      <td className="font-semibold">{a.app}</td>
                      <td className="w-1/2">
                        <StackedBar data={a} tooltip={tooltip} title={a.app} withIdle={false} />
                      </td>
                      <td className="text-right tabular-nums">{dur(a.seconds)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )
        ) : (
          <>
            <p className="mb-2.5 text-xs text-ink-2">If the AI got a category wrong, click the right one. Retrain the model later and it will learn from it.</p>
            <div className="overflow-x-auto">
              <table className="tbl">
                <thead>
                  <tr>
                    <th>App</th>
                    <th>Window title</th>
                    <th className="text-right">Time</th>
                    <th>Category</th>
                    <th>Decided by</th>
                  </tr>
                </thead>
                <tbody>
                  {data.windows.map((w, i) => (
                    <tr key={i}>
                      <td>{w.app}</td>
                      <td className="max-w-[420px] truncate" title={w.title}>
                        {w.title || <span className="text-ink-2">(no title)</span>}
                      </td>
                      <td className="text-right tabular-nums">{dur(w.seconds)}</td>
                      <td>
                        <div className="no-print">
                          <LabelButtons value={w.label} onChange={(l) => relabel(w, l)} />
                        </div>
                        <span className="print-only hidden">
                          <CategoryChip label={w.label} />
                        </span>
                      </td>
                      <td className="text-xs whitespace-nowrap text-ink-2">
                        {w.source === 'model' ? `🤖 AI · ${Math.round((w.confidence ?? 0) * 100)}% sure` : w.source === 'manual' ? '👤 You' : '📏 Rule'}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </>
        )}
      </Card>
      {tooltip.node}
    </>
  );
}
