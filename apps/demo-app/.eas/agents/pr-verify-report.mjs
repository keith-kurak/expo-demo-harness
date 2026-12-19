// The `report` job of .eas/workflows/pr-verify.yml. Reads the verdict and the
// simulator session of each agent job, and sets the job output `payload`: the
// PR comment that the github-comment job posts.
//
// Usage: node pr-verify-report.mjs "<device>=<verdict file>=<session file>=<screenshots|link>" ...
//
// The agents wrote the verdict and session files: treat them as untrusted
// data. The comment escapes HTML in them and checks each URL.
import { execFileSync, spawnSync } from 'node:child_process';
import { readFileSync } from 'node:fs';

const MAX_SCREENSHOTS = 6;
const { PR_NUMBER = '', BUILD_ID = '', WORKFLOW_URL = '' } = process.env;

const escapeHtml = (text) =>
  String(text).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const cell = (text) => escapeHtml(text).replace(/\|/g, '\\|').replace(/\s+/g, ' ').trim();
const isHttps = (url) => {
  try {
    return new URL(url).protocol === 'https:';
  } catch {
    return false;
  }
};

function readText(path) {
  try {
    return readFileSync(path, 'utf8');
  } catch {
    return '';
  }
}

// eas-cli can print lines before its JSON. Take the JSON object.
function getSession(id) {
  if (!id) return null;
  try {
    const out = execFileSync(
      'npx',
      ['--yes', 'eas-cli@latest', 'simulator:get', '--id', id, '--json', '--non-interactive'],
      { encoding: 'utf8', stdio: ['ignore', 'pipe', 'inherit'], maxBuffer: 32 * 1024 * 1024 }
    );
    return JSON.parse(out.slice(out.indexOf('{')));
  } catch (error) {
    console.error(`Could not read simulator session ${id}: ${error.message}`);
    return null;
  }
}

// The session lists its files newest first. Sort by capture time. Skip the
// preview frames of the dashboard.
function screenshots(session) {
  return (session?.artifacts ?? [])
    .filter((a) => /\.(png|jpe?g)$/i.test(a.filename ?? '') && a.metadata?.source !== 'preview')
    .filter((a) => isHttps(a.downloadUrl))
    .sort((a, b) => String(a.createdAt).localeCompare(String(b.createdAt)));
}

const lanes = process.argv.slice(2).map((arg) => {
  const [device, verdictPath, sessionPath, mode] = arg.split('=');
  const verdict = readText(verdictPath).trim();
  const sessionId = readText(sessionPath).replace(/[^a-zA-Z0-9-]/g, '');
  const session = getSession(sessionId);
  const [firstLine = '', ...rest] = verdict.split('\n');
  const match = firstLine.match(/^\s*\**\s*(PASS|FAIL|INCONCLUSIVE)\b\**\s*:?\s*(.*)$/i);
  return {
    device,
    mode,
    status: match ? match[1].toUpperCase() : 'INCONCLUSIVE',
    summary: match ? match[2] : firstLine || 'The agent wrote no verdict.',
    report: (match ? rest.join('\n') : verdict).trim(),
    sessionUrl: isHttps(session?.deviceRunSessionUrl) ? session.deviceRunSessionUrl : '',
    shots: screenshots(session),
  };
});

const icon = { PASS: '✅', FAIL: '❌', INCONCLUSIVE: '⚠️' };
const overall = lanes.some((l) => l.status === 'FAIL')
  ? 'FAIL'
  : lanes.every((l) => l.status === 'PASS')
    ? 'PASS'
    : 'INCONCLUSIVE';

const lines = [
  process.env.REPORT_TITLE ? `## ${process.env.REPORT_TITLE}` : `## ${icon[overall]} Agent verification: ${overall}`,
  ...(process.env.REPORT_INTRO ? ['', process.env.REPORT_INTRO] : []),
  '',
  '| Device | Verdict | Session |',
  '| --- | --- | --- |',
  ...lanes.map(
    (l) =>
      `| ${cell(l.device)} | ${icon[l.status]} **${l.status}**: ${cell(l.summary)} | ${
        l.sessionUrl ? `[Recording, taps, logs](${l.sessionUrl})` : '—'
      } |`
  ),
  ...(process.env.REPORT_TITLE ? [] : ['| Android | Not set up yet (placeholder job) | — |']),
];

for (const lane of lanes.filter((l) => l.mode === 'screenshots' && l.shots.length > 0)) {
  const shown = lane.shots.slice(0, MAX_SCREENSHOTS);
  lines.push(
    '',
    `### ${escapeHtml(lane.device)} screenshots`,
    '',
    `<table><tr>${shown
      .map(
        (shot, i) =>
          `<td valign="top"><a href="${escapeHtml(shot.downloadUrl)}"><img src="${escapeHtml(
            shot.downloadUrl
          )}" width="160" alt="Screenshot ${i + 1}" /></a><br /><sub>Screenshot ${i + 1}</sub></td>`
      )
      .join('')}</tr></table>`
  );
  if (lane.shots.length > shown.length) {
    lines.push('', `<sub>${lane.shots.length - shown.length} more on the session page.</sub>`);
  }
}

for (const lane of lanes.filter((l) => l.report)) {
  lines.push(
    '',
    `<details><summary>${escapeHtml(lane.device)} report</summary>`,
    '',
    escapeHtml(lane.report),
    '',
    '</details>'
  );
}

lines.push(
  '',
  `<sub>Build <code>${escapeHtml(BUILD_ID)}</code> · <a href="${escapeHtml(
    WORKFLOW_URL
  )}">workflow run</a> · Agent Sessions (Claude Code). ${process.env.REPORT_TITLE ? 'A user session on the released app.' : 'An on-demand review. Comment <code>/verify</code> to run it again.'}</sub>`
);

const payload = lines.join('\n');
console.log(payload);
spawnSync('set-output', ['verdict', overall], { stdio: 'inherit' });
if (process.env.PAYLOAD_FILE) (await import('node:fs')).writeFileSync(process.env.PAYLOAD_FILE, payload);
const result = spawnSync('set-output', ['payload', payload], { stdio: 'inherit' });
if (result.status !== 0) {
  console.error('Could not set the payload output.');
  process.exit(1);
}
if (!PR_NUMBER) console.error('No PR number: the github-comment job has no PR to comment on.');
