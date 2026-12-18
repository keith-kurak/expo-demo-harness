// Reads the newest demo evidence from the public GitHub API in the browser.
// No token: GitHub allows 60 requests an hour per IP address, so each
// response is cached in sessionStorage for a few minutes.
import { useEffect, useState } from 'react';

import { REPO, type Demo, type Source } from '@/demos';

const CACHE_MINUTES = 5;

export type GitHubUser = { login: string; avatar_url: string; type: string };
export type Label = { name: string; color: string };
export type Item = {
  number: number;
  title: string;
  body: string | null;
  html_url: string;
  state: 'open' | 'closed';
  created_at: string;
  user: GitHubUser;
  labels: Label[];
  comments: number;
  pull_request?: { merged_at: string | null };
};
export type Pull = Item & {
  head: { ref: string };
  base: { ref: string };
  additions: number;
  deletions: number;
  changed_files: number;
  merged: boolean;
};
export type Comment = { id: number; body: string; html_url: string; created_at: string; user: GitHubUser };

export type Evidence = {
  issue?: Item;
  issueComments: Comment[];
  pr?: Pull;
  prComments: Comment[];
  runs: { url: string; label: string; at: string }[];
};

async function get<T>(path: string): Promise<T> {
  const key = `gh:${path}`;
  try {
    const cached = sessionStorage.getItem(key);
    if (cached) {
      const { at, data } = JSON.parse(cached);
      if (Date.now() - at < CACHE_MINUTES * 60_000) return data as T;
    }
  } catch {}
  const response = await fetch(`https://api.github.com${path}`, {
    headers: { accept: 'application/vnd.github+json' },
  });
  if (!response.ok) {
    const limit = response.headers.get('x-ratelimit-remaining') === '0';
    throw new Error(
      limit ? 'GitHub rate limit reached (60 requests an hour without a token). Try again later.' : `GitHub returned ${response.status} for ${path}`,
    );
  }
  const data = (await response.json()) as T;
  try {
    sessionStorage.setItem(key, JSON.stringify({ at: Date.now(), data }));
  } catch {}
  return data;
}

async function newest(source: Source): Promise<Item | undefined> {
  const items = await get<Item[]>(
    `/repos/${REPO}/issues?state=all&labels=${encodeURIComponent(source.label)}&sort=created&direction=desc&per_page=10`,
  );
  return items.find((i) => (source.kind === 'pr' ? i.pull_request : !i.pull_request));
}

const RUN_PATTERN = /https:\/\/expo\.dev\/accounts\/[\w-]+\/projects\/[\w-]+\/workflows\/[0-9a-f-]{36}/g;

function findRuns(comments: Comment[]) {
  const runs: Evidence['runs'] = [];
  for (const c of comments) {
    for (const url of new Set(c.body.match(RUN_PATTERN) ?? [])) {
      if (runs.some((r) => r.url === url)) continue;
      const heading = c.body.match(/^#+\s*(.+)$/m)?.[1] ?? c.body.split('\n')[0];
      runs.push({ url, label: heading.replace(/[*_`[\]]/g, '').slice(0, 80), at: c.created_at });
    }
  }
  return runs;
}

export async function loadEvidence(demo: Demo): Promise<Evidence> {
  const evidence: Evidence = { issueComments: [], prComments: [], runs: [] };
  for (const source of demo.sources) {
    const item = await newest(source);
    if (!item) continue;
    const comments = item.comments ? await get<Comment[]>(`/repos/${REPO}/issues/${item.number}/comments?per_page=100`) : [];
    if (source.kind === 'issue') {
      evidence.issue = item;
      evidence.issueComments = comments;
    } else {
      evidence.pr = { ...(await get<Pull>(`/repos/${REPO}/pulls/${item.number}`)), labels: item.labels };
      evidence.prComments = comments;
    }
  }
  evidence.runs = findRuns([...evidence.issueComments, ...evidence.prComments]);
  return evidence;
}

export function findComment(evidence: Evidence | undefined, on: 'issue' | 'pr', match: string) {
  if (!evidence) return undefined;
  const pattern = new RegExp(match);
  const list = on === 'issue' ? evidence.issueComments : evidence.prComments;
  // The newest matching comment: a later run replaces an earlier one.
  return [...list].reverse().find((c) => pattern.test(c.body));
}

export function useEvidence(demo: Demo | undefined) {
  const [state, setState] = useState<{ evidence?: Evidence; error?: string; loading: boolean }>({ loading: true });
  useEffect(() => {
    if (!demo || demo.status === 'planned') {
      setState({ loading: false });
      return;
    }
    let live = true;
    setState({ loading: true });
    loadEvidence(demo).then(
      (evidence) => live && setState({ evidence, loading: false }),
      (error) => live && setState({ error: String(error.message ?? error), loading: false }),
    );
    return () => {
      live = false;
    };
  }, [demo]);
  return state;
}

export type Health = { status: 'ok' | 'warn' | 'fail' | 'unknown'; url?: string; body?: string; updated?: string };

export function useHealth() {
  const [health, setHealth] = useState<Health>({ status: 'unknown' });
  useEffect(() => {
    get<Item[]>(`/repos/${REPO}/issues?state=all&labels=demo-health&per_page=5`).then(
      (items) => {
        const issue = items.find((i) => !i.pull_request);
        if (!issue) return;
        const status = (issue.body?.match(/<!-- demo-health:(\w+) -->/)?.[1] ?? 'unknown') as Health['status'];
        const updated = issue.body?.match(/Last check: ([^·\n]+)/)?.[1]?.trim();
        setHealth({ status, url: issue.html_url, body: issue.body ?? '', updated });
      },
      () => {},
    );
  }, []);
  return health;
}

export const timeAgo = (iso: string) => {
  const minutes = (Date.now() - new Date(iso).getTime()) / 60_000;
  if (minutes < 60) return `${Math.max(1, Math.round(minutes))} min ago`;
  const hours = minutes / 60;
  if (hours < 48) return `${Math.round(hours)} h ago`;
  return `${Math.round(hours / 24)} days ago`;
};
