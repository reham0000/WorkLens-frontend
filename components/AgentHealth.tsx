'use client';

import Link from 'next/link';
import { useCallback, useEffect, useState } from 'react';
import { Avatar, Card } from '@/components/UI';
import { IconHeartPulse } from '@/components/Icons';
import { api } from '@/lib/api';
import { ago } from '@/lib/format';
import { cn } from '@/lib/cn';
import { useLive } from '@/lib/useLive';
import type { HealthResponse } from '@/lib/types';

// Shows which employee PCs are reporting and which agents have gone silent.
// "Silent" = the agent was active recently but stopped sending data (likely closed/crashed).

type PillKey = 'online' | 'recent' | 'silent' | 'offline';

const PILLS: ReadonlyArray<{ key: PillKey; label: string; dot: string; text: string }> = [
  { key: 'online', label: 'Online', dot: 'bg-good', text: 'text-good-text' },
  { key: 'recent', label: 'Away', dot: 'bg-warn', text: 'text-warn-text' },
  { key: 'silent', label: 'Silent', dot: 'bg-bad', text: 'text-bad-text' },
  { key: 'offline', label: 'Offline', dot: 'bg-axis', text: 'text-ink-2' },
];

const PROBLEM: Record<'silent' | 'never', { emoji: string; label: string; hint: string }> = {
  silent: { emoji: '🔴', label: 'Stopped reporting', hint: 'Was active today but went silent. Restart the PC or sign out and in.' },
  never: { emoji: '⚪', label: 'No data yet', hint: 'Installed but never sent anything. Make sure the agent started.' },
};

export default function AgentHealth() {
  const [data, setData] = useState<HealthResponse | null>(null);
  const load = useCallback(() => {
    api<HealthResponse>('/agents/health').then(setData).catch(() => {});
  }, []);
  useEffect(() => {
    load();
    const t = setInterval(load, 60000); // also time-based: catches an agent going silent
    return () => clearInterval(t);
  }, [load]);

  useLive(['activity', 'employees', 'invites'], load);

  if (!data || data.summary.total === 0) return null;

  const s = data.summary;
  const problems = data.agents.filter((a) => a.status === 'silent' || a.status === 'never');
  const hasAlerts = problems.length > 0;

  return (
    <Card
      icon={IconHeartPulse}
      title="Agent health"
      subtitle="Which PCs are sending data right now"
      className={hasAlerts ? 'ring-2 ring-red-200' : ''}
      actions={
        <span className="flex flex-wrap items-center gap-3">
          {PILLS.map((p) => (
            <span key={p.key} className={cn('inline-flex items-center gap-1.5 text-xs font-semibold', s[p.key] ? p.text : 'text-ink-3')}>
              <i className={cn('size-2 rounded-full', s[p.key] ? p.dot : 'bg-grid')} />
              {s[p.key] + (p.key === 'silent' ? s.never : 0)} {p.label}
            </span>
          ))}
        </span>
      }
    >
      {!hasAlerts ? (
        <p className="flex items-center gap-2 py-1 text-sm text-good-text">
          <span className="text-lg">✅</span> All {s.total} agents are reporting normally.
        </p>
      ) : (
        <>
          <div className="mb-3 flex items-center gap-2 rounded-xl bg-[#fdecec] px-3.5 py-2.5 text-sm font-semibold text-bad-text">
            <span className="text-lg">⚠️</span> {problems.length} {problems.length === 1 ? 'agent needs' : 'agents need'} attention — these PCs are not sending data.
          </div>
          <div className="overflow-x-auto">
            <table className="tbl">
              <thead>
                <tr>
                  <th>Employee</th>
                  <th>Problem</th>
                  <th>Last seen</th>
                  <th />
                </tr>
              </thead>
              <tbody>
                {problems.map((a) => {
                  const p = PROBLEM[a.status as 'silent' | 'never'];
                  return (
                    <tr key={a.employeeId}>
                      <td>
                        <span className="flex items-center gap-2.5">
                          <Avatar name={a.name} />
                          <span>
                            <b className="block font-semibold whitespace-nowrap">{a.name}</b>
                            <small className="text-xs text-ink-2">{a.hostname || a.employeeId}</small>
                          </span>
                        </span>
                      </td>
                      <td>
                        <span className="font-semibold whitespace-nowrap text-bad-text">
                          {p.emoji} {p.label}
                        </span>
                        <small className="block max-w-[320px] text-xs text-ink-2">{p.hint}</small>
                      </td>
                      <td className="text-xs whitespace-nowrap text-ink-2">{a.lastSeen ? ago(a.lastSeen) : 'never'}</td>
                      <td className="text-right">
                        <Link href={`/employee/${encodeURIComponent(a.employeeId)}`} className="btn btn-sm hover:no-underline">
                          Open
                        </Link>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </>
      )}
    </Card>
  );
}
