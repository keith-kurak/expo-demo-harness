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
    return JSON.parse(out.slice(out.indexOf('{')));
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
lines.push(`Three Agent Sessions used the app on Expo Simulators${process.env.WORKFLOW_URL ? ` ([workflow run](${process.env.WORKFLOW_URL}))` : ''}:`, '');
for (const [name, status] of lanes) lines.push(`- ${icon(status)} ${name}: ${status}`);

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

lines.push('', '<sub>Open the Observe tab of the project on expo.dev for charts, sessions and stack traces. Posted by `observe-traffic.yml`.</sub>');
const body = lines.join('\n');
console.log(body);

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
