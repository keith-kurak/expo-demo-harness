// The `report` job of .eas/workflows/observe-traffic.yml. Reads the last 24
// hours of Expo Observe data with eas-cli and comments a summary on the open
// GitHub issue labeled demo:observe (it opens one when there is none).
import { execFileSync } from 'node:child_process';

import { assertConfig, ensureLabels, gh } from './gh.mjs';
import { LABELS, RUN_LABEL } from './scenarios.mjs';

function eas(args) {
  try {
    const out = execFileSync('npx', ['--yes', 'eas-cli@latest', ...args, '--json', '--non-interactive'], {
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'pipe'],
      maxBuffer: 32 * 1024 * 1024,
    });
    const start = out.search(/^[[{]/m);
    return JSON.parse(out.slice(start < 0 ? 0 : start));
  } catch (error) {
    console.error(`eas ${args.join(' ')} failed: ${String(error.stderr || error.message).slice(0, 400)}`);
    return null;
  }
}

const seconds = (v) => (typeof v === 'number' ? `${v < 1 ? `${Math.round(v * 1000)} ms` : `${v.toFixed(2)} s`}` : '—');
const median = (values) => {
  if (!values.length) return undefined;
  const sorted = [...values].sort((a, b) => a - b);
  return sorted[Math.floor(sorted.length / 2)];
};

const lanes = (process.env.LANES ?? '').split(';').filter(Boolean).map((l) => l.split('='));
const icon = (status) => (status === 'success' ? '✅' : status === 'skipped' ? '⏭️' : '❌');

const lines = ['## 📈 Expo Observe: synthetic traffic', ''];
if (lanes.length) {
  lines.push(`Three Agent Sessions used the app on Expo Simulators${process.env.WORKFLOW_URL ? ` ([workflow run](${process.env.WORKFLOW_URL}))` : ''}:`, '');
  for (const [name, status] of lanes) lines.push(`- ${icon(status)} ${name}: ${status}`);
} else {
  lines.push('A snapshot taken by hand, with no new traffic.');
}

// Startup metrics: the median of the last 24 hours, from individual events.
lines.push('', '### Startup, last 24 hours', '', '| Metric | Events | Median | Sessions |', '| --- | --- | --- | --- |');
for (const metric of ['cold_launch', 'tti', 'ttr', 'bundle_load']) {
  const data = eas(['observe:metrics', metric, '--days', '1', '--limit', '100']);
  const events = data?.events ?? [];
  const sessions = new Set(events.map((e) => e.sessionId)).size;
  lines.push(`| ${metric} | ${events.length}${data?.pageInfo?.hasNextPage ? '+' : ''} | ${seconds(median(events.map((e) => e.value)))} | ${sessions} |`);
}

// Route timings
const routes = eas(['observe:routes', '--days', '1'])?.routes ?? [];
if (routes.length) {
  lines.push('', '### Routes, last 24 hours', '', '| Route | Navigations | Median TTI | p90 TTI |', '| --- | --- | --- | --- |');
  for (const r of routes) {
    const tti = r.metrics?.['expo.navigation.tti'] ?? {};
    lines.push(`| \`${r.routeName}\` (${r.platform}) | ${tti.count ?? 0} | ${seconds(tti.median)} | ${seconds(tti.p90)} |`);
  }
}

// Error groups
const errors = eas(['observe:errors', '--days', '7'])?.errors ?? [];
lines.push('', '### Error groups, last 7 days', '');
if (!errors.length) lines.push('No errors.');
for (const e of errors.slice(0, 5)) {
  lines.push(`- **${e.type}: ${String(e.message).slice(0, 120)}** · ${e.eventCount} events in ${e.affectedSessionCount} sessions · last ${e.lastSeenAt}`);
}

// A snapshot of the dashboard for the guide app (apps/guide), which cannot
// read Observe itself. It goes in an HTML comment, so GitHub does not show it.
const snapshot = buildSnapshot();
if (snapshot) lines.push('', `<!-- observe-snapshot:${Buffer.from(JSON.stringify(snapshot)).toString('base64')} -->`);

lines.push('', '<sub>Open the Observe tab of the project on expo.dev for charts, sessions and stack traces. Posted by `observe-report.mjs`.</sub>');
const body = lines.join('\n');
console.log(body.replace(/<!-- observe-snapshot:.*? -->/, '<!-- observe-snapshot -->'));

// OBSERVE_REPORT_DRY_RUN=1 prints the snapshot and posts nothing.
if (process.env.OBSERVE_REPORT_DRY_RUN) {
  console.log(JSON.stringify(snapshot, null, 2));
  process.exit(0);
}

assertConfig();
await ensureLabels(LABELS);
const open = await gh('GET', '{repo}/issues?state=open&labels=demo:observe&per_page=10');
let issue = open.find((i) => !i.pull_request);
if (!issue) {
  issue = await gh('POST', '{repo}/issues', {
    title: 'Expo Observe: synthetic traffic',
    body: [
      'The Expo Observe demo. `observe-traffic.yml` runs three times a day: three Agent Sessions use the app on Expo Simulators, and Expo Observe records the launches, route timings, custom events and errors.',
      '',
      'Each run comments a summary below. The weekly demo refresh closes this issue, and the next traffic run opens a new one.',
    ].join('\n'),
    labels: [RUN_LABEL, 'demo:observe'],
  });
}
await gh('POST', `{repo}/issues/${issue.number}/comments`, { body });
console.log(`Commented on ${issue.html_url}`);

function buildSnapshot() {
  const days = 7;
  const stat = (m) => (m && typeof m.median === 'number' ? { count: m.eventCount ?? m.count ?? 0, median: m.median, p90: m.p90 } : null);
  const summary = eas(['observe:metrics-summary', '--days', String(days)]);
  const startup = (summary?.versions ?? []).map((v) => ({
    platform: v.platform,
    appVersion: v.appVersion,
    builds: v.buildNumbers ?? [],
    metrics: Object.fromEntries(
      ['cold_launch_time', 'warm_launch_time', 'tti', 'ttr', 'bundle_load_time'].map((k) => [k, stat(v.metrics?.[`expo.app_startup.${k}`])]),
    ),
  }));
  const routes = (eas(['observe:routes', '--days', String(days)])?.routes ?? []).map((r) => ({
    route: r.routeName,
    platform: r.platform,
    coldTtr: stat(r.metrics?.['expo.navigation.cold_ttr']),
    warmTtr: stat(r.metrics?.['expo.navigation.warm_ttr']),
    tti: stat(r.metrics?.['expo.navigation.tti']),
  }));
  const versions = eas(['observe:versions', '--days', String(days)]);
  const events = (eas(['observe:events', '--days', String(days)])?.names ?? []).map((n) => ({ name: n.name, count: n.count }));
  const errors = (eas(['observe:errors', '--days', String(days)])?.errors ?? []).slice(0, 5).map((e) => ({
    type: e.type,
    message: String(e.message).slice(0, 200),
    source: e.source,
    fatal: e.isFatal,
    count: e.eventCount,
    users: e.uniqueUserCount,
    sessions: e.affectedSessionCount,
    firstSeen: e.firstSeenAt,
    lastSeen: e.lastSeenAt,
  }));

  // One session for the timeline: among the newest sessions, prefer one with
  // an error, then the one with the most entries.
  const launches = eas(['observe:metrics', 'cold_launch', '--days', '1', '--sort', 'newest', '--limit', '10'])?.events ?? [];
  const ids = [...new Set(launches.map((e) => e.sessionId).filter(Boolean))].slice(0, 6);
  let session = null;
  let best = -1;
  for (const id of ids) {
    const s = eas(['observe:session', id]);
    if (!s?.entries) continue;
    const score = s.entries.length + (s.entries.some((e) => e.severityText === 'ERROR') ? 1000 : 0);
    if (score > best) {
      best = score;
      session = s;
    }
  }

  return {
    at: new Date().toISOString(),
    days,
    users: (Array.isArray(versions) ? versions : []).reduce((n, v) => n + (v.uniqueUserCount ?? 0), 0),
    eventCount: (Array.isArray(versions) ? versions : []).reduce((n, v) => n + (v.eventCount ?? 0), 0),
    versions: (Array.isArray(versions) ? versions : []).map((v) => ({
      platform: v.platform,
      appVersion: v.appVersion,
      users: v.uniqueUserCount,
      events: v.eventCount,
      firstSeen: v.firstSeenAt,
      builds: (v.buildNumbers ?? []).map((b) => ({ number: b.appBuildNumber, easBuilds: (b.easBuilds ?? []).map((e) => e.easBuildId) })),
      updates: (v.updates ?? []).length,
    })),
    startup,
    routes,
    events,
    errors,
    session: session && {
      id: session.sessionId,
      device: session.metadata?.deviceModel,
      os: `${session.metadata?.deviceOs ?? ''} ${session.metadata?.deviceOsVersion ?? ''}`.trim(),
      appVersion: session.metadata?.appVersion,
      entries: session.entries.slice(0, 40).map((e) => ({
        t: e.timestamp,
        source: e.source,
        name: e.name,
        value: typeof e.value === 'number' ? e.value : undefined,
        url: e.customParams?.url,
        severity: e.severityText,
        props: (e.properties ?? []).slice(0, 3).map((p) => `${p.key}=${String(p.value).slice(0, 80)}`),
      })),
    },
  };
}
