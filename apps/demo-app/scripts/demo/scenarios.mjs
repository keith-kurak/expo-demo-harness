// The demo scenarios that refresh-demos.yml starts. Each one leaves fresh
// "evidence" on GitHub (an issue or a PR, plus the comments that the demo
// workflows post), so a presenter can show a finished run instead of waiting.
//
// The guide app (apps/guide) finds the newest evidence by these labels.
// Keep the ids and labels in step with apps/guide/src/demos.ts.

export const RUN_LABEL = 'demo-run';

export const LABELS = [
  { name: RUN_LABEL, color: 'ededed', description: 'Opened by the weekly demo refresh. Closed by the next refresh.' },
  { name: 'demo:explore', color: '5319e7', description: 'Demo: Expo Explore visual review' },
  { name: 'demo:issue-to-pr', color: '0e8a16', description: 'Demo: issue to PR with an Agent Session' },
  { name: 'demo:observe', color: '1d76db', description: 'Demo: Expo Observe with synthetic traffic' },
  { name: 'demo:release-loop', color: 'c2e0c6', description: 'Demo: verify, ship, catch the error in Observe, fix it with an agent' },
  { name: 'agent-verify', color: 'fbca04', description: 'Starts pr-verify.yml: agents test the PR on simulators' },
  { name: 'auto-merge', color: 'bfd4f2', description: 'pr-verify.yml merges the PR when both agents pass' },
  { name: 'observe-error', color: 'd93f0b', description: 'A new error group in Expo Observe (observe-error.yml)' },
  { name: 'demo-health', color: 'b60205', description: 'Daily health check of the demo connections and keys' },
];

// Labels of evidence that another workflow makes (observe-traffic.yml). A full
// refresh closes it too; the next run of that workflow opens a new issue.
export const EXTRA_CLEANUP_LABELS = ['demo:observe'];

export const SCENARIOS = {
  // Visual review: a PR with a small, visible copy change on the Done tab.
  // The PR also starts e2e-pr.yml (the zero-token e2e smoke) because it is a new PR.
  explore: {
    kind: 'pr',
    labels: [RUN_LABEL, 'demo:explore'],
    branchPrefix: 'demo/explore',
    title: 'Rename the Done tab section to "Finished"',
    body: [
      'Renames the **Completed** section on the Done tab to **Finished**, and makes its footer shorter.',
    ].join('\n'),
    edits: [
      {
        path: 'src/app/done.tsx',
        replace: [
          ['<FieldGroup.Section title="Completed">', '<FieldGroup.Section title="Finished">'],
          [
            'Every task you check appears here, newest first. Uncheck one to\n              move it back to To do.',
            'Checked tasks land here, newest first.',
          ],
        ],
      },
    ],
    comment: '/explore',
  },

  // Agentic loop: an issue, then "/agent" makes the change in an Agent Session,
  // opens a PR, and labels it agent-verify, which starts pr-verify.yml. The new
  // PR also starts e2e-pr.yml.
  'issue-to-pr': {
    kind: 'issue',
    labels: [RUN_LABEL, 'demo:issue-to-pr'],
    title: 'Show how many tasks are left in the To do section title',
    body: [
      'The **To do** section on the Tasks tab has a fixed title. Show the number of open tasks in it, for example **To do (3)**.',
      'When there are no open tasks, keep the title **To do**.',
    ].join('\n'),
    comment: '/agent Keep the change small: only the section title on the Tasks tab.',
  },

  // Release loop: a PR into main-demo-release-loop groups the Done tab by day.
  // The day key parses toLocaleDateString() as US "12/19/2026". It passes agent
  // verification (the CI simulators are en-US) and merges (auto-merge), and
  // release-loop-ship.yml ships it as an update. A user in Germany then opens
  // the Done tab: the date is "19.12.2026", so the parser throws. The error
  // boundary reports it to Expo Observe, observe-error.yml files an issue and
  // comments /agent, and the fix ships the same way. The error message has the
  // date, so each day's error is a new group.
  'release-loop': {
    kind: 'pr',
    base: 'main-demo-release-loop',
    // Reset the base branch to main first, so each week starts clean.
    resetBase: true,
    labels: [RUN_LABEL, 'demo:release-loop', 'agent-verify', 'auto-merge'],
    branchPrefix: 'demo/release-loop',
    title: 'Group the Done tab by day',
    body: [
      'The Done tab shows completed tasks in one long list. This change groups them by the day they were completed, newest day first, with one section for each day.',
      'Unchecking a task still moves it back to To do, and **Clear history** still removes all of them.',
    ].join('\n'),
    edits: [
      // The whole screen, from scripts/demo/release-loop/done.tsx.txt.
      { path: 'src/app/done.tsx', contentFile: 'release-loop/done.tsx.txt' },
    ],
    comment: null,
  },
};
