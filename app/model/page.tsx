'use client';

import Link from 'next/link';
import { useEffect, useState, type FormEvent, type ReactNode } from 'react';
import Shell, { PageHeader } from '@/components/Shell';
import { CategoryChip } from '@/components/Charts';
import { AnimatedNumber, Card, ErrorBox, Grid, Hero, HeroPill, Loading, Stat, StatGrid, type HeroTone } from '@/components/UI';
import { IconActivity, IconBrain, IconClock, IconTag, IconTrendUp } from '@/components/Icons';
import { useFeedback } from '@/components/Feedback';
import { api, errMsg } from '@/lib/api';
import { useLive } from '@/lib/useLive';
import { cn } from '@/lib/cn';
import type { ActiveCategory, ModelInfo, PredictResult, TrainResult } from '@/lib/types';

const CLASSES: ActiveCategory[] = ['productive', 'neutral', 'unproductive'];

export default function ModelPage() {
  return (
    <Shell>
      <Model />
    </Shell>
  );
}

function accuracyVerdict(acc: number | null): { tone: HeroTone; emoji: string; title: string; text: string } {
  if (acc == null) return { tone: 'info', emoji: '🤖', title: 'Model trained', text: 'Not enough examples to measure accuracy yet.' };
  if (acc >= 0.85) return { tone: 'good', emoji: '🧠', title: 'The AI is smart!', text: 'It gets most activities right. Keep labeling new windows now and then.' };
  if (acc >= 0.65) return { tone: 'fair', emoji: '📚', title: 'The AI is learning', text: 'It is getting better. Label more windows and train again to improve it.' };
  return { tone: 'low', emoji: '🐣', title: 'The AI is still a beginner', text: 'It needs more examples. Label 100+ windows in Training data, then train again.' };
}

function ModelSummary({ model, labelCount }: { model: NonNullable<ModelInfo['model']>; labelCount: number }) {
  const m = model.metrics;
  const v = accuracyVerdict(m.accuracy);
  return (
    <>
      <Hero
        tone={v.tone}
        emoji={v.emoji}
        title={v.title}
        side={
          <>
            <HeroPill label="Accuracy" value={m.accuracy == null ? '—' : `${Math.round(m.accuracy * 100)}%`} />
            {m.balancedAccuracy != null && <HeroPill label="Balanced" value={`${Math.round(m.balancedAccuracy * 100)}%`} />}
            <HeroPill label="Your labels" value={labelCount} />
          </>
        }
      >
        {v.text}
      </Hero>

      <StatGrid>
        <Stat
          icon={IconTrendUp}
          tone="green"
          label="Test accuracy"
          value={m.accuracy == null ? '—' : <><AnimatedNumber value={m.accuracy * 100} format={(x) => x.toFixed(1)} />%</>}
          sub={`Measured on ${m.testSize} held-out examples`}
        />
        <Stat
          icon={IconActivity}
          tone={m.balancedAccuracy == null ? 'slate' : m.balancedAccuracy >= 0.8 ? 'green' : m.balancedAccuracy >= 0.6 ? 'amber' : 'red'}
          delay={50}
          label="Balanced accuracy"
          value={m.balancedAccuracy == null ? '—' : <><AnimatedNumber value={m.balancedAccuracy * 100} format={(x) => x.toFixed(1)} />%</>}
          sub="Counts every category equally"
        />
        <Stat icon={IconTag} tone="blue" delay={100} label="Training examples" value={<AnimatedNumber value={m.totalSamples} />} sub={`${m.userLabels} yours + ${m.seedSamples} built-in`} />
        <Stat icon={IconActivity} tone="purple" delay={100} label="Vocabulary" value={<AnimatedNumber value={m.vocabSize} />} sub="Words and word pairs learned" />
        <Stat
          icon={IconClock}
          tone="amber"
          delay={150}
          label="Last trained"
          value={<span className="text-lg">{new Date(model.createdAt).toLocaleString([], { dateStyle: 'medium', timeStyle: 'short' })}</span>}
          sub={`Took ${model.trainMs} ms`}
        />
      </StatGrid>

      {m.perClass && m.perClass.length > 0 && (
        <Card
          icon={IconActivity}
          title="How well it knows each category"
          subtitle="A category the model rarely answers with is a weak spot, even when overall accuracy looks fine."
        >
          <div className="overflow-x-auto">
            <table className="tbl">
              <thead>
                <tr>
                  <th>Category</th>
                  <th className="text-right" title="How many test examples really were this category">
                    Examples
                  </th>
                  <th className="text-right" title="How many times the AI answered with this category">
                    AI answered
                  </th>
                  <th className="text-right" title="When the AI says this category, how often it is right">
                    Precision
                  </th>
                  <th title="Of the ones that really were this category, how many the AI caught">Recall</th>
                </tr>
              </thead>
              <tbody>
                {m.perClass.map((c) => {
                  const r = c.recall ?? 0;
                  const bar = r >= 0.8 ? 'bg-good' : r >= 0.5 ? 'bg-warn' : 'bg-bad';
                  return (
                    <tr key={c.label}>
                      <td>
                        <CategoryChip label={c.label} />
                      </td>
                      <td className="text-right tabular-nums">{c.support}</td>
                      <td className={cn('text-right tabular-nums', c.predicted === 0 && 'font-bold text-bad-text')}>{c.predicted}</td>
                      <td className="text-right tabular-nums">{c.precision == null ? '—' : `${Math.round(c.precision * 100)}%`}</td>
                      <td>
                        <span className="flex items-center gap-2">
                          <span className="h-2 w-24 flex-none overflow-hidden rounded-full bg-grid">
                            <span className={cn('block h-full rounded-full', bar)} style={{ width: `${Math.round(r * 100)}%` }} />
                          </span>
                          <b className="tabular-nums">{c.recall == null ? '—' : `${Math.round(r * 100)}%`}</b>
                          {c.predicted === 0 && c.support > 0 && <span className="text-xs font-semibold text-bad-text">never answered</span>}
                        </span>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          <p className="mt-3 text-xs text-ink-2">
            Training gives every category the same total weight, so a rare one (like <b>neutral</b>) still gets learned instead of being ignored. If a row here stays weak, add more
            examples of that category in <Link href="/labels">Training data</Link> and train again.
          </p>
        </Card>
      )}

      {m.confusion && (
        <Card icon={IconBrain} title="Right vs. wrong answers" subtitle="Rows = the correct answer, columns = what the AI said. Green = right, red = wrong.">
          <div className="overflow-x-auto">
            <table className="tbl max-w-[600px]">
              <thead>
                <tr>
                  <th>Correct ↓ / AI said →</th>
                  {CLASSES.map((c) => (
                    <th key={c} className="text-right capitalize">
                      {c}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {m.confusion.map((row, i) => (
                  <tr key={i}>
                    <td>
                      <CategoryChip label={CLASSES[i]} />
                    </td>
                    {row.map((val, j) => (
                      <td
                        key={j}
                        className={cn(
                          'text-right tabular-nums',
                          val > 0 && i === j && 'bg-[#e7f7ea] font-bold text-good-text',
                          val > 0 && i !== j && 'bg-[#fdecec] text-bad-text'
                        )}
                      >
                        {val > 0 && (i === j ? '✓ ' : '✗ ')}
                        {val}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      )}
    </>
  );
}

function Model() {
  const [info, setInfo] = useState<ModelInfo | null>(null);
  const [training, setTraining] = useState(false);
  const [error, setError] = useState('');
  const [test, setTest] = useState<{ app: string; title: string }>({ app: 'chrome', title: 'Funny videos - YouTube - Google Chrome' });
  const [result, setResult] = useState<PredictResult | null>(null);
  const { toast } = useFeedback();

  const load = () => api<ModelInfo>('/model').then(setInfo).catch((e) => setError(errMsg(e)));
  useEffect(() => {
    load();
  }, []);

  // Refresh when the model is retrained (from here or elsewhere) or labels change.
  useLive(['model', 'labels'], load);

  async function train() {
    setTraining(true);
    try {
      const r = await api<TrainResult>('/model/train', { method: 'POST' });
      await load();
      const acc = r?.metrics?.accuracy;
      toast.success(acc == null ? 'Model trained successfully' : `Model trained — ${Math.round(acc * 100)}% accuracy`);
    } catch (e) {
      toast.error(errMsg(e));
    } finally {
      setTraining(false);
    }
  }

  async function tryIt(e: FormEvent) {
    e.preventDefault();
    try {
      setResult(await api<PredictResult>('/model/predict', { method: 'POST', body: test }));
    } catch (err) {
      toast.error(errMsg(err));
    }
  }

  const howTo: ReactNode[] = [
    <>
      Open <Link href="/labels">Training data</Link> and review the most-used windows (aim for 200–300 labels).
    </>,
    <>
      Come back here and click <b>Train model</b>.
    </>,
    <>Check the accuracy. If it is low, add more labels and train again.</>,
    <>Repeat every week or month as new apps and websites appear.</>,
  ];

  return (
    <>
      <PageHeader title="AI model" subtitle="Reads the app name and window title and decides if the activity is productive, neutral or unproductive.">
        <button className="btn btn-primary" onClick={train} disabled={training}>
          <IconBrain size={16} className={training ? 'animate-spin' : ''} /> {training ? 'Training…' : 'Train model'}
        </button>
      </PageHeader>
      <ErrorBox error={error} />

      {!info ? (
        <Loading full />
      ) : !info.model ? (
        <Hero tone="info" emoji="🤖" title="No model trained yet">
          Right now simple keyword rules are used. Click <b>Train model</b> to create your own AI.
        </Hero>
      ) : (
        <ModelSummary model={info.model} labelCount={info.labelCount} />
      )}

      <Grid>
        <Card icon={IconBrain} title="🧪 Try the model" subtitle="Type any app and window title to see what the AI says.">
          <form onSubmit={tryIt} className="grid gap-2.5">
            <input placeholder="App (e.g. chrome)" value={test.app} onChange={(e) => setTest({ ...test, app: e.target.value })} />
            <input placeholder="Window title" value={test.title} onChange={(e) => setTest({ ...test, title: e.target.value })} />
            <div>
              <button className="btn btn-primary">Predict</button>
            </div>
          </form>
          {result && (
            <div className="mt-3.5 flex animate-fade-up items-center gap-2 rounded-xl bg-soft p-3">
              <CategoryChip label={result.label} />
              <span className="text-ink-2">
                {result.source === 'manual' ? '(your label)' : result.source === 'model' ? `(AI is ${Math.round(result.confidence * 100)}% sure)` : '(keyword rule)'}
              </span>
            </div>
          )}
        </Card>
        <Card icon={IconTrendUp} title="📈 How to make the AI smarter" delay={80}>
          <ol className="m-0 list-none space-y-3 p-0">
            {howTo.map((step, i) => (
              <li key={i} className="flex items-start gap-3">
                <span className="grid size-7 flex-none place-items-center rounded-full bg-brand-grad text-xs font-bold text-white">{i + 1}</span>
                <span className="pt-1">{step}</span>
              </li>
            ))}
          </ol>
        </Card>
      </Grid>
    </>
  );
}
