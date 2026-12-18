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
  { name: 'agent-verify', color: 'fbca04', description: 'Starts pr-verify.yml: agents test the PR on simulators' },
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
      '',
      'Opened by `refresh-demos.yml` for the **Expo Explore** demo. The refresh comments `/explore` to start the visual review.',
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
      '',
      'Opened by `refresh-demos.yml` for the **Issue to PR** demo. The refresh comments `/agent` to start the Agent Session.',
    ].join('\n'),
    comment: '/agent Keep the change small: only the section title on the Tasks tab.',
  },
};
