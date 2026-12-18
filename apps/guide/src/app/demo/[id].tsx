import { Link, useLocalSearchParams, useRouter } from 'expo-router';
import Head from 'expo-router/head';
import { useEffect } from 'react';

import { Inline } from '@/components/markdown';
import { StepVisual } from '@/components/visuals';
import { EXPO_PROJECT, fileUrl, getDemo, type Demo } from '@/demos';
import { timeAgo, useEvidence, type Evidence } from '@/lib/github';

export default function DemoPage() {
  const { id, step: stepParam } = useLocalSearchParams<{ id: string; step?: string }>();
  const router = useRouter();
  const demo = getDemo(id);
  const { evidence, error, loading } = useEvidence(demo);
  const total = demo ? demo.steps.length + 2 : 0; // overview + steps + run it live
  const step = Math.min(Math.max(Number(stepParam ?? 0) || 0, 0), Math.max(total - 1, 0));

  const go = (n: number) => router.setParams({ step: String(n) });

  // Arrow keys move through the steps while presenting.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
      if (e.key === 'ArrowRight' && step < total - 1) router.setParams({ step: String(step + 1) });
      if (e.key === 'ArrowLeft' && step > 0) router.setParams({ step: String(step - 1) });
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [step, total, router]);

  if (!demo) {
    return (
      <div className="page">
        <p>
          No demo named &quot;{id}&quot;. <Link href="/">See all demos</Link>.
        </p>
      </div>
    );
  }

  const titles = ['Overview', ...demo.steps.map((s) => s.title), 'Run it live'];

  return (
    <div className="demo">
      <Head>
        <title>{`${demo.title} · Expo demo harness`}</title>
      </Head>
      <aside className="steps">
        <Link href="/" className="back">
          ← All demos
        </Link>
        <h1>{demo.title}</h1>
        <ol>
          {titles.map((title, i) => (
            <li key={title} className={i === step ? 'active' : ''}>
              <button onClick={() => go(i)}>
                <span className="num">{i === 0 ? '◦' : i === total - 1 ? '▶' : i}</span>
                {title}
              </button>
            </li>
          ))}
        </ol>
        <p className="hint">Use ← and → to move between steps.</p>
      </aside>

      <section className="stage">
        {loading ? <div className="loading">Loading the last run from GitHub…</div> : null}
        {error ? <div className="error">Could not load the last run: {error}</div> : null}

        {step === 0 ? (
          <Overview demo={demo} evidence={evidence} />
        ) : step === total - 1 ? (
          <Live demo={demo} />
        ) : (
          <StepView demo={demo} index={step - 1} evidence={evidence} />
        )}

        <div className="pager">
          {step > 0 ? (
            <button onClick={() => go(step - 1)}>← {titles[step - 1]}</button>
          ) : (
            <span />
          )}
          {step < total - 1 ? (
            <button className="primary" onClick={() => go(step + 1)}>
              {titles[step + 1]} →
            </button>
          ) : null}
        </div>
      </section>
    </div>
  );
}

function Overview({ demo, evidence }: { demo: Demo; evidence?: Evidence }) {
  const files = new Map<string, string>();
  for (const s of demo.steps) for (const f of s.files ?? []) if (!files.has(f.path)) files.set(f.path, f.note);
  return (
    <div className="overview">
      <p className="lead">{demo.tagline}</p>
      <div className="facts">
        <div>
          <span className="k">Trigger</span>
          <span>{demo.trigger}</span>
        </div>
        <div>
          <span className="k">Live</span>
          <span>{demo.duration}</span>
        </div>
        <div>
          <span className="k">Services</span>
          <span>{demo.services.join(' · ')}</span>
        </div>
      </div>

      <h2>Last run</h2>
      {evidence && (evidence.issue || evidence.pr) ? (
        <ul className="evidence">
          {evidence.issue ? (
            <li>
              Issue{' '}
              <a href={evidence.issue.html_url} target="_blank" rel="noreferrer">
                #{evidence.issue.number} {evidence.issue.title}
              </a>{' '}
              <span className="muted">· {timeAgo(evidence.issue.created_at)}</span>
            </li>
          ) : null}
          {evidence.pr ? (
            <li>
              Pull request{' '}
              <a href={evidence.pr.html_url} target="_blank" rel="noreferrer">
                #{evidence.pr.number} {evidence.pr.title}
              </a>{' '}
              <span className="muted">· {timeAgo(evidence.pr.created_at)}</span>
            </li>
          ) : null}
          {evidence.runs.map((r) => (
            <li key={r.url}>
              Workflow run{' '}
              <a href={r.url} target="_blank" rel="noreferrer">
                {r.label}
              </a>{' '}
              <span className="muted">· {timeAgo(r.at)}</span>
            </li>
          ))}
          <li>
            All runs on{' '}
            <a href={`${EXPO_PROJECT}/workflows`} target="_blank" rel="noreferrer">
              expo.dev
            </a>
          </li>
        </ul>
      ) : (
        <p className="muted">No demo run found yet. See &quot;Run it live&quot;, or run the weekly refresh by hand.</p>
      )}

      <h2>Files involved</h2>
      <ul className="files">
        {[...files].map(([path, note]) => (
          <li key={path}>
            <a href={fileUrl(path)} target="_blank" rel="noreferrer">
              <code>{path}</code>
            </a>{' '}
            <span className="muted">{note}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

function StepView({ demo, index, evidence }: { demo: Demo; index: number; evidence?: Evidence }) {
  const step = demo.steps[index];
  return (
    <div className="step">
      <div className="step-num">
        Step {index + 1} of {demo.steps.length}
      </div>
      <h2>{step.title}</h2>
      <div className="step-grid">
        <div className="step-text">
          {step.body.map((p, i) => (
            <p key={i}>
              <Inline text={p} />
            </p>
          ))}
          {step.files?.length ? (
            <div className="step-files">
              <div className="k">Files</div>
              {step.files.map((f) => (
                <div key={f.path}>
                  <a href={fileUrl(f.path)} target="_blank" rel="noreferrer">
                    <code>{f.path}</code>
                  </a>
                  <div className="muted">{f.note}</div>
                </div>
              ))}
            </div>
          ) : null}
        </div>
        <StepVisual visual={step.visual} evidence={evidence} />
      </div>
    </div>
  );
}

function Live({ demo }: { demo: Demo }) {
  return (
    <div className="step">
      <div className="step-num">Run it live</div>
      <h2>Start a live run</h2>
      <p className="lead">{demo.live.intro}</p>
      <ol className="live">
        {demo.live.steps.map((s, i) => (
          <li key={i}>
            <Inline text={s} />
          </li>
        ))}
      </ol>
    </div>
  );
}
