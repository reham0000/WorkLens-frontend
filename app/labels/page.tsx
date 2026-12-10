'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import Shell, { PageHeader } from '@/components/Shell';
import { CategoryChip } from '@/components/Charts';
import { Alert, Card, Empty, ErrorBox, Hero, LabelButtons, Loading, Segmented } from '@/components/UI';
import { IconTag } from '@/components/Icons';
import { useFeedback } from '@/components/Feedback';
import { api, errMsg } from '@/lib/api';
import { useLive } from '@/lib/useLive';
import { dur } from '@/lib/format';
import type { LabelRow, UnlabeledItem } from '@/lib/types';

const cap = (l: string): string => l[0].toUpperCase() + l.slice(1);

export default function LabelsPage() {
  return (
    <Shell>
      <Labels />
    </Shell>
  );
}

function Labels() {
  const [tab, setTab] = useState('todo');
  const [items, setItems] = useState<UnlabeledItem[] | null>(null);
  const [labels, setLabels] = useState<LabelRow[] | null>(null);
  const [picked, setPicked] = useState<Record<string, string>>({}); // "app|title" -> label
  const [msg, setMsg] = useState('');
  const [error, setError] = useState('');
  const { toast } = useFeedback();

  const keyOf = (it: { app: string; title: string }): string => `${it.app}|${it.title}`;

  const loadTodo = () =>
    api<UnlabeledItem[]>('/labels/unlabeled?limit=60')
      .then((list) => {
        setItems(list);
        setPicked(Object.fromEntries(list.map((it) => [keyOf(it), it.suggestion])));
      })
      .catch((e) => setError(errMsg(e)));
  const loadDone = () => api<LabelRow[]>('/labels').then(setLabels).catch((e) => setError(errMsg(e)));

  useEffect(() => {
    loadTodo();
    loadDone();
  }, []);

  // A retrain re-classifies everything (so the guesses change), and new activity
  // brings new windows to review — refresh both lists when any of that happens.
  useLive(['labels', 'model', 'activity'], () => {
    loadTodo();
    loadDone();
  });

  async function saveAll() {
    if (!items) return;
    const body = { items: items.map((it) => ({ app: it.app, title: it.title, label: picked[keyOf(it)] })) };
    try {
      const r = await api<{ saved: number }>('/labels', { method: 'POST', body });
      setMsg(`Saved ${r.saved} labels.`);
      toast.success(`Saved ${r.saved} labels`);
      await Promise.all([loadTodo(), loadDone()]);
    } catch (e) {
      toast.error(errMsg(e));
    }
  }

  async function remove(id: string) {
    try {
      await api(`/labels/${id}`, { method: 'DELETE' });
      toast.success('Label removed');
      loadDone();
      loadTodo();
    } catch (e) {
      toast.error(errMsg(e));
    }
  }

  return (
    <>
      <PageHeader title="Training data" subtitle="Teach the AI which activity counts as work.">
        <Segmented
          value={tab}
          onChange={setTab}
          options={[
            { key: 'todo', label: 'To review', count: items?.length ?? 0 },
            { key: 'done', label: 'Labeled', count: labels?.length ?? 0 },
          ]}
        />
      </PageHeader>
      <ErrorBox error={error} />

      <Hero tone="info" emoji="🧑‍🏫" title="You are the teacher here">
        Each row is a window someone used. The AI's guess is already selected. Fix the wrong ones and click <b>Save all</b>. Then go to <b>AI model</b> and click <b>Train model</b>. The more you label, the smarter it gets.
      </Hero>

      {msg && (
        <Alert type="success">
          ✅ {msg} Next step: <Link href="/model">train the AI model →</Link>
        </Alert>
      )}

      {tab === 'todo' && (
        <Card
          flush
          icon={IconTag}
          title="Review the AI's guesses"
          subtitle="Most-used windows from the last 14 days are shown first."
          actions={
            items?.length ? (
              <button className="btn btn-primary" onClick={saveAll}>
                Save all ({items.length})
              </button>
            ) : null
          }
        >
          {!items ? (
            <Loading />
          ) : items.length === 0 ? (
            <Empty>🎉 Everything from the last 14 days is labeled. New windows will show up here as people work.</Empty>
          ) : (
            <div className="overflow-x-auto">
              <table className="tbl">
                <thead>
                  <tr>
                    <th>App</th>
                    <th>Window title</th>
                    <th className="text-right">Time</th>
                    <th className="text-right">People</th>
                    <th>Category</th>
                    <th>AI guess</th>
                  </tr>
                </thead>
                <tbody>
                  {items.map((it) => {
                    const k = keyOf(it);
                    return (
                      <tr key={k}>
                        <td className="font-semibold">{it.app}</td>
                        <td className="max-w-[420px] truncate" title={it.title}>
                          {it.title || <span className="text-ink-2">(no title)</span>}
                        </td>
                        <td className="text-right tabular-nums">{dur(it.seconds)}</td>
                        <td className="text-right tabular-nums">{it.people}</td>
                        <td>
                          <LabelButtons value={picked[k]} onChange={(l) => setPicked({ ...picked, [k]: l })} />
                        </td>
                        <td className="text-xs whitespace-nowrap text-ink-2">
                          🤖 {cap(it.suggestion)} {it.confidence != null ? `· ${Math.round(it.confidence * 100)}%` : '· rule'}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </Card>
      )}

      {tab === 'done' && (
        <Card flush icon={IconTag} title="Your labels" subtitle="These always win over the AI's guess and are used to train it.">
          {!labels ? (
            <Loading />
          ) : labels.length === 0 ? (
            <Empty>No labels yet.</Empty>
          ) : (
            <div className="overflow-x-auto">
              <table className="tbl">
                <thead>
                  <tr>
                    <th>App</th>
                    <th>Window title</th>
                    <th>Category</th>
                    <th />
                  </tr>
                </thead>
                <tbody>
                  {labels.map((l) => (
                    <tr key={l._id}>
                      <td className="font-semibold">{l.app}</td>
                      <td className="max-w-[420px] truncate" title={l.title}>
                        {l.title}
                      </td>
                      <td>
                        <CategoryChip label={l.label} />
                      </td>
                      <td className="text-right">
                        <button className="btn btn-sm hover:border-red-300 hover:bg-red-50 hover:text-bad-text" onClick={() => remove(l._id)}>
                          Delete
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Card>
      )}
    </>
  );
}
