'use client';

import { useCallback, useEffect, useState, type ReactNode } from 'react';
import { useParams } from 'next/navigation';
import { IconCheck, IconCopy } from '@/components/Icons';
import { useFeedback } from '@/components/Feedback';
import { copyText } from '@/lib/clipboard';
import { errMsg } from '@/lib/api';
import { cn } from '@/lib/cn';
import type { JoinInfo } from '@/lib/types';

// Public page an employee opens from an invite link. No login needed.

async function call<T = unknown>(path: string, method = 'GET'): Promise<T> {
  const res = await fetch(`/api${path}`, { method });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || `Request failed (${res.status})`);
  return data as T;
}

export default function JoinPage() {
  const params = useParams();
  const code = Array.isArray(params.code) ? params.code[0] : params.code ?? '';
  const [info, setInfo] = useState<JoinInfo | null>(null);
  const [error, setError] = useState('');
  const [agreeing, setAgreeing] = useState(false);
  const [checked, setChecked] = useState(false);
  const [command, setCommand] = useState('');

  const load = useCallback(
    () =>
      call<JoinInfo>(`/join/${encodeURIComponent(code)}`)
        .then((d) => {
          setInfo(d);
          if (d.command) setCommand(d.command);
        })
        .catch((e) => setError(errMsg(e))),
    [code]
  );

  useEffect(() => {
    load();
  }, [load]);

  // after agreeing, watch for the install to finish
  useEffect(() => {
    if (!command || info?.status === 'installed') return;
    const t = setInterval(load, 5000);
    return () => clearInterval(t);
  }, [command, info?.status, load]);

  async function agree() {
    setAgreeing(true);
    setError('');
    try {
      const r = await call<{ command: string }>(`/join/${encodeURIComponent(code)}/agree`, 'POST');
      setCommand(r.command);
      setInfo((i) => (i ? { ...i, status: 'agreed' } : i));
    } catch (e) {
      setError(errMsg(e));
    } finally {
      setAgreeing(false);
    }
  }

  let body: ReactNode;
  if (error && !info) body = <Message emoji="😕" title="Link not working" text={error} />;
  else if (!info) body = <p className="py-10 text-center text-ink-2">Loading…</p>;
  else if (info.status === 'installed') body = <Message emoji="🎉" title="All done!" text="Prohori is installed on this PC. You can close this page." good />;
  else if (info.status === 'expired' || info.status === 'revoked') body = <Message emoji="⌛" title="This link no longer works" text={info.message} />;
  else if (command) body = <InstallSteps name={info.name} code={code} command={command} />;
  else body = <Consent info={info} checked={checked} setChecked={setChecked} agree={agree} agreeing={agreeing} error={error} />;

  return (
    <div className="grid min-h-screen place-items-center bg-gradient-to-br from-[#1a2236] to-[#111726] p-4">
      <div className="w-full max-w-[560px] animate-fade-up rounded-2xl bg-white p-7 shadow-2xl shadow-black/30 sm:p-9">
        <div className="mb-5">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/prohori-logo.png" alt="Prohori — Smart Office Monitoring" className="h-10 w-auto" />
        </div>
        {body}
      </div>
    </div>
  );
}

function Message({ emoji, title, text, good }: { emoji: string; title: string; text?: ReactNode; good?: boolean }) {
  return (
    <div className="py-4 text-center">
      <div className="mb-3 text-5xl" aria-hidden>
        {emoji}
      </div>
      <h1 className={cn('text-2xl font-bold tracking-tight', good && 'text-good-text')}>{title}</h1>
      <p className="mt-2 text-ink-2">{text}</p>
    </div>
  );
}

function Consent({
  info,
  checked,
  setChecked,
  agree,
  agreeing,
  error,
}: {
  info: JoinInfo;
  checked: boolean;
  setChecked: (b: boolean) => void;
  agree: () => void;
  agreeing: boolean;
  error: string;
}) {
  const m = info.monitoring || {};
  const items: [string, string, string][] = [
    ['🪟', 'Which app or website is open', m.windowTitles ? 'App name and window title' : 'App name only'],
    ['⏱️', 'Active and idle time', `No mouse/keyboard for ${m.idleMinutes || 2}+ min counts as idle`],
    ...(m.screenshots ? [['📸', 'Screenshots', `About every ${m.screenshotMinutes || 5} minutes, only while you are active`] as [string, string, string]] : []),
  ];
  const never = ['Passwords or what you type', 'Your microphone or camera', 'Your files'];

  return (
    <>
      <h1 className="text-[26px] font-extrabold tracking-tight">Hi {info.name} 👋</h1>
      <p className="mt-1 text-ink-2">Your office wants to set up Prohori on this PC. Here is exactly what it does.</p>

      <div className="mt-5 grid gap-2.5">
        <b className="text-xs font-semibold tracking-wide text-ink-2 uppercase">It records</b>
        {items.map(([emoji, title, text], i) => (
          <div key={title} className="flex animate-fade-up items-center gap-3 rounded-xl bg-indigo-50 px-3.5 py-3" style={{ animationDelay: `${i * 80}ms` }}>
            <span className="text-2xl" aria-hidden>
              {emoji}
            </span>
            <span>
              <b className="block text-sm">{title}</b>
              <span className="text-xs text-ink-2">{text}</span>
            </span>
          </div>
        ))}
        <b className="mt-2 text-xs font-semibold tracking-wide text-ink-2 uppercase">It never records</b>
        <div className="flex flex-wrap gap-2">
          {never.map((n) => (
            <span key={n} className="rounded-full bg-green-50 px-3 py-1 text-xs font-semibold text-green-800 ring-1 ring-green-200">
              🚫 {n}
            </span>
          ))}
        </div>
      </div>

      <label className="mt-6 flex cursor-pointer items-start gap-2.5 rounded-xl border border-line p-3 text-sm">
        <input type="checkbox" className="mt-0.5 size-4 accent-indigo-600" checked={checked} onChange={(e) => setChecked(e.target.checked)} />
        <span>I understand that this work PC will be monitored as described above.</span>
      </label>

      <button className="btn btn-primary mt-4 w-full justify-center py-3 text-base" disabled={!checked || agreeing} onClick={agree}>
        {agreeing ? 'Please wait…' : '✅ I agree, show me how to install'}
      </button>
      {error && <p className="mt-3 rounded-xl bg-red-50 px-3 py-2 text-sm text-bad-text">{error}</p>}
      <p className="mt-3 text-center text-xs text-ink-3">⏰ This link expires {new Date(info.expiresAt).toLocaleString([], { dateStyle: 'medium', timeStyle: 'short' })}</p>
    </>
  );
}

function InstallSteps({ name, code, command }: { name: string; code: string; command: string }) {
  const [copied, setCopied] = useState(false);
  const { toast } = useFeedback();
  async function copy() {
    if (await copyText(command)) {
      setCopied(true);
      toast.success('Command copied');
      setTimeout(() => setCopied(false), 2000);
    } else {
      toast.error('Could not copy. Select the command and copy it manually.');
    }
  }

  const steps: { title: string; content: ReactNode }[] = [
    {
      title: 'Copy the command',
      content: (
        <>
          <div className="mt-2 rounded-xl bg-slate-900 px-3.5 py-3 font-mono text-[13px] break-all text-green-300 select-all">{command}</div>
          <button className={cn('btn mt-2', copied ? 'border-green-300 bg-green-50 text-green-700' : 'btn-primary')} onClick={copy}>
            {copied ? <IconCheck size={16} /> : <IconCopy size={16} />} {copied ? 'Copied!' : 'Copy command'}
          </button>
        </>
      ),
    },
    {
      title: 'Open PowerShell',
      content: (
        <p className="mt-1 text-sm text-ink-2">
          Press the <b>Windows key</b>, type <b>PowerShell</b> and press <b>Enter</b>.
        </p>
      ),
    },
    {
      title: 'Paste and press Enter',
      content: (
        <p className="mt-1 text-sm text-ink-2">
          Right-click inside the blue window to paste, press <b>Enter</b>, then click <b>Yes</b> when Windows asks for permission.
        </p>
      ),
    },
  ];

  const easySteps = [
    <>
      Click the button above. Your browser may ask if you want to keep the file — choose <b>Keep</b>.
    </>,
    <>
      Open your <b>Downloads</b> and <b>double-click</b> “Install Prohori”.
    </>,
    <>
      Click <b>Yes</b> when Windows asks for permission, then wait for <b>Done!</b>
    </>,
  ];

  return (
    <>
      <h1 className="text-[26px] font-extrabold tracking-tight">Thanks, {name}! 🙌</h1>
      <p className="mt-1 text-ink-2">Just 3 quick steps:</p>

      <ol className="m-0 mt-5 list-none space-y-4 p-0">
        {steps.map((s, i) => (
          <li key={s.title} className="flex animate-fade-up gap-3.5" style={{ animationDelay: `${i * 90}ms` }}>
            <span className="grid size-9 flex-none place-items-center rounded-full bg-brand-grad font-bold text-white shadow-md shadow-indigo-500/30">{i + 1}</span>
            <div className="min-w-0 flex-1 pt-1.5">
              <b>{s.title}</b>
              {s.content}
            </div>
          </li>
        ))}
      </ol>

      <details className="group mt-5 rounded-xl border border-line p-3.5">
        <summary className="cursor-pointer list-none text-sm font-semibold text-ink-2 select-none">
          <span className="group-open:hidden">▸ </span>
          <span className="hidden group-open:inline">▾ </span>
          Rather not type anything? Download a file instead
        </summary>

        <a
          className="btn btn-primary mt-4 w-full justify-center py-3 text-base"
          href={`/api/install/${encodeURIComponent(code)}/download`}
          download
        >
          ⬇️ Download the installer
        </a>

        <ol className="m-0 mt-4 list-none space-y-3 p-0">
          {easySteps.map((content, i) => (
            <li key={i} className="flex gap-3.5">
              <span className="grid size-8 flex-none place-items-center rounded-full bg-soft text-sm font-bold text-ink-2 ring-1 ring-line">{i + 1}</span>
              <p className="min-w-0 flex-1 pt-1 text-sm text-ink-2">{content}</p>
            </li>
          ))}
        </ol>

        <p className="mt-3 rounded-lg bg-amber-50 px-3 py-2.5 text-xs text-amber-900">
          <b>Windows blocked the file?</b> Right-click it → <b>Properties</b> → tick <b>Unblock</b> → <b>OK</b>, then
          double-click again. If Windows still refuses, use the 3 steps above instead — those always work.
        </p>
      </details>

      <div className="mt-6 flex items-center justify-center gap-2.5 rounded-xl bg-indigo-50 px-3 py-3 text-sm text-indigo-800">
        <span className="size-4 animate-spin rounded-full border-2 border-indigo-200 border-t-indigo-600" />
        Waiting for the install to finish… this page updates by itself.
      </div>
    </>
  );
}
