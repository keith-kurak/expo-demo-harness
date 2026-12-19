// The `report` job of .eas/workflows/health-check.yml. Checks that each thing
// the demos need still works, then writes the result into one GitHub issue
// with the demo-health label. It comments on that issue only when the overall
// status changes, so a daily run does not make noise.
//
// Exits 1 when a check fails, so the workflow run shows red on expo.dev too.
import { execFileSync } from 'node:child_process';

import { assertConfig, ensureLabels, gh, repository, today } from './gh.mjs';
import { LABELS, RUN_LABEL } from './scenarios.mjs';

const MAX_EVIDENCE_AGE_DAYS = 8;
const checks = [];
const add = (name, ok, detail, { warn = false } = {}) =>
  checks.push({ name, status: ok ? 'ok' : warn ? 'warn' : 'fail', detail });

function eas(args) {
  const out = execFileSync('npx', ['--yes', 'eas-cli@latest', ...args, '--non-interactive'], {
    encoding: 'utf8',
    stdio: ['ignore', 'pipe', 'pipe'],
  });
  return out;
}

// 1. GitHub token
let githubOk = false;
try {
  assertConfig();
  const user = await gh('GET', '/user');
  const repo = await gh('GET', '{repo}');
  githubOk = Boolean(repo.permissions?.push);
  add('GitHub token', githubOk, githubOk ? `Writes to ${repository} as @${user.login}` : `@${user.login} cannot push to ${repository}`);
} catch (error) {
  add('GitHub token', false, String(error.message).slice(0, 300));
}

// 2. Expo token of the job and Expo Simulators access
try {
  const who = eas(['whoami']).trim().split('\n')[0];
  add('Expo token', true, `Signed in as ${who}`);
} catch (error) {
  add('Expo token', false, String(error.stderr || error.message).slice(0, 300));
}
try {
  const out = eas(['simulator:availability', '--json']);
  const availability = JSON.parse(out.slice(out.indexOf('{')));
  add('Expo Simulators', availability.available === true, availability.available ? `Available for ${availability.accountName}` : JSON.stringify(availability));
} catch (error) {
  add('Expo Simulators', false, String(error.stderr || error.message).slice(0, 300));
}

// 3. Agent Sessions connection (the agent_ping job of the workflow)
const agentStatus = process.env.AGENT_STATUS || 'unknown';
add('Agent Sessions (Claude Code connection)', agentStatus === 'success', `agent_ping job: ${agentStatus}`);

// 4. Fresh evidence for each demo
const evidence = [
  { name: 'Expo Explore', label: 'demo:explore', expect: /### Expo Explore[\s\S]*(changed|No screen changes)/ },
  { name: 'e2e smoke', label: 'demo:explore', expect: /e2e smoke[\s\S]*PASS/ },
  { name: 'Issue to PR', label: 'demo:issue-to-pr', expect: /The agent opened/, issueOnly: true },
  { name: 'Agent verification', label: 'demo:issue-to-pr', expect: /Agent verification: (PASS|FAIL|INCONCLUSIVE)/, prOnly: true },
  { name: 'Observe traffic', label: 'demo:observe', expect: /Expo Observe: synthetic traffic/, issueOnly: true },
  // The release loop: the newest issue is the Observe error, the newest PR is
  // the agent's fix. Both results mean the whole loop ran.
  { name: 'Release loop: Observe error to fix PR', label: 'demo:release-loop', expect: /The agent opened/, issueOnly: true },
  { name: 'Release loop: fix shipped', label: 'demo:release-loop', expect: /Released to the release-loop channel/, prOnly: true },
];
if (githubOk) {
  for (const item of evidence) {
    try {
      const items = await gh('GET', `{repo}/issues?state=all&labels=${encodeURIComponent(item.label)},${RUN_LABEL}&sort=created&direction=desc&per_page=10`);
      const target = items.find((i) => (item.prOnly ? i.pull_request : item.issueOnly ? !i.pull_request : true));
      if (!target) {
        add(`Evidence: ${item.name}`, false, 'No demo run yet. Run refresh-demos.yml.', { warn: true });
        continue;
      }
      const ageDays = (Date.now() - new Date(target.created_at).getTime()) / 86_400_000;
      const comments = await gh('GET', `{repo}/issues/${target.number}/comments?per_page=100`);
      const found = comments.some((c) => item.expect.test(c.body ?? ''));
      const where = `[#${target.number}](${target.html_url}), ${ageDays.toFixed(1)} days old`;
      if (!found) add(`Evidence: ${item.name}`, false, `${where}: no finished result comment yet`, { warn: ageDays < 0.1 });
      else add(`Evidence: ${item.name}`, ageDays <= MAX_EVIDENCE_AGE_DAYS, where, { warn: true });
    } catch (error) {
      add(`Evidence: ${item.name}`, false, String(error.message).slice(0, 300));
    }
  }
}

const icon = { ok: '✅', warn: '⚠️', fail: '❌' };
const overall = checks.some((c) => c.status === 'fail') ? 'fail' : checks.some((c) => c.status === 'warn') ? 'warn' : 'ok';
const body = [
  `<!-- demo-health:${overall} -->`,
  `## ${icon[overall]} Demo health: ${overall.toUpperCase()}`,
  '',
  `Last check: ${new Date().toISOString().replace('T', ' ').slice(0, 16)} UTC${process.env.WORKFLOW_URL ? ` · [workflow run](${process.env.WORKFLOW_URL})` : ''}`,
  '',
  '| Check | Status | Detail |',
  '| --- | --- | --- |',
  ...checks.map((c) => `| ${c.name} | ${icon[c.status]} | ${String(c.detail).replace(/\|/g, '\\|').replace(/\n/g, ' ')} |`),
  '',
  'This issue is updated by `health-check.yml` every day. ⚠️ means stale or missing evidence: run `eas workflow:run refresh-demos.yml`.',
].join('\n');

console.log(body);

if (githubOk) {
  await ensureLabels(LABELS);
  const existing = await gh('GET', '{repo}/issues?state=all&labels=demo-health&per_page=5');
  const issue = existing.find((i) => !i.pull_request);
  if (!issue) {
    const created = await gh('POST', '{repo}/issues', { title: 'Demo health', body, labels: ['demo-health'] });
    console.log(`Opened ${created.html_url}`);
  } else {
    const previous = (issue.body ?? '').match(/<!-- demo-health:(\w+) -->/)?.[1];
    await gh('PATCH', `{repo}/issues/${issue.number}`, { body, state: 'open' });
    if (previous && previous !== overall) {
      await gh('POST', `{repo}/issues/${issue.number}/comments`, {
        body: `Status changed on ${today()}: ${icon[previous] ?? ''} ${previous} → ${icon[overall]} ${overall}`,
      });
    }
    console.log(`Updated ${issue.html_url}`);
  }
}

process.exit(overall === 'fail' ? 1 : 0);
