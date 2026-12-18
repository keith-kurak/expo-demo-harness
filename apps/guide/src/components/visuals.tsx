// Stylized "screens" for each walkthrough step. When the last demo run left
// real evidence on GitHub, the visual shows it (the real PR, the real comment,
// the agent's real screenshots). Otherwise it shows a labeled mock.
import { Markdown } from '@/components/markdown';
import { fileUrl, REPO, type CommentMock, type PhoneMock, type Visual, type WorkflowJob } from '@/demos';
import { useEffect, useState } from 'react';

import { ObservePanel } from '@/components/observe';
import { findComment, findRun, timeAgo, type Comment, type Evidence } from '@/lib/github';

export function StepVisual({ visual, evidence }: { visual: Visual; evidence?: Evidence }) {
  switch (visual.type) {
    case 'issue':
      return <IssueCard evidence={evidence} />;
    case 'pr':
      return <PrCard evidence={evidence} />;
    case 'comment': {
      const comment = findComment(evidence, visual.on, visual.match);
      return <CommentCard title={visual.title} comment={comment} mock={visual.mock} />;
    }
    case 'workflow':
      return <WorkflowGraph visual={visual} evidence={evidence} />;
    case 'phones':
      return <Phones caption={visual.caption} phones={visual.phones} mock />;
    case 'explore':
      return <ExploreCaptures caption={visual.caption} fallback={visual.fallback} evidence={evidence} />;
    case 'screenshots': {
      const comment = findComment(evidence, visual.on, visual.match);
      const shots = comment ? [...comment.body.matchAll(/<img src="([^"]+)"[^>]*alt="([^"]*)"/g)].map((m) => ({ src: m[1].replace(/&amp;/g, '&'), alt: m[2] })) : [];
      if (shots.length > 0) {
        return (
          <figure className="visual">
            <div className="phones">
              {shots.slice(0, 4).map((shot) => (
                <div key={shot.src} className="phone-wrap">
                  <a className="phone real" href={shot.src} target="_blank" rel="noreferrer">
                    <img src={shot.src} alt={shot.alt} />
                  </a>
                  <div className="phone-label">{shot.alt}</div>
                </div>
              ))}
            </div>
            <figcaption>
              <Badge real /> {visual.caption} · from <a href={comment!.html_url} target="_blank" rel="noreferrer">the PR comment</a>
            </figcaption>
          </figure>
        );
      }
      return <Phones caption={visual.caption} phones={visual.mock} mock />;
    }
    case 'observe':
      return <ObservePanel panel={visual.panel} caption={visual.caption} evidence={evidence} />;
    case 'code':
      return (
        <figure className="visual">
          <div className="code-card">
            <div className="code-head">
              {visual.file.includes('.') ? (
                <a href={fileUrl(visual.file)} target="_blank" rel="noreferrer">
                  {visual.file}
                </a>
              ) : (
                visual.file
              )}
            </div>
            <pre>
              <code>{visual.code}</code>
            </pre>
          </div>
        </figure>
      );
  }
}

function Badge({ real }: { real?: boolean }) {
  return <span className={`badge ${real ? 'badge-real' : 'badge-mock'}`}>{real ? 'Last run' : 'Illustration'}</span>;
}

function Labels({ labels }: { labels: { name: string; color: string }[] }) {
  return (
    <span className="labels">
      {/* The demo-* labels are for the harness, not the audience. */}
      {labels.filter((l) => !l.name.startsWith('demo')).map((l) => (
        <span key={l.name} className="label" style={{ borderColor: `#${l.color}`, color: `#${l.color}` }}>
          {l.name}
        </span>
      ))}
    </span>
  );
}

function Missing({ what }: { what: string }) {
  return (
    <figure className="visual">
      <div className="empty">
        No {what} from the last run yet. See &quot;Run it live&quot;, or &quot;Keep it evergreen&quot; to refresh it.
      </div>
    </figure>
  );
}

function IssueCard({ evidence }: { evidence?: Evidence }) {
  const issue = evidence?.issue;
  if (!issue) return <Missing what="issue" />;
  return (
    <figure className="visual">
      <div className="gh-card">
        <div className="gh-title">
          <a href={issue.html_url} target="_blank" rel="noreferrer">
            {issue.title} <span className="muted">#{issue.number}</span>
          </a>
        </div>
        <div className="gh-meta">
          <span className={`state state-${issue.state}`}>{issue.state === 'open' ? 'Open' : 'Closed'}</span>
          <span>
            <b>{issue.user.login}</b> opened this {timeAgo(issue.created_at)}
          </span>
          <Labels labels={issue.labels} />
        </div>
        <div className="gh-body">
          <Markdown source={issue.body ?? ''} />
        </div>
      </div>
      <figcaption>
        <Badge real /> The issue from the last run · {issue.comments} comments
      </figcaption>
    </figure>
  );
}

function PrCard({ evidence }: { evidence?: Evidence }) {
  const pr = evidence?.pr;
  if (!pr) return <Missing what="pull request" />;
  const state = pr.merged ? 'merged' : pr.state;
  return (
    <figure className="visual">
      <div className="gh-card">
        <div className="gh-title">
          <a href={pr.html_url} target="_blank" rel="noreferrer">
            {pr.title} <span className="muted">#{pr.number}</span>
          </a>
        </div>
        <div className="gh-meta">
          <span className={`state state-${state}`}>{state[0].toUpperCase() + state.slice(1)}</span>
          <span>
            <b>{pr.user.login}</b> wants to merge into <code>{pr.base.ref}</code> from <code>{pr.head.ref}</code>
          </span>
        </div>
        <div className="gh-meta">
          <Labels labels={pr.labels} />
        </div>
        <div className="diffstat">
          <a href={`${pr.html_url}/files`} target="_blank" rel="noreferrer">
            Files changed: {pr.changed_files}
          </a>
          <span className="add">+{pr.additions}</span>
          <span className="del">−{pr.deletions}</span>
          <span className="muted">opened {timeAgo(pr.created_at)}</span>
        </div>
        {pr.body ? (
          <div className="gh-body">
            <Markdown source={pr.body} />
          </div>
        ) : null}
      </div>
      <figcaption>
        <Badge real /> The pull request from the last run · {pr.comments} comments
      </figcaption>
    </figure>
  );
}

function CommentCard({ title, comment, mock }: { title: string; comment?: Comment; mock?: CommentMock }) {
  if (!comment && !mock) return <Missing what="comment" />;
  const author = comment?.user.login ?? mock!.author;
  const bot = comment ? comment.user.type === 'Bot' : mock?.bot;
  return (
    <figure className="visual">
      <div className="gh-card comment">
        <div className="comment-head">
          {comment ? <img className="avatar" src={comment.user.avatar_url} alt="" /> : <span className="avatar" />}
          <b>{author}</b>
          {bot ? <span className="bot">bot</span> : null}
          <span className="muted">{comment ? `commented ${timeAgo(comment.created_at)}` : 'commented'}</span>
          {comment ? (
            <a className="push" href={comment.html_url} target="_blank" rel="noreferrer">
              Open on GitHub ↗
            </a>
          ) : null}
        </div>
        <div className="gh-body">
          <Markdown source={comment?.body ?? mock!.body} />
        </div>
      </div>
      <figcaption>
        <Badge real={Boolean(comment)} /> {title}
        {comment ? '' : ' (no comment from the last run yet)'}
      </figcaption>
    </figure>
  );
}

const KIND_LABEL: Record<WorkflowJob['kind'], string> = {
  github: 'github-comment',
  custom: 'custom job',
  agent: 'type: agent',
  build: 'EAS Build',
  fingerprint: 'fingerprint',
  repack: 'repack',
  simulator: 'Expo Simulator',
};

function WorkflowGraph({ visual, evidence }: { visual: Extract<Visual, { type: 'workflow' }>; evidence?: Evidence }) {
  // Lay the jobs out in columns by dependency depth.
  const depth = new Map<string, number>();
  const level = (job: WorkflowJob): number => {
    if (depth.has(job.id)) return depth.get(job.id)!;
    const d = Math.max(-1, ...(job.needs ?? []).map((id) => level(visual.jobs.find((j) => j.id === id)!))) + 1;
    depth.set(job.id, d);
    return d;
  };
  visual.jobs.forEach(level);
  const columns: WorkflowJob[][] = [];
  for (const job of visual.jobs) (columns[depth.get(job.id)!] ??= []).push(job);
  const file = visual.file.split('/').pop();
  const run = visual.runFrom ? findRun(evidence, visual.runFrom.on, visual.runFrom.match) : undefined;

  return (
    <figure className="visual">
      <div className="wf-card">
        <div className="wf-head">
          <span className="wf-trigger">on: {visual.trigger}</span>
          <a href={fileUrl(visual.file)} target="_blank" rel="noreferrer">
            {file}
          </a>
        </div>
        <div className="wf-graph">
          {columns.map((col, i) => (
            <div key={i} className="wf-col">
              {col.map((job) => (
                <div key={job.id} className={`wf-job wf-${job.kind}`}>
                  <div className="wf-kind">{KIND_LABEL[job.kind]}</div>
                  <div className="wf-name">{job.name}</div>
                  {job.note ? <div className="wf-note">{job.note}</div> : null}
                </div>
              ))}
            </div>
          ))}
        </div>
      </div>
      <figcaption>
        <Badge /> Jobs in {file}
        {run ? (
          <>
            {' · '}
            <a href={run.url} target="_blank" rel="noreferrer">
              Last run on expo.dev ({timeAgo(run.at)})
            </a>
          </>
        ) : null}
      </figcaption>
    </figure>
  );
}

function Phones({ caption, phones, mock }: { caption: string; phones: PhoneMock[]; mock?: boolean }) {
  return (
    <figure className="visual">
      <div className="phones">
        {phones.map((phone) => (
          <div key={phone.label} className="phone-wrap">
            <div className="phone">
              <div className="phone-notch" />
              <div className={`phone-title ${phone.highlight?.includes(-1) ? 'hl' : ''}`}>{phone.title}</div>
              {phone.rows.map((row, i) => (
                <div key={i} className={`phone-row ${row.length > 40 ? 'footer' : ''} ${phone.highlight?.includes(i) ? 'hl' : ''}`}>
                  {row}
                </div>
              ))}
            </div>
            <div className="phone-label">{phone.label}</div>
          </div>
        ))}
      </div>
      <figcaption>
        <Badge real={!mock} /> {caption}
      </figcaption>
    </figure>
  );
}

export const repoUrl = `https://github.com/${REPO}`;

type ExploreScreen = {
  id: string;
  route: string;
  colorScheme: string;
  description: string;
  mismatch?: number;
  headImage?: string;
  baseImage?: string;
  viewerUrl?: string;
};

export const REPORT_PATTERN = /https:\/\/[\w-]+(?:--[\w-]+)?\.expo\.app\/p\/[A-Za-z0-9]+/;

// The real before/after captures of the last Explore run, read through the
// guide's /api/explore route. Falls back to a stylized mock.
function ExploreCaptures({ caption, fallback, evidence }: { caption: string; fallback: PhoneMock[]; evidence?: Evidence }) {
  const report = evidence?.prComments.map((c) => c.body.match(REPORT_PATTERN)?.[0]).filter(Boolean).pop();
  const [screens, setScreens] = useState<ExploreScreen[] | undefined>();
  useEffect(() => {
    if (!report) return;
    let live = true;
    fetch(`/api/explore?report=${encodeURIComponent(report)}`)
      .then((r) => (r.ok ? r.json() : Promise.reject(new Error(String(r.status)))))
      .then((data) => live && setScreens(data.screens ?? []))
      .catch(() => live && setScreens([]));
    return () => {
      live = false;
    };
  }, [report]);

  if (!report || !screens?.length) {
    return <Phones caption={`${caption} (stylized)${report && !screens ? ' · loading the report…' : ''}`} phones={fallback} mock />;
  }
  return (
    <figure className="visual">
      {screens.slice(0, 2).map((s) => (
        <div key={s.id} className="explore-pair">
          <div className="explore-head">
            <code>{s.route}</code> · {s.colorScheme} · {typeof s.mismatch === 'number' ? `${s.mismatch}% of pixels changed` : 'changed'}
            {s.viewerUrl ? (
              <a className="push" href={s.viewerUrl} target="_blank" rel="noreferrer">
                Open in the report ↗
              </a>
            ) : null}
          </div>
          <div className="phones">
            {[
              ['Before', s.baseImage],
              ['After', s.headImage],
            ].map(([label, src]) =>
              src ? (
                <div key={label} className="phone-wrap">
                  <a className="phone real" href={src} target="_blank" rel="noreferrer">
                    <img src={src} alt={`${label}: ${s.route}`} />
                  </a>
                  <div className="phone-label">{label}</div>
                </div>
              ) : null,
            )}
          </div>
          <div className="explore-desc">{s.description}</div>
        </div>
      ))}
      <figcaption>
        <Badge real /> {caption} · from the{' '}
        <a href={report} target="_blank" rel="noreferrer">
          Explore report
        </a>
      </figcaption>
    </figure>
  );
}
