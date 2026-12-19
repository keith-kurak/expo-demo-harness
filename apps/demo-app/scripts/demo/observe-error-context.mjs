// A step of .eas/workflows/observe-error.yml. The new_error event has no stack
// trace, so this reads one occurrence of the error group with eas-cli, the
// session it came from, and recent user feedback, and writes them as Markdown
// for the GitHub issue. The agent that fixes the issue reads the same text.
//
// Usage: OBSERVE_FINGERPRINT=<fingerprint> OBSERVE_ENVIRONMENT=<env> \
//   node scripts/demo/observe-error-context.mjs <output.md>
import { execFileSync } from 'node:child_process';
import { writeFileSync } from 'node:fs';

const [output = '/tmp/observe-context.md'] = process.argv.slice(2);
const fingerprint = process.env.OBSERVE_FINGERPRINT;
const environment = process.env.OBSERVE_ENVIRONMENT;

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

const env = environment ? ['--environment', environment] : [];
const sections = [];
let errorSession = null;

// The error can take a minute to be readable after the trigger.
let occurrence;
for (let attempt = 0; attempt < 6 && !occurrence; attempt++) {
  if (attempt) await new Promise((r) => setTimeout(r, 20_000));
  occurrence = eas(['observe:errors', '--fingerprint', fingerprint, '--days', '7', '--limit', '1', ...env])?.occurrences?.[0];
}

if (occurrence) {
  const frames = String(occurrence.stacktrace ?? '')
    .split('\n')
    .filter((line) => !line.includes('/node_modules/') && !line.includes('InternalBytecode'))
    .slice(0, 12)
    // Paths inside a simulator or a bundle are long: keep the file name.
    .map((line) => line.replace(/\(address at [^)]*\/([^/)]+)\)/, '($1)'));
  sections.push(
    '### Stack trace (first occurrence)',
    '',
    '```',
    ...frames,
    '```',
    '',
    `App ${occurrence.appVersion} (build ${occurrence.appBuildNumber}) · ${occurrence.deviceModel} · ${occurrence.deviceOs} ${occurrence.deviceOsVersion}`,
    ''
  );

  const session = occurrence.sessionId && eas(['observe:session', occurrence.sessionId]);
  errorSession = session?.entries?.length ? session : null;
  if (session?.entries?.length) {
    const errorAt = Date.parse(occurrence.timestamp);
    const sorted = [...session.entries].sort((a, b) => Date.parse(a.timestamp) - Date.parse(b.timestamp));
    const before = sorted.filter((e) => Date.parse(e.timestamp) <= errorAt + 1000).slice(-15);
    const start = Date.parse(before[0]?.timestamp ?? occurrence.timestamp);
    const time = (t) => {
      const s = Math.max(0, Math.round((Date.parse(t) - start) / 1000));
      return `+${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
    };
    sections.push(
      `### What the user did before the error (session \`${occurrence.sessionId}\`)`,
      '',
      '| Time | Event |',
      '| --- | --- |',
      ...before.map((e) => {
        const props = (e.properties ?? [])
          .filter((p) => !String(p.key).startsWith('expo.'))
          .slice(0, 2)
          .map((p) => `${p.key}=${String(p.value).slice(0, 60)}`)
          .join(', ');
        const what = [e.severityText === 'ERROR' ? '**error**' : '', e.name, e.customParams?.url, props].filter(Boolean).join(' · ');
        return `| ${time(e.timestamp)} | ${what.replace(/\|/g, '\\|')} |`;
      }),
      ''
    );
  }
}

const feedback = eas(['observe:feedback', '--all-reports', '--has-message', '--days', '2', '--limit', '5', ...env]);
const reports = feedback?.reports ?? feedback?.feedback ?? [];
if (reports.length) {
  sections.push(
    '### Recent user feedback',
    '',
    ...reports.map((r) => `> ${String(r.message ?? r.body ?? '').replace(/\s+/g, ' ').slice(0, 300)}`),
    ''
  );
}

// A data snapshot for the guide app (apps/guide): this environment's errors and
// the session of the error, in the shape that observe-report.mjs writes.
const days = 2;
const versions = eas(['observe:versions', '--days', String(days), ...env]);
const list = Array.isArray(versions) ? versions : [];
const snapshot = {
  at: new Date().toISOString(),
  days,
  environment,
  users: list.reduce((n, v) => n + (v.uniqueUserCount ?? 0), 0),
  eventCount: list.reduce((n, v) => n + (v.eventCount ?? 0), 0),
  versions: list.map((v) => ({
    platform: v.platform,
    appVersion: v.appVersion,
    users: v.uniqueUserCount,
    events: v.eventCount,
    builds: (v.buildNumbers ?? []).map((b) => ({ number: b.appBuildNumber, easBuilds: (b.easBuilds ?? []).map((e) => e.easBuildId) })),
    updates: (v.updates ?? []).length,
  })),
  startup: [],
  routes: [],
  events: [],
  errors: (eas(['observe:errors', '--days', String(days), ...env])?.errors ?? []).slice(0, 5).map((e) => ({
    type: e.type,
    message: String(e.message).slice(0, 200),
    source: e.source,
    fatal: e.isFatal,
    count: e.eventCount,
    users: e.uniqueUserCount,
    sessions: e.affectedSessionCount,
    firstSeen: e.firstSeenAt,
    lastSeen: e.lastSeenAt,
  })),
  session: errorSession && {
    id: errorSession.sessionId,
    device: errorSession.metadata?.deviceModel,
    os: `${errorSession.metadata?.deviceOs ?? ''} ${errorSession.metadata?.deviceOsVersion ?? ''}`.trim(),
    appVersion: errorSession.metadata?.appVersion,
    entries: errorSession.entries.slice(-40).map((e) => ({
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
sections.push(`<!-- observe-snapshot:${Buffer.from(JSON.stringify(snapshot)).toString('base64')} -->`, '');

writeFileSync(output, sections.join('\n'));
console.log(sections.join('\n').replace(/<!-- observe-snapshot:.*? -->/, '<!-- observe-snapshot -->'));
