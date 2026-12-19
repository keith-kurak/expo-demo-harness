// The `refresh` job of .eas/workflows/refresh-demos.yml.
//
// 1. Closes the evidence of the last refresh: open issues and PRs with the
//    demo-run label. It deletes the branches of those PRs.
// 2. Starts each scenario in scripts/demo/scenarios.mjs again: it opens a PR or
//    an issue, then posts the comment that starts the demo workflow (/explore,
//    /agent). The comment comes from the owner of GITHUB_TOKEN, so the
//    workflows' OWNER/MEMBER/COLLABORATOR check accepts it.
//
// Usage: node scripts/demo/refresh.mjs [all | <scenario id>,...] [--cleanup-only]
import { readFileSync } from 'node:fs';
import { assertConfig, ensureLabels, gh, repository, today } from './gh.mjs';
import { EXTRA_CLEANUP_LABELS, LABELS, RUN_LABEL, SCENARIOS } from './scenarios.mjs';

const args = process.argv.slice(2);
const cleanupOnly = args.includes('--cleanup-only');
const selection = (args.find((a) => !a.startsWith('--')) || 'all').trim();
const ids = selection === 'all' ? Object.keys(SCENARIOS) : selection.split(',').map((s) => s.trim()).filter(Boolean);
for (const id of ids) {
  if (!SCENARIOS[id]) throw new Error(`Unknown scenario "${id}". Use one of: all, ${Object.keys(SCENARIOS).join(', ')}`);
}

assertConfig();
console.log(`Refreshing ${ids.join(', ')} in ${repository}`);
await ensureLabels(LABELS);

const repo = await gh('GET', '{repo}');
const base = repo.default_branch;
const stamp = today();
const workflowUrl = process.env.WORKFLOW_URL;
const summary = [];

// 1. Close the open evidence of the scenarios that run again.
const scenarioLabels = new Set(ids.map((id) => SCENARIOS[id].labels.find((l) => l !== RUN_LABEL)));
if (selection === 'all') EXTRA_CLEANUP_LABELS.forEach((l) => scenarioLabels.add(l));
const open = await gh('GET', `{repo}/issues?state=open&labels=${RUN_LABEL}&per_page=100`);
for (const item of open) {
  const labels = item.labels.map((l) => l.name);
  if (!labels.some((l) => scenarioLabels.has(l))) continue;
  const note = `Closed by the demo refresh on ${stamp}${workflowUrl ? ` ([run](${workflowUrl}))` : ''}. A newer run replaces it.`;
  await gh('POST', `{repo}/issues/${item.number}/comments`, { body: note });
  if (item.pull_request) {
    const pr = await gh('GET', `{repo}/pulls/${item.number}`);
    await gh('PATCH', `{repo}/pulls/${item.number}`, { state: 'closed' });
    const branch = pr.head.ref;
    if (pr.head.repo?.full_name === repository && /^(demo|agent-session)\//.test(branch)) {
      await gh('DELETE', `{repo}/git/refs/heads/${branch}`, null, { allow404: true });
    }
    console.log(`Closed PR #${item.number} and deleted ${branch}`);
  } else {
    await gh('PATCH', `{repo}/issues/${item.number}`, { state: 'closed', state_reason: 'not_planned' });
    console.log(`Closed issue #${item.number}`);
  }
}

// The PR that an agent opened for an issue carries the issue's labels. Close any
// agent-session PR left open from an older issue too.
const agentPulls = await gh('GET', `{repo}/pulls?state=open&per_page=100`);
for (const pr of agentPulls) {
  if (!pr.head.ref.startsWith('agent-session/')) continue;
  const prBase = pr.base.ref;
  const owner = prBase === 'main-demo-release-loop' ? 'release-loop' : 'issue-to-pr';
  if (!ids.includes(owner)) continue;
  await gh('PATCH', `{repo}/pulls/${pr.number}`, { state: 'closed' });
  await gh('DELETE', `{repo}/git/refs/heads/${pr.head.ref}`, null, { allow404: true });
  console.log(`Closed agent PR #${pr.number}`);
}

if (cleanupOnly) {
  console.log('Cleanup only: no new runs started.');
  process.exit(0);
}

// The app lives in a subfolder of the repository. Paths in scenarios are
// relative to the app, so add the prefix for the contents API.
const appPrefix = (process.env.APP_PATH ?? '').replace(/^\/+|\/+$/g, '');
const repoPath = (path) => (appPrefix ? `${appPrefix}/${path}` : path);

// Points the scenario's own base branch at the default branch, so each run
// starts clean. The push starts release-loop-ship.yml, which ships the baseline.
async function resetBase(branch) {
  const main = await gh('GET', `{repo}/git/ref/heads/${base}`);
  const existing = await gh('GET', `{repo}/git/ref/heads/${branch}`, null, { allow404: true });
  if (existing) {
    await gh('PATCH', `{repo}/git/refs/heads/${branch}`, { sha: main.object.sha, force: true });
  } else {
    await gh('POST', '{repo}/git/refs', { ref: `refs/heads/${branch}`, sha: main.object.sha });
  }
  console.log(`Reset ${branch} to ${base} (${main.object.sha.slice(0, 7)})`);
}

async function startPr(id, scenario) {
  const prBase = scenario.base ?? base;
  if (scenario.resetBase) await resetBase(prBase);
  const head = await gh('GET', `{repo}/git/ref/heads/${prBase}`);
  const branch = `${scenario.branchPrefix}-${stamp}-${Date.now().toString(36)}`;
  await gh('POST', '{repo}/git/refs', { ref: `refs/heads/${branch}`, sha: head.object.sha });

  for (const edit of scenario.edits) {
    const path = repoPath(edit.path);
    const file = await gh('GET', `{repo}/contents/${path}?ref=${branch}`);
    let text = Buffer.from(file.content, 'base64').toString('utf8');
    // contentFile replaces the whole file (relative to scripts/demo).
    if (edit.contentFile) text = readFileSync(new URL(edit.contentFile, import.meta.url), 'utf8');
    for (const [from, to] of edit.replace ?? []) {
      if (!text.includes(from)) throw new Error(`Scenario ${id}: "${from.slice(0, 60)}" is not in ${path}. Update scripts/demo/scenarios.mjs.`);
      text = text.replace(from, to);
    }
    await gh('PUT', `{repo}/contents/${path}`, {
      message: scenario.title,
      content: Buffer.from(text).toString('base64'),
      sha: file.sha,
      branch,
    });
  }

  const pr = await gh('POST', '{repo}/pulls', { title: scenario.title, head: branch, base: prBase, body: scenario.body });
  await gh('POST', `{repo}/issues/${pr.number}/labels`, { labels: scenario.labels });
  if (scenario.comment) {
    // Give the Expo GitHub app a moment to see the new PR before the comment.
    await new Promise((r) => setTimeout(r, 5000));
    await gh('POST', `{repo}/issues/${pr.number}/comments`, { body: scenario.comment });
  }
  return pr.html_url;
}

async function startIssue(id, scenario) {
  const issue = await gh('POST', '{repo}/issues', { title: scenario.title, body: scenario.body, labels: scenario.labels });
  await new Promise((r) => setTimeout(r, 3000));
  await gh('POST', `{repo}/issues/${issue.number}/comments`, { body: scenario.comment });
  return issue.html_url;
}

for (const id of ids) {
  const scenario = SCENARIOS[id];
  const url = scenario.kind === 'pr' ? await startPr(id, scenario) : await startIssue(id, scenario);
  console.log(`Started ${id}: ${url}`);
  summary.push(`- **${id}**: ${url}`);
}

if (process.env.SET_OUTPUT !== '0') {
  const { spawnSync } = await import('node:child_process');
  spawnSync('set-output', ['summary', summary.join('\n')], { stdio: 'inherit' });
}
