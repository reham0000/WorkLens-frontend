'use client';

import Link from 'next/link';
import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react';
import Shell, { PageHeader } from '@/components/Shell';
import { Alert, Avatar, Card, Empty, ErrorBox, Grid, Hero, Loading, Stat, StatGrid } from '@/components/UI';
import { IconCheck, IconClock, IconCopy, IconLink, IconMonitor, IconRefresh, IconTrash, IconUserPlus } from '@/components/Icons';
import { useFeedback } from '@/components/Feedback';
import { api, errMsg } from '@/lib/api';
import { useLive } from '@/lib/useLive';
import { copyText } from '@/lib/clipboard';
import { ago } from '@/lib/format';
import { cn } from '@/lib/cn';
import type { CreateInviteResponse, Invite, InvitesResponse, InviteStatus } from '@/lib/types';

export default function InvitesPage() {
  return (
    <Shell>
      <Invites />
    </Shell>
  );
}

const STATUS: Record<InviteStatus, { emoji: string; text: string; cls: string }> = {
  pending: { emoji: '🟡', text: 'Waiting for employee', cls: 'bg-amber-50 text-amber-800 ring-amber-200' },
  agreed: { emoji: '🔵', text: 'Agreed · installing', cls: 'bg-blue-50 text-blue-800 ring-blue-200' },
  installed: { emoji: '🟢', text: 'Installed', cls: 'bg-green-50 text-green-800 ring-green-200' },
  expired: { emoji: '⌛', text: 'Expired', cls: 'bg-slate-100 text-slate-600 ring-slate-200' },
  revoked: { emoji: '⛔', text: 'Cancelled', cls: 'bg-red-50 text-red-700 ring-red-200' },
};

const EXPIRY: ReadonlyArray<{ hours: number; label: string }> = [
  { hours: 1, label: '1 hour' },
  { hours: 24, label: '24 hours' },
  { hours: 72, label: '3 days' },
  { hours: 168, label: '7 days' },
];

function StatusChip({ status }: { status: InviteStatus }) {
  const s = STATUS[status] || STATUS.pending;
  return (
    <span className={cn('inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-semibold whitespace-nowrap ring-1', s.cls)}>
      <span aria-hidden>{s.emoji}</span>
      {s.text}
    </span>
  );
}

function timeLeft(date: string): string {
  const ms = new Date(date).getTime() - Date.now();
  if (ms <= 0) return 'expired';
  const h = Math.floor(ms / 3600_000);
  if (h >= 24) return `${Math.floor(h / 24)}d ${h % 24}h left`;
  if (h >= 1) return `${h}h ${Math.floor((ms % 3600_000) / 60_000)}m left`;
  return `${Math.max(1, Math.floor(ms / 60_000))}m left`;
}

function CopyButton({ text, label = 'Copy', className = '' }: { text: string; label?: string; className?: string }) {
  const [done, setDone] = useState(false);
  const { toast } = useFeedback();
  async function copy() {
    if (await copyText(text)) {
      setDone(true);
      setTimeout(() => setDone(false), 1800);
    } else {
      toast.error('Could not copy automatically. Select the text and copy it manually.');
    }
  }
  return (
    <button type="button" className={cn('btn', done && 'border-green-300 bg-green-50 text-green-700', className)} onClick={copy}>
      {done ? <IconCheck size={16} /> : <IconCopy size={16} />} {done ? 'Copied!' : label}
    </button>
  );
}

function Invites() {
  const [data, setData] = useState<InvitesResponse | null>(null);
  const [error, setError] = useState('');
  const [name, setName] = useState('');
  const [hours, setHours] = useState(24);
  const [creating, setCreating] = useState(false);
  const [created, setCreated] = useState<Invite | null>(null);
  const [origin, setOrigin] = useState('');
  const { toast, confirm } = useFeedback();

  useEffect(() => setOrigin(window.location.origin), []);

  const load = useCallback(() => {
    api<InvitesResponse>('/invites')
      .then(setData)
      .catch((e) => setError(errMsg(e)));
  }, []);

  useEffect(() => {
    load();
    const t = setInterval(load, 30000); // fallback; live events do the real-time updates
    return () => clearInterval(t);
  }, [load]);

  useLive(['invites'], load, { debounceMs: 300 });

  const base = (data?.dashboardUrl || origin).replace(/\/+$/, '');
  const linkFor = (code: string) => `${base}/join/${code}`;
  const localOnly = !data?.dashboardUrl && /localhost|127\.0\.0\.1/.test(origin);

  async function create(e: FormEvent) {
    e.preventDefault();
    setCreating(true);
    try {
      const r = await api<CreateInviteResponse>('/invites', { method: 'POST', body: { name, hours } });
      setCreated(r.invite);
      toast.success(`Invite link created for ${r.invite.name}`);
      setName('');
      load();
    } catch (err) {
      toast.error(errMsg(err));
    } finally {
      setCreating(false);
    }
  }

  async function cancel(inv: Invite) {
    const installed = inv.status === 'installed';
    const ok = await confirm({
      title: installed ? `Disconnect ${inv.name}'s PC?` : `Cancel ${inv.name}'s invite?`,
      message: installed ? 'The PC will stop sending data. Old reports stay.' : 'The invite link will stop working.',
      danger: true,
      confirmLabel: installed ? 'Disconnect' : 'Cancel invite',
      cancelLabel: 'Keep',
    });
    if (!ok) return;
    try {
      await api(`/invites/${inv.code}/cancel`, { method: 'POST' });
      if (created?.code === inv.code) setCreated(null);
      toast.success(installed ? `${inv.name}'s PC disconnected` : `Invite for ${inv.name} cancelled`);
      load();
    } catch (err) {
      toast.error(errMsg(err));
    }
  }

  async function remove(inv: Invite) {
    const ok = await confirm({
      title: `Remove ${inv.name}'s invite?`,
      message: 'This only deletes the invite record from this list. The employee and their reports are not affected.',
      danger: true,
      confirmLabel: 'Remove',
    });
    if (!ok) return;
    try {
      await api(`/invites/${inv.code}`, { method: 'DELETE' });
      if (created?.code === inv.code) setCreated(null);
      toast.success('Invite removed');
      load();
    } catch (err) {
      toast.error(errMsg(err));
    }
  }

  const list = data?.invites || [];
  const count = (s: InviteStatus) => list.filter((i) => i.status === s).length;
  const createdLive = created && (list.find((i) => i.code === created.code) || created);

  // Group invites by employee name (case-insensitive) so the same person's PCs/links
  // show under one merged row instead of repeating the name.
  const groups = useMemo(() => {
    const rank: Record<InviteStatus, number> = { installed: 0, agreed: 1, pending: 2, expired: 3, revoked: 4 };
    const map = new Map<string, { name: string; invites: Invite[] }>();
    for (const inv of list) {
      const key = inv.name.trim().toLowerCase();
      const g = map.get(key) || { name: inv.name, invites: [] };
      g.invites.push(inv);
      map.set(key, g);
    }
    const out = [...map.values()];
    for (const g of out) g.invites.sort((a, b) => rank[a.status] - rank[b.status] || new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
    // newest person first (by their most recent invite)
    out.sort((a, b) => Math.max(...b.invites.map((i) => new Date(i.createdAt).getTime())) - Math.max(...a.invites.map((i) => new Date(i.createdAt).getTime())));
    return out;
  }, [list]);

  // warn while typing if this person already has a link / PC
  const nameMatch = useMemo(() => {
    const k = name.trim().toLowerCase();
    return k ? groups.find((g) => g.name.trim().toLowerCase() === k) : undefined;
  }, [name, groups]);

  return (
    <>
      <PageHeader title="Add employee" subtitle="Send a link. The employee clicks it, agrees, and pastes one command. Done.">
        <button className="btn btn-icon" onClick={load} title="Refresh" aria-label="Refresh">
          <IconRefresh size={16} />
        </button>
      </PageHeader>
      <ErrorBox error={error} />

      <Hero tone="info" emoji="🔗" title="Add a new PC in 2 minutes">
        <div className="mt-1 flex flex-wrap items-center gap-2">
          {['① Create a link here', '② Send it on WhatsApp / email', '③ Employee clicks “I agree” and pastes one command'].map((s, i) => (
            <span key={s} className="flex items-center gap-2">
              <span className="rounded-full border border-white/25 bg-white/15 px-3 py-1 text-sm font-semibold backdrop-blur-sm">{s}</span>
              {i < 2 && <span aria-hidden>→</span>}
            </span>
          ))}
        </div>
      </Hero>

      {localOnly && (
        <Alert type="error">
          ⚠️ Links will start with <b>localhost</b>, which other PCs cannot open. Set <code>PUBLIC_DASHBOARD_URL</code> in <code>ai-backend/.env</code> (e.g.{' '}
          <code>http://192.168.1.206:3000</code>) and restart the backend.
        </Alert>
      )}

      <StatGrid>
        <Stat icon={IconClock} tone="amber" label="Waiting" value={count('pending')} sub="Link sent, not opened yet" />
        <Stat icon={IconLink} tone="blue" delay={50} label="Installing" value={count('agreed')} sub="Agreed, command not run yet" />
        <Stat icon={IconMonitor} tone="green" delay={100} label="Installed" value={count('installed')} sub="PCs connected with a link" />
        <Stat icon={IconUserPlus} tone="slate" delay={150} label="Expired / cancelled" value={count('expired') + count('revoked')} sub="Links that no longer work" />
      </StatGrid>

      <Grid>
        <Card icon={IconUserPlus} title="Create an invite link" subtitle="One link per employee. It works only once.">
          <form onSubmit={create} className="grid gap-3">
            <label>
              <span className="mb-1.5 block text-xs font-semibold text-ink-2">Employee name</span>
              <input className="w-full" placeholder="e.g. Karim Hossain" value={name} maxLength={80} onChange={(e) => setName(e.target.value)} />
              {nameMatch && (
                <small className="mt-1.5 flex items-start gap-1.5 rounded-lg bg-amber-50 px-2.5 py-1.5 text-xs text-amber-800">
                  <span aria-hidden>ℹ️</span>
                  <span>
                    <b>{nameMatch.name}</b> already has{' '}
                    {nameMatch.invites.filter((i) => i.status === 'installed').length > 0
                      ? `${nameMatch.invites.filter((i) => i.status === 'installed').length} PC connected`
                      : 'a link'}
                    . This creates an <b>extra PC</b> for the same person — they will appear together in the list below.
                  </span>
                </small>
              )}
            </label>
            <div>
              <span className="mb-1.5 block text-xs font-semibold text-ink-2">Link works for</span>
              <div className="flex flex-wrap gap-2">
                {EXPIRY.map((x) => (
                  <button
                    type="button"
                    key={x.hours}
                    onClick={() => setHours(x.hours)}
                    className={cn('btn btn-sm', hours === x.hours && 'border-brand bg-brand-soft text-brand')}
                    aria-pressed={hours === x.hours}
                  >
                    {x.label}
                  </button>
                ))}
              </div>
            </div>
            <div>
              <button className="btn btn-primary" disabled={creating || !name.trim()}>
                <IconLink size={16} /> {creating ? 'Creating…' : 'Create link'}
              </button>
            </div>
          </form>

          {createdLive && (
            <div className="mt-5 animate-fade-up rounded-2xl border-2 border-dashed border-indigo-300 bg-gradient-to-br from-indigo-50 to-violet-50 p-4">
              <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                <b className="text-sm">🎉 Link for {createdLive.name} is ready</b>
                <StatusChip status={createdLive.status} />
              </div>
              <div className="mb-3 rounded-xl border border-indigo-200 bg-white px-3 py-2.5 font-mono text-[13px] break-all select-all">{linkFor(createdLive.code)}</div>
              <div className="flex flex-wrap gap-2">
                <CopyButton text={linkFor(createdLive.code)} label="Copy link" className="btn-primary" />
                <a
                  className="btn hover:no-underline"
                  href={`https://wa.me/?text=${encodeURIComponent(`Hi ${createdLive.name}, please open this link on your office PC to set up Office Monitor: ${linkFor(createdLive.code)}`)}`}
                  target="_blank"
                  rel="noreferrer"
                >
                  💬 Send on WhatsApp
                </a>
              </div>
              <p className="mt-3 text-xs text-ink-2">⏰ Works for {timeLeft(createdLive.expiresAt)}. This page updates by itself when the employee installs.</p>
            </div>
          )}
        </Card>

        <Card icon={IconMonitor} title="What the employee does" subtitle="On their own PC, no files to copy" delay={80}>
          <ol className="m-0 list-none space-y-3.5 p-0">
            {([
              ['🔗', 'Opens the link', 'They see what will be monitored.'],
              ['✅', 'Clicks “I agree”', 'A short command appears with a Copy button.'],
              ['⌨️', 'Opens PowerShell and pastes it', 'Start menu → type “PowerShell” → paste → Enter → click “Yes”.'],
              ['🟢', 'Shows up here as “Installed”', 'Their activity appears in Employees within a minute.'],
            ] as const).map(([emoji, title, text], i) => (
              <li key={title} className="flex items-start gap-3" style={{ animationDelay: `${i * 70}ms` }}>
                <span className="grid size-9 flex-none place-items-center rounded-xl bg-brand-grad text-lg shadow-md shadow-indigo-500/30">{emoji}</span>
                <span>
                  <b className="block text-sm">{title}</b>
                  <span className="text-xs text-ink-2">{text}</span>
                </span>
              </li>
            ))}
          </ol>
        </Card>
      </Grid>

      <Card flush icon={IconLink} title="All invites" subtitle="Updates every 10 seconds">
        {!data ? (
          <Loading />
        ) : list.length === 0 ? (
          <Empty>No invites yet. Create the first one above. 👆</Empty>
        ) : (
          <div className="overflow-x-auto">
            <table className="tbl">
              <thead>
                <tr>
                  <th>Employee</th>
                  <th>Status</th>
                  <th>Created</th>
                  <th>Details</th>
                  <th />
                </tr>
              </thead>
              <tbody>
                {groups.map((g) => {
                  const installed = g.invites.filter((i) => i.status === 'installed').length;
                  return g.invites.map((inv, idx) => {
                    const open = inv.status === 'pending' || inv.status === 'agreed';
                    const first = idx === 0;
                    return (
                      <tr key={inv.code}>
                        {first && (
                          <td rowSpan={g.invites.length} className={cn('align-top', g.invites.length > 1 && 'border-l-[3px] border-l-brand/40 bg-[#fafbff]')}>
                            <span className="flex items-center gap-2.5">
                              <Avatar name={g.name} />
                              <span className="min-w-0">
                                <b className="block font-semibold whitespace-nowrap">{g.name}</b>
                                {g.invites.length > 1 && (
                                  <small className="text-xs whitespace-nowrap text-ink-2">
                                    {installed > 0 && `💻 ${installed} PC${installed > 1 ? 's' : ''}`}
                                    {installed > 0 && g.invites.length > installed && ' · '}
                                    {g.invites.length > installed && `${g.invites.length - installed} more link${g.invites.length - installed > 1 ? 's' : ''}`}
                                  </small>
                                )}
                              </span>
                            </span>
                          </td>
                        )}
                        <td>
                          <StatusChip status={inv.status} />
                        </td>
                        <td className="text-xs whitespace-nowrap text-ink-2">{ago(inv.createdAt)}</td>
                        <td className="text-xs whitespace-nowrap text-ink-2">
                          {inv.status === 'installed' && inv.employeeId ? (
                            <Link href={`/employee/${encodeURIComponent(inv.employeeId)}`}>💻 {inv.hostname || inv.employeeId} · open report →</Link>
                          ) : open ? (
                            `⏰ ${timeLeft(inv.expiresAt)}`
                          ) : inv.status === 'revoked' ? (
                            `Cancelled ${ago(inv.revokedAt)}`
                          ) : (
                            'Link no longer works'
                          )}
                        </td>
                        <td className="text-right whitespace-nowrap">
                          <span className="inline-flex gap-1.5">
                            {open && <CopyButton text={linkFor(inv.code)} label="Copy link" className="btn-sm" />}
                            {(open || inv.status === 'installed') && (
                              <button className="btn btn-sm hover:border-red-300 hover:bg-red-50 hover:text-bad-text" onClick={() => cancel(inv)}>
                                {inv.status === 'installed' ? 'Disconnect' : 'Cancel'}
                              </button>
                            )}
                            {(inv.status === 'revoked' || inv.status === 'expired') && (
                              <button className="btn btn-sm hover:border-red-300 hover:bg-red-50 hover:text-bad-text" onClick={() => remove(inv)} title="Remove from list">
                                <IconTrash size={14} /> Remove
                              </button>
                            )}
                          </span>
                        </td>
                      </tr>
                    );
                  });
                })}
              </tbody>
            </table>
          </div>
        )}
      </Card>
    </>
  );
}
