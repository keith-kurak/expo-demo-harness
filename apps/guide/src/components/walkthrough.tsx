import { Link, useRouter } from 'expo-router';
import Head from 'expo-router/head';
import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from 'react';

import { DemoCard } from '@/components/demo-card';
import { Inline } from '@/components/markdown';
import { ScreenShare } from '@/components/screen-share';
import { REPORT_PATTERN, StepVisual } from '@/components/visuals';
import { EXPO_PROJECT, fileUrl, getApp, type Compare, type Demo, type Step, type Upkeep } from '@/demos';
import { findComment, findRun, timeAgo, type Evidence } from '@/lib/github';

// One walkthrough page: an overview, the steps of one or more flows, and
// "Run it live". A single demo has one flow; a demo group has several.
export type Flow = { demo: Demo; evidence?: Evidence };

type Entry =
  | { kind: 'overview'; title: string }
  | { kind: 'step'; title: string; flow: number; index: number }
  | { kind: 'live'; title: string }
  | { kind: 'upkeep'; title: string };

export type WalkthroughProps = {
  title: string;
  tagline: string;
  trigger: string;
  duration: string;
  services: string[];
  flows: Flow[];
  live: { intro: string; steps: string[] };
  upkeep: Upkeep;
  why: string[];
  compare?: Compare;
  app: string;
  step: number;
  loading: boolean;
  error?: string;
  // Shown above the title in the sidebar, for example "Part of …".
  context?: React.ReactNode;
};

export function Walkthrough(props: WalkthroughProps) {
  const router = useRouter();
  const grouped = props.flows.length > 1;

  const entries: Entry[] = [{ kind: 'overview', title: 'Overview' }];
  props.flows.forEach((f, flow) =>
    f.demo.steps.forEach((s, index) => entries.push({ kind: 'step', title: s.title, flow, index })),
  );
  entries.push({ kind: 'live', title: 'Run it live' });
  entries.push({ kind: 'upkeep', title: 'Keep it evergreen' });

  const total = entries.length;
  const step = Math.min(Math.max(props.step, 0), total - 1);
  const go = (n: number) => router.setParams({ step: String(n) });
  const [share, setShare] = useFlag('guide:screen-share');
  const [autoplay, setAutoplay] = useFlag('guide:auto-play');

  // Arrow keys move through the steps while presenting.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
      if (e.key === 'ArrowRight' && step < total - 1) router.setParams({ step: String(step + 1) });
      if (e.key === 'ArrowLeft' && step > 0) router.setParams({ step: String(step - 1) });
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      if (e.key === 's') setShare(!share);
      if (e.key === 'a') setAutoplay(!autoplay);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [step, total, router, share, setShare, autoplay, setAutoplay]);

  const current = entries[step];
  let counter = 0;

  return (
    <div className="demo">
      <Head>
        <title>{`${props.title} · Expo demo harness`}</title>
      </Head>
      <aside className="steps">
        <Link href="/" className="back">
          ← All demos
        </Link>
        {props.context}
        <h1>{props.title}</h1>
        <ol>
          {entries.map((e, i) => {
            const heading =
              grouped && e.kind === 'step' && e.index === 0 ? (
                <li key={`h${e.flow}`} className="flow-heading">
                  <span>{e.flow + 1}.</span> {props.flows[e.flow].demo.title}
                </li>
              ) : null;
            if (e.kind === 'step') counter += 1;
            return [
              heading,
              <li key={i} className={`${i === step ? 'active' : ''} ${e.kind === 'upkeep' ? 'upkeep' : ''} ${e.kind === 'live' ? 'live' : ''}`}>
                <button onClick={() => go(i)}>
                  <span className="num">
                    {e.kind === 'overview' ? '◦' : e.kind === 'live' ? '▶' : e.kind === 'upkeep' ? '↻' : counter}
                  </span>
                  {e.title}
                </button>
              </li>,
            ];
          })}
        </ol>
        <Settings share={share} setShare={setShare} autoplay={autoplay} setAutoplay={setAutoplay} />
      </aside>

      <section className="stage">
        {props.loading ? <div className="loading">Loading the last run from GitHub…</div> : null}
        {props.error ? <div className="error">Could not load the last run: {props.error}</div> : null}

        {current.kind === 'overview' ? (
          <Overview {...props} />
        ) : current.kind === 'live' ? (
          <Live live={props.live} />
        ) : current.kind === 'upkeep' ? (
          <UpkeepView upkeep={props.upkeep} />
        ) : (
          <StepView
            key={step}
            share={share}
            autoAdvance={autoplay && entries[step + 1]?.kind === 'step'}
            onNext={step < total - 1 ? () => go(step + 1) : undefined}
            nextTitle={step < total - 1 ? entries[step + 1].title : undefined}
            step={props.flows[current.flow].demo.steps[current.index]}
            label={
              grouped
                ? `${props.flows[current.flow].demo.title} · step ${current.index + 1} of ${props.flows[current.flow].demo.steps.length}`
                : `Step ${current.index + 1} of ${props.flows[current.flow].demo.steps.length}`
            }
            evidence={props.flows[current.flow].evidence}
          />
        )}

        <div className="pager">
          {step > 0 ? <button onClick={() => go(step - 1)}>← {entries[step - 1].title}</button> : <span />}
          {step < total - 1 ? (
            <button className="primary" onClick={() => go(step + 1)}>
              {entries[step + 1].title} →
            </button>
          ) : null}
        </div>
      </section>
    </div>
  );
}

function Overview({ tagline, trigger, duration, services, flows, why, compare, app: appId }: WalkthroughProps) {
  const app = getApp(appId);
  const files = new Map<string, string>();
  for (const f of flows)
    for (const s of f.demo.steps) for (const file of s.files ?? []) if (!files.has(file.path)) files.set(file.path, file.note);
  const grouped = flows.length > 1;
  return (
    <div className="overview">
      <p className="lead">{tagline}</p>
      <div className="why">
        <h2>Why it matters</h2>
        <ul>
          {why.map((w) => (
            <li key={w}>
              <Inline text={w} />
            </li>
          ))}
        </ul>
      </div>
      {compare ? <CompareTable compare={compare} /> : null}
      <div className="facts">
        <div>
          <span className="k">App</span>
          <span>
            {app.name} ·{' '}
            <a href={fileUrl(`/${app.dir}`).replace('/blob/', '/tree/')} target="_blank" rel="noreferrer">
              <code>{app.dir}</code>
            </a>{' '}
            ·{' '}
            <a href={app.expoProject} target="_blank" rel="noreferrer">
              Expo project
            </a>
          </span>
        </div>
        <div>
          <span className="k">Trigger</span>
          <span>{trigger}</span>
        </div>
        <div>
          <span className="k">Live</span>
          <span>{duration}</span>
        </div>
        <div>
          <span className="k">Services</span>
          <span>{services.join(' · ')}</span>
        </div>
      </div>

      {grouped ? (
        <>
          <h2>Flows</h2>
          <div className="group-box">
            <div className="group-grid">
              {flows.map(({ demo }, i) => (
                <DemoCard key={demo.id} demo={demo} step={i + 1} />
              ))}
            </div>
          </div>
        </>
      ) : null}

      <h2>Last run</h2>
      <LastRun evidence={mergeEvidence(flows.filter((f) => !f.demo.hideSources))} />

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

// Flows in a group often share the same issue or PR. List each item once.
function mergeEvidence(flows: Flow[]) {
  const items = new Map<string, { label: string; url: string; title: string; at: string }>();
  const runs = new Map<string, { label: string; url: string; at: string }>();
  for (const { evidence } of flows) {
    if (!evidence) continue;
    if (evidence.issue)
      items.set(evidence.issue.html_url, {
        label: 'Issue',
        url: evidence.issue.html_url,
        title: `#${evidence.issue.number} ${evidence.issue.title}`,
        at: evidence.issue.created_at,
      });
    if (evidence.pr)
      items.set(evidence.pr.html_url, {
        label: 'Pull request',
        url: evidence.pr.html_url,
        title: `#${evidence.pr.number} ${evidence.pr.title}`,
        at: evidence.pr.created_at,
      });
    for (const r of evidence.runs) runs.set(r.url, r);
  }
  return { items: [...items.values()], runs: [...runs.values()] };
}

function LastRun({ evidence }: { evidence: ReturnType<typeof mergeEvidence> }) {
  if (!evidence.items.length)
    return (
      <ul className="evidence">
        <li>
          All runs on{' '}
          <a href={`${EXPO_PROJECT}/workflows`} target="_blank" rel="noreferrer">
            expo.dev
          </a>
        </li>
      </ul>
    );
  return (
    <ul className="evidence">
      {evidence.items.map((i) => (
        <li key={i.url}>
          {i.label}{' '}
          <a href={i.url} target="_blank" rel="noreferrer">
            {i.title}
          </a>{' '}
          <span className="muted">· {timeAgo(i.at)}</span>
        </li>
      ))}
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
  );
}

// Presenter settings: screen share and auto-play. Both are off until the
// presenter turns them on, and the choice is kept for the next visit.
const flagListeners = new Set<() => void>();
const flagFallback = new Map<string, boolean>();
function readFlag(key: string) {
  try {
    return localStorage.getItem(key) === '1';
  } catch {
    return flagFallback.get(key) ?? false;
  }
}
function useFlag(key: string) {
  const value = useSyncExternalStore(
    (on) => {
      flagListeners.add(on);
      return () => flagListeners.delete(on);
    },
    () => readFlag(key),
    () => false,
  );
  const set = useCallback(
    (on: boolean) => {
      flagFallback.set(key, on);
      try {
        localStorage.setItem(key, on ? '1' : '0');
      } catch {}
      flagListeners.forEach((l) => l());
    },
    [key],
  );
  return [value, set] as const;
}

function Switch({ checked, onChange, title, note, disabled }: { checked: boolean; onChange: (on: boolean) => void; title: string; note: string; disabled?: boolean }) {
  return (
    <label className={`share-toggle ${disabled ? 'disabled' : ''}`}>
      <input type="checkbox" checked={checked} disabled={disabled} onChange={(e) => onChange(e.target.checked)} />
      <span className="switch" aria-hidden />
      <span>
        {title}
        <span className="muted">{note}</span>
      </span>
    </label>
  );
}

// A small gear in the lower right of the side pane. The switches stay out of
// sight, so the page looks clean when it is shown on a call.
function Settings({ share, setShare, autoplay, setAutoplay }: { share: boolean; setShare: (on: boolean) => void; autoplay: boolean; setAutoplay: (on: boolean) => void }) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const close = (e: Event) => {
      if (e instanceof KeyboardEvent ? e.key === 'Escape' : !ref.current?.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener('mousedown', close);
    document.addEventListener('keydown', close);
    return () => {
      document.removeEventListener('mousedown', close);
      document.removeEventListener('keydown', close);
    };
  }, [open]);
  return (
    <div className="settings" ref={ref}>
      {open ? (
        <div className="settings-panel" role="dialog" aria-label="Presenter settings">
          <Switch checked={share} onChange={setShare} title="Screen share" note="Caret presents each step on a call" />
          <Switch
            checked={autoplay}
            onChange={setAutoplay}
            disabled={!share}
            title="Auto-play"
            note="Go to the next step when Caret finishes"
          />
          <p className="hint">← and → move between steps. S: screen share. A: auto-play. Space: pause.</p>
        </div>
      ) : null}
      <button className="settings-button" onClick={() => setOpen(!open)} aria-expanded={open} aria-label="Presenter settings" title="Presenter settings">
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
          <circle cx="12" cy="12" r="3" />
          <path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z" />
        </svg>
      </button>
    </div>
  );
}

function StepView({
  step,
  label,
  evidence,
  share,
  autoAdvance,
  onNext,
  nextTitle,
}: {
  step: Step;
  label: string;
  evidence?: Evidence;
  share?: boolean;
  autoAdvance?: boolean;
  onNext?: () => void;
  nextTitle?: string;
}) {
  const [speaking, setSpeaking] = useState<number | null>(null);
  return (
    <div className="step">
      <div className="step-num">{label}</div>
      <h2>{step.title}</h2>
      <div className={`step-grid ${share ? 'sharing' : ''}`}>
        <div className="step-text">
          {step.body.map((p, i) => (
            <p key={i} className={share && speaking === i ? 'speaking' : ''}>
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
          <StepLinks step={step} evidence={evidence} />
        </div>
        {share ? (
          <ScreenShare step={step} evidence={evidence} onBeat={setSpeaking} onNext={onNext} nextTitle={nextTitle} autoAdvance={autoAdvance} />
        ) : (
          <StepVisual visual={step.visual} evidence={evidence} />
        )}
      </div>
    </div>
  );
}

function Live({ live }: { live: { intro: string; steps: string[] } }) {
  return (
    <div className="step">
      <div className="step-num">Run it live</div>
      <h2>Start a live run</h2>
      <p className="lead">{live.intro}</p>
      <ol className="live">
        {live.steps.map((s, i) => (
          <li key={i}>
            <Inline text={s} />
          </li>
        ))}
      </ol>
    </div>
  );
}

// Links for one step: the issue, PR, comment and workflow run that the
// step's visual shows, plus the step's own links.
function stepLinks(step: Step, evidence?: Evidence) {
  const links: { label: string; url: string; note?: string }[] = [];
  const v = step.visual;
  if (v.type === 'issue' && evidence?.issue)
    links.push({ label: `Issue #${evidence.issue.number}`, url: evidence.issue.html_url, note: evidence.issue.title });
  if (v.type === 'pr' && evidence?.pr) {
    links.push({ label: `Pull request #${evidence.pr.number}`, url: evidence.pr.html_url, note: evidence.pr.title });
    links.push({ label: 'Files changed', url: `${evidence.pr.html_url}/files` });
  }
  if (v.type === 'comment' || v.type === 'screenshots') {
    const comment = findComment(evidence, v.on, v.match);
    if (comment) {
      const where = v.on === 'pr' ? `PR #${evidence?.pr?.number}` : `issue #${evidence?.issue?.number}`;
      links.push({ label: `The comment on ${where}`, url: comment.html_url, note: timeAgo(comment.created_at) });
      const run = findRun(evidence, v.on, v.match);
      if (run) links.push({ label: 'The workflow run on expo.dev', url: run.url });
    }
  }
  if (v.type === 'workflow' && v.runFrom) {
    const run = findRun(evidence, v.runFrom.on, v.runFrom.match);
    if (run) links.push({ label: `Last run of ${v.file.split('/').pop()}`, url: run.url, note: timeAgo(run.at) });
  }
  if (v.type === 'explore') {
    const report = evidence?.prComments.map((c) => c.body.match(REPORT_PATTERN)?.[0]).filter(Boolean).pop();
    if (report) links.push({ label: 'The before/after report', url: report });
  }
  for (const l of step.links ?? []) links.push(l);
  return links;
}

function StepLinks({ step, evidence }: { step: Step; evidence?: Evidence }) {
  const links = stepLinks(step, evidence);
  if (!links.length) return null;
  return (
    <div className="step-files">
      <div className="k">Links</div>
      {links.map((l) => (
        <div key={l.url}>
          <a href={l.url} target="_blank" rel="noreferrer">
            {l.label} ↗
          </a>
          {l.note ? <div className="muted">{l.note}</div> : null}
        </div>
      ))}
    </div>
  );
}

function UpkeepView({ upkeep }: { upkeep: Upkeep }) {
  return (
    <div className="step">
      <div className="step-num">Keep it evergreen · for the presenter</div>
      <h2>How the last run stays fresh</h2>
      <p className="lead">
        <Inline text={upkeep.intro} />
      </p>
      <ol className="live">
        {upkeep.steps.map((s, i) => (
          <li key={i}>
            <Inline text={s} />
          </li>
        ))}
      </ol>
      {upkeep.files?.length ? (
        <>
          <h3>Files</h3>
          <ul className="files">
            {upkeep.files.map((f) => (
              <li key={f.path}>
                <a href={fileUrl(f.path)} target="_blank" rel="noreferrer">
                  <code>{f.path}</code>
                </a>{' '}
                <span className="muted">{f.note}</span>
              </li>
            ))}
          </ul>
        </>
      ) : null}
      <p>
        <Link href="/evergreen" className="link">All demos: the weekly refresh and the daily health check →</Link>
      </p>
    </div>
  );
}

function CompareTable({ compare }: { compare: Compare }) {
  return (
    <div className="compare">
      <h3>{compare.title}</h3>
      <table>
        <thead>
          <tr>
            <th />
            <th>{compare.columns[0]}</th>
            <th>{compare.columns[1]}</th>
          </tr>
        </thead>
        <tbody>
          {compare.rows.map((r) => (
            <tr key={r.label}>
              <th scope="row">{r.label}</th>
              <td>{r.values[0]}</td>
              <td>{r.values[1]}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
