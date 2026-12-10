'use client';

import Link from 'next/link';
import { useCallback, useEffect, useState } from 'react';
import Shell, { PageHeader } from '@/components/Shell';
import AgentHealth from '@/components/AgentHealth';
import DateRangePicker from '@/components/DateRangePicker';
import { Donut, Legend, RankList, StackedBar, StackedColumns, Swatch, useTooltip, type Tooltip } from '@/components/Charts';
import { AnimatedNumber, Avatar, Card, Empty, ErrorBox, Grid, Hero, HeroPill, Loading, ScoreBadge, Stat, StatGrid, verdict } from '@/components/UI';
import { IconActivity, IconAlert, IconBrain, IconClock, IconDownload, IconMonitor, IconRefresh, IconTrendUp, IconUsers } from '@/components/Icons';
import { api, download, errMsg, qs } from '@/lib/api';
import { CATS, dur, hourLabel, prettyDate, rangeLabel } from '@/lib/format';
import { useDateRange } from '@/lib/useDateRange';
import { useLive } from '@/lib/useLive';
import type { EmployeeRow, HourlyTotal, OverviewResponse, Totals } from '@/lib/types';

export default function OverviewPage() {
  return (
    <Shell>
      <Overview />
    </Shell>
  );
}

function Overview() {
  const [range, setRange] = useDateRange('today');
  const [data, setData] = useState<OverviewResponse | null>(null);
  const [error, setError] = useState('');
  const tooltip = useTooltip();

  const load = useCallback(() => {
    setError('');
    api<OverviewResponse>(`/reports/overview${qs({ from: range.from, to: range.to })}`)
      .then(setData)
      .catch((e) => setError(errMsg(e)));
  }, [range.from, range.to]);

  useEffect(() => {
    setData(null);
    load();
    const t = setInterval(load, 120000); // fallback in case the live connection drops
    return () => clearInterval(t);
  }, [load]);

  useLive(['activity', 'employees', 'labels', 'model'], load); // agents reporting, or a retrain re-classifying history

  const singleDay = range.from === range.to;

  return (
    <>
      <PageHeader title="Overview" subtitle={rangeLabel(range.from, range.to)}>
        <DateRangePicker value={range} onChange={setRange} />
        <button className="btn btn-icon" onClick={load} title="Refresh" aria-label="Refresh">
          <IconRefresh size={16} />
        </button>
        <button className="btn" onClick={() => download(`/reports/export${qs({ kind: 'summary', from: range.from, to: range.to })}`)}>
          <IconDownload size={16} /> Export
        </button>
      </PageHeader>
      <ErrorBox error={error} />

      {!data ? (
        <Loading full />
      ) : (
        <>
          <TeamHero data={data} singleDay={singleDay} />

          <AgentHealth />

          <StatGrid>
            <Stat icon={IconUsers} tone="green" label="Online now" value={<><AnimatedNumber value={data.counts.online} /> / {data.counts.employees}</>} sub={`${data.counts.active} worked in this period`} />
            <Stat icon={IconActivity} tone="blue" delay={50} label="Team active time" value={dur(data.team.activeSec)} sub={`Idle ${dur(data.team.idleSec)}`} />
            <Stat icon={IconTrendUp} tone="purple" delay={100} label="Productive share" value={<><AnimatedNumber value={data.team.productivePct} />%</>} sub={`${dur(data.team.productiveSec)} of active time`} />
            <Stat icon={IconAlert} tone="red" delay={150} label="Unproductive time" value={dur(data.team.unproductiveSec)} sub="Social media, video, games…" />
            <Stat icon={IconBrain} tone="amber" delay={200} label="Average score" value={<AnimatedNumber value={data.avgScore} />} sub="Out of 100" />
          </StatGrid>

          <Grid cols="3-1">
            <Card
              icon={IconClock}
              title={singleDay ? 'Team activity by hour' : 'Team activity by day'}
              subtitle={singleDay ? 'Total time across all employees for each hour' : 'Total time across all employees for each day'}
            >
              <Legend />
              {singleDay ? (
                <StackedColumns
                  tooltip={tooltip}
                  items={hourWindow(data.hourly).map((h) => ({
                    key: h.hour,
                    label: `${hourLabel(h.hour)} – ${hourLabel((h.hour + 1) % 24)}`,
                    tickLabel: h.hour % 2 === 0 ? hourLabel(h.hour) : '',
                    data: h,
                  }))}
                />
              ) : (
                <StackedColumns
                  tooltip={tooltip}
                  items={data.daily.map((d, i) => ({
                    key: d.date,
                    label: `${prettyDate(d.date)} · ${d.people} people · score ${d.score}`,
                    tickLabel: data.daily.length <= 14 || i % Math.ceil(data.daily.length / 10) === 0 ? prettyDate(d.date, { day: 'numeric', month: 'short' }) : '',
                    data: d,
                  }))}
                />
              )}
            </Card>

            <Card icon={IconActivity} title="Where the time went" subtitle="Share of all tracked time" delay={80}>
              <TimeSplit totals={data.team} tooltip={tooltip} />
            </Card>
          </Grid>

          <Grid>
            <Card icon={IconTrendUp} title="🏆 Top performers" subtitle="Highest score in this period" actions={<Link href="/employees">View all</Link>}>
              <Ranking rows={data.ranking.slice(0, 5)} tooltip={tooltip} medals />
            </Card>
            <Card icon={IconAlert} title="🔔 Needs attention" subtitle="Lowest score in this period" delay={80}>
              <Ranking rows={[...data.ranking].reverse().slice(0, 5)} tooltip={tooltip} />
            </Card>
          </Grid>

          <Grid>
            <Card icon={IconMonitor} title="Top apps" subtitle="Most used applications across the team">
              {data.topApps.length === 0 ? (
                <Empty>No app usage yet.</Empty>
              ) : (
                <RankList
                  items={data.topApps.map((a) => ({
                    key: a.app,
                    main: (
                      <>
                        <b className="block truncate font-semibold">{a.app}</b>
                        <div className="mt-1.5">
                          <StackedBar data={a} tooltip={tooltip} title={a.app} withIdle={false} />
                        </div>
                      </>
                    ),
                    side: (
                      <span className="whitespace-nowrap tabular-nums">
                        {dur(a.seconds)} <span className="text-ink-2">· {a.people} {a.people === 1 ? 'person' : 'people'}</span>
                      </span>
                    ),
                  }))}
                />
              )}
            </Card>
            <Card icon={IconAlert} title="Top distractions" subtitle="Unproductive websites and apps" delay={80}>
              {data.topDistractions.length === 0 ? (
                <Empty>No unproductive activity. 🎉</Empty>
              ) : (
                <RankList
                  items={data.topDistractions.map((d) => ({
                    key: `${d.app}|${d.title}`,
                    main: (
                      <span title={d.title}>
                        <b className="block truncate font-semibold">{d.title || d.app}</b>
                        <small className="block truncate text-xs text-ink-2">
                          {d.app} · {d.people.join(', ')}
                        </small>
                      </span>
                    ),
                    side: <span className="font-semibold whitespace-nowrap text-bad-text tabular-nums">{dur(d.seconds)}</span>,
                  }))}
                />
              )}
            </Card>
          </Grid>
        </>
      )}
      {tooltip.node}
    </>
  );
}

/** Plain-language summary at the top of the page. */
function TeamHero({ data, singleDay }: { data: OverviewResponse; singleDay: boolean }) {
  const hasData = data.team.trackedSec > 0;
  const v = verdict(data.avgScore, hasData);
  const best = data.ranking[0];
  const worst = data.ranking.length > 1 ? data.ranking[data.ranking.length - 1] : null;
  const topDistraction = data.topDistractions[0];
  const when = singleDay ? 'today' : 'in this period';

  return (
    <Hero
      tone={v.tone}
      emoji={v.emoji}
      title={hasData ? `${v.title} — team score ${data.avgScore} / 100 ${when}` : v.title}
      side={
        hasData && (
          <>
            <HeroPill label="Productive" value={`${data.team.productivePct}%`} />
            <HeroPill label="Active time" value={dur(data.team.activeSec)} />
            <HeroPill label="People" value={`${data.counts.active} / ${data.counts.employees}`} />
          </>
        )
      }
    >
      {hasData ? (
        <>
          <b>{data.counts.active}</b> of {data.counts.employees} people worked {when}, and <b>{data.team.productivePct}%</b> of their active time was productive.
          {best && (
            <>
              {' '}Best: <b>{best.name}</b> ({best.score}).
            </>
          )}
          {worst && worst.employeeId !== best?.employeeId && (
            <>
              {' '}Lowest: <b>{worst.name}</b> ({worst.score}).
            </>
          )}
          {topDistraction && (
            <>
              {' '}Biggest distraction: <b>{shortTitle(topDistraction.title || topDistraction.app)}</b> ({dur(topDistraction.seconds)}).
            </>
          )}
        </>
      ) : (
        'Nothing has been recorded yet. Make sure the agent is running on employee PCs.'
      )}
    </Hero>
  );
}

function shortTitle(t: string): string {
  return t.length > 40 ? `${t.slice(0, 40)}…` : t;
}

function hourWindow(hourly: HourlyTotal[]): HourlyTotal[] {
  const withData = hourly.filter((h) => h.activeSec + h.idleSec > 0).map((h) => h.hour);
  const from = Math.min(8, ...withData);
  const to = Math.max(19, ...withData);
  return hourly.filter((h) => h.hour >= from && h.hour <= to);
}

function TimeSplit({ totals, tooltip }: { totals: Totals; tooltip: Tooltip }) {
  const tracked = totals.trackedSec || 0;
  if (!tracked) return <Empty>No activity yet.</Empty>;
  return (
    <div className="flex flex-wrap items-center justify-center gap-5">
      <Donut
        data={totals}
        tooltip={tooltip}
        center={
          <>
            <b className="text-[26px] leading-tight font-extrabold">
              <AnimatedNumber value={totals.productivePct} />%
            </b>
            <span className="text-xs text-ink-2">productive</span>
          </>
        }
      />
      <table className="tbl min-w-[200px] flex-1">
        <tbody>
          {CATS.map((c) => {
            const sec = totals[`${c.key}Sec`];
            return (
              <tr key={c.key}>
                <td>
                  <span className="inline-flex items-center gap-1.5 text-xs">
                    <Swatch cat={c.key} /> {c.label}
                  </span>
                </td>
                <td className="text-right tabular-nums">{dur(sec)}</td>
                <td className="w-14 text-right text-ink-2 tabular-nums">{Math.round((sec / tracked) * 100)}%</td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

function Ranking({ rows, tooltip, medals }: { rows: EmployeeRow[]; tooltip: Tooltip; medals?: boolean }) {
  if (!rows.length) return <Empty>No employee activity in this period.</Empty>;
  return (
    <RankList
      medals={medals}
      items={rows.map((r) => ({
        key: r.employeeId,
        main: (
          <span className="flex items-center gap-2.5">
            <Avatar name={r.name} online={r.online} />
            <span className="min-w-0 flex-1">
              <Link href={`/employee/${encodeURIComponent(r.employeeId)}`} className="block truncate font-semibold">
                {r.name}
              </Link>
              <div className="mt-1.5">
                <StackedBar data={r} tooltip={tooltip} title={r.name} />
              </div>
            </span>
          </span>
        ),
        side: <ScoreBadge score={r.score} />,
      }))}
    />
  );
}
