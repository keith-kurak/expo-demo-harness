// The demo catalog. Each demo is a walkthrough of a finished run ("in
// arrears"), the steps to start it live, and the upkeep that keeps the last
// run fresh. The evidence comes from GitHub: the newest issue or PR with the
// demo's label. Step text is for the audience: it describes the product, not
// how the harness makes the run. Harness notes go in `upkeep`.

export const REPO = 'keith-kurak/expo-demo-harness';
export const APP_DIR = 'apps/demo-app';
export const EXPO_PROJECT = 'https://expo.dev/accounts/keithco/projects/expo-demo-harness';
export const OBSERVE_URL = `${EXPO_PROJECT}/observe`;

export const fileUrl = (path: string) =>
  `https://github.com/${REPO}/blob/main/${path.startsWith('/') ? path.slice(1) : `${APP_DIR}/${path}`}`;

// The app a demo runs against. Several demos can share one app; a demo group
// has one app. Demos in one app stay apart on GitHub by their labels (and, for
// the release loop, by their own base branch).
export type App = { id: string; name: string; dir: string; expoProject: string; about: string };

export const APPS: App[] = [
  {
    id: 'demo-todo',
    name: 'Demo Todo',
    dir: APP_DIR,
    expoProject: EXPO_PROJECT,
    about: 'A to-do app with three tabs (Tasks, Done, Admin), built with Expo Router and Expo UI.',
  },
];
export const getApp = (id: string) => APPS.find((a) => a.id === id) ?? APPS[0];

// The newest issue or PR with the label is the evidence. `head` narrows PRs to
// a head branch prefix, when one label has more than one kind of PR.
export type Source = { label: string; kind: 'issue' | 'pr'; head?: string };

export type WorkflowJob = {
  id: string;
  name: string;
  kind: 'github' | 'custom' | 'agent' | 'build' | 'fingerprint' | 'repack' | 'simulator';
  needs?: string[];
  note?: string;
};

export type Visual =
  | { type: 'issue' }
  | { type: 'pr' }
  | { type: 'comment'; on: 'issue' | 'pr'; match: string; title: string; mock?: CommentMock }
  | { type: 'workflow'; file: string; trigger: string; jobs: WorkflowJob[]; runFrom?: { on: 'issue' | 'pr'; match: string } }
  | { type: 'screenshots'; on: 'issue' | 'pr'; match: string; caption: string; mock: PhoneMock[] }
  | { type: 'phones'; caption: string; phones: PhoneMock[] }
  | { type: 'explore'; caption: string; fallback: PhoneMock[] }
  | { type: 'code'; file: string; language: string; code: string }
  | { type: 'observe'; panel: 'startup' | 'routes' | 'events' | 'errors' | 'session'; caption: string };

export type CommentMock = { author: string; bot?: boolean; body: string };
export type PhoneMock = { label: string; title: string; rows: string[]; highlight?: number[] };

export type Step = {
  title: string;
  body: string[];
  visual: Visual;
  files?: { path: string; note: string }[];
  // Extra links for this step. Links to the issue, PR, comments and workflow
  // runs of the last run are added from the visual.
  links?: { label: string; url: string }[];
};

export type Upkeep = { intro: string; steps: string[]; files?: { path: string; note: string }[] };

export type Demo = {
  id: string;
  app: string;
  title: string;
  tagline: string;
  services: string[];
  duration: string;
  trigger: string;
  sources: Source[];
  status?: 'ready' | 'planned';
  steps: Step[];
  live: { intro: string; steps: string[] };
  upkeep: Upkeep;
  // The business and developer value, shown at the start of the overview.
  why: string[];
  compare?: Compare;
  // The evidence issue only carries data for the guide; do not list it.
  hideSources?: boolean;
};

// A side-by-side table, for example agent verification vs. the e2e smoke.
export type Compare = { title: string; columns: [string, string]; rows: { label: string; values: [string, string] }[] };

export const VERIFY_VS_E2E: Compare = {
  title: 'Agent verification and the e2e smoke do different jobs',
  columns: ['Agent verification', 'e2e smoke'],
  rows: [
    { label: 'Question', values: ['Does the change do what the PR says, on more than one device?', 'Does the main path still work?'] },
    { label: 'When', values: ['On demand: the agent-verify label or a /verify comment', 'Every commit to a PR'] },
    { label: 'How', values: ['Two agents read the diff and use the app like a person. Nobody writes a script.', 'A fixed test. Its one agent step replays from a recording.'] },
    { label: 'Model calls in CI', values: ['Yes, on each run', 'None'] },
    { label: 'Same result each run', values: ['No. Agents can take different paths.', 'Yes. If the UI drifts, the run fails with REPLAY_STALE.'] },
    { label: 'Role', values: ['Evidence for the human reviewer. Not a merge gate.', 'The merge gate'] },
  ],
};

// The default seed in apps/demo-app/src/state/seed.ts
const TODO_ROWS = ['Buy groceries', 'Call the dentist', 'Water the plants'];
const DONE_ROWS = ['Pay the rent', 'Book an oil change', 'Return library books', 'Copy spare keys'];

export const DEMOS: Demo[] = [
  {
    id: 'explore',
    app: 'demo-todo',
    title: 'Visual review with Expo Explore',
    tagline:
      'Comment /explore on a pull request. EAS builds both sides, captures every changed screen on Expo Simulators, and an Agent Session reviews the before/after screenshots.',
    why: [
      'Code review shows the diff, not the screen. A reviewer must build the branch to see a UI change, so a UI change can merge before anyone sees it on a device.',
      'One comment gives every reviewer before and after screenshots of each changed screen, in light and dark mode. Designers and product managers can review without a local build.',
      'Explore reuses a build when the native code has not changed, and captures only the screens that the PR can affect.',
      'The AI review compares the screenshots with the PR description and marks possible regressions, so the reviewer looks at those screens first.',
    ],
    services: ['EAS Workflows', 'Expo Explore', 'EAS Build + fingerprint', 'Expo Simulators', 'EAS Hosting', 'Agent Sessions'],
    duration: 'About 10 minutes live',
    trigger: 'Comment /explore on a PR',
    sources: [{ label: 'demo:explore', kind: 'pr' }],
    steps: [
      {
        title: 'A pull request changes the UI',
        body: [
          'This PR renames the Completed section on the Done tab to Finished and makes the footer shorter.',
          'Nobody has looked at the change on a device yet. A reviewer sees only the diff.',
        ],
        visual: { type: 'pr' },
        files: [
          { path: 'src/app/done.tsx', note: 'The screen that the PR changes' },
        ],
      },
      {
        title: 'A reviewer comments /explore',
        body: [
          'The comment starts an EAS Workflow through the Expo GitHub app. There is no GitHub Actions setup and no repository secret.',
          'Only people with write access (OWNER, MEMBER, COLLABORATOR) can start a run, because a run uses build and simulator minutes.',
          'The workflow answers at once with a link to the run.',
        ],
        visual: {
          type: 'comment',
          on: 'pr',
          match: 'Capturing the screens',
          title: 'The workflow acknowledges the request',
          mock: { author: 'expo', bot: true, body: '### Expo Explore\n⏳ Capturing the screens this PR changes, before and after. The report will appear in a new comment in about 10 minutes.' },
        },
        files: [{ path: '.eas/workflows/explore.yml', note: 'on.pull_request_comment with an if: condition' }],
      },
      {
        title: 'The workflow builds, captures and hosts the report',
        body: [
          'The explore job finds where the PR left main, then runs expo-explore capture for both sides.',
          'Explore reuses a build when the native fingerprint has not changed, and repacks the JavaScript of each side. Then it opens each changed screen on Expo Simulators, in light and dark mode.',
          'The before/after report is hosted on EAS Hosting behind a token-gated link.',
        ],
        visual: {
          type: 'workflow',
          file: '.eas/workflows/explore.yml',
          trigger: 'pull_request_comment: /explore',
          runFrom: { on: 'pr', match: 'Capturing the screens|Open the before/after report' },
          jobs: [
            { id: 'started', name: 'Acknowledge', kind: 'github' },
            { id: 'explore', name: 'Capture before and after', kind: 'custom', note: 'build or reuse · repack · simulators · hosting' },
            { id: 'ai_review', name: 'AI review of the visual changes', kind: 'agent', needs: ['explore'] },
            { id: 'ai_review_result', name: 'Read the AI review', kind: 'custom', needs: ['ai_review'] },
            { id: 'report', name: 'Post the report', kind: 'github', needs: ['explore', 'ai_review_result'] },
          ],
        },
        files: [
          { path: '.expo-explore/config.yaml', note: 'What Explore captures, on which device, and where the report is hosted' },
          { path: 'eas.json', note: 'The explore build profile: iOS simulator build, explore environment with no secrets' },
        ],
      },
      {
        title: 'Before and after, screen by screen',
        body: [
          'Explore captures only the screens that the PR can affect (exploration.scope: changes). The report pairs each screen before and after, and marks the pixels that changed.',
          'The captures below come from the last run\'s report. Open the report to show the pixel diff and the accessibility changes.',
        ],
        visual: {
          type: 'explore',
          caption: 'Done tab, before and after',
          fallback: [
            { label: 'Before · main', title: 'Completed', rows: [...DONE_ROWS, 'Every task you check appears here, newest first. Uncheck one to move it back to To do.'], highlight: [] },
            { label: 'After · PR', title: 'Finished', rows: [...DONE_ROWS, 'Checked tasks land here, newest first.'], highlight: [-1, 4] },
          ],
        },
      },
      {
        title: 'An Agent Session reviews the screenshots',
        body: [
          'A type: agent job runs Claude Code with the account\'s connection. It has no shell. It works in an Expo sandbox through Expo MCP tools, with a Runner-role token and a budget of 0 builds and 0 simulator minutes.',
          'It downloads each before/after screenshot, looks at them, reads the PR description and the source files, and decides for each screen: intended, or possible regression.',
          'The report job posts one sticky comment with the report link and the AI review.',
        ],
        visual: {
          type: 'comment',
          on: 'pr',
          match: 'Open the before/after report|No screen changes found|did not finish',
          title: 'The result on the PR',
          mock: { author: 'expo', bot: true, body: '### Expo Explore\n**2 screens changed.** Open the before/after report\n\n**AI review:** The changes match the PR description.\n- `/done`: intended. The section title now reads "Finished".' },
        },
      },
    ],
    live: {
      intro: 'A live run takes about 10 minutes. Start it at the beginning of the talk, show the finished run above, then come back to the live one.',
      steps: [
        'Open any PR that changes a screen in apps/demo-app.',
        'Comment `/explore` on the PR.',
        'Open the "Follow the run" link in the first comment to watch the jobs on expo.dev.',
        'When the second comment appears, open the report and read the AI review.',
      ],
    },
    upkeep: {
      intro: 'The weekly refresh closes the last demo PR, opens a new one with a scripted UI change, and comments /explore on it.',
      steps: [
        'Refresh only this demo: `eas workflow:run refresh-demos.yml --ref main -F demos=explore` in apps/demo-app. The PR appears in about a minute, the report in about 10.',
        'The scripted change is in `scripts/demo/scenarios.mjs`. Keep it in step with `src/app/done.tsx`, or the refresh fails.',
        'The report is hosted in the explore-eas-workflow-demo-explore project (see `.expo-explore/config.yaml`).',
      ],
      files: [
        { path: 'scripts/demo/scenarios.mjs', note: 'The PR text and the scripted change' },
        { path: 'scripts/demo/refresh.mjs', note: 'Closes the old run and opens the new PR' },
      ],
    },
  },
  {
    id: 'issue-to-pr',
    app: 'demo-todo',
    title: 'Issue to PR with an Agent Session',
    tagline:
      'Comment /agent on an issue. A managed Agent Session makes the change in an Expo sandbox, and the workflow opens a PR that starts agent verification and the e2e smoke.',
    why: [
      'Small, clear requests stay in the backlog because nobody has time to start them.',
      'A maintainer turns an issue into a PR with one comment. Nobody sets up a local environment.',
      'The agent works in an Expo sandbox with fixed limits, and it cannot push. A normal job opens the PR and refuses changes to .eas and .github.',
      'The result is a normal PR. It goes through the same review and the same checks as a PR from a person.',
    ],
    services: ['EAS Workflows', 'Agent Sessions', 'Expo sandboxes'],
    duration: 'About 5–10 minutes live',
    trigger: 'Comment /agent on an issue',
    sources: [
      { label: 'demo:issue-to-pr', kind: 'issue' },
      { label: 'demo:issue-to-pr', kind: 'pr' },
    ],
    steps: [
      {
        title: 'Someone files an issue',
        body: [
          'A feature request, written for a person: show how many tasks are left in the To do section title.',
          'Nobody has written any code for it yet.',
        ],
        visual: { type: 'issue' },
      },
      {
        title: 'A maintainer comments /agent',
        body: [
          'The issue_comment trigger starts the workflow from the default branch. Text after /agent goes to the agent as extra guidance.',
          'The ack job answers at once with a link to the run.',
        ],
        visual: {
          type: 'comment',
          on: 'issue',
          match: 'An Agent Session is working on this issue',
          title: 'The workflow acknowledges the request',
          mock: { author: 'keith-kurak', body: '🤖 An Agent Session is working on this issue. Follow the run.' },
        },
        files: [{ path: '.eas/workflows/issue-to-pr.yml', note: 'on.issue_comment with an OWNER/MEMBER/COLLABORATOR check' }],
      },
      {
        title: 'The agent makes the change in a sandbox',
        body: [
          'The change job is type: agent. Claude Code creates a Linux sandbox from the latest commit, reads CLAUDE.md and the code, makes the smallest change, and runs tsc.',
          'It cannot push. It uploads a patch and a summary as a sandbox artifact, inside the limits that the job sets (sandbox minutes, 0 builds, 0 simulators).',
        ],
        visual: {
          type: 'workflow',
          file: '.eas/workflows/issue-to-pr.yml',
          trigger: 'issue_comment: /agent',
          runFrom: { on: 'issue', match: 'An Agent Session is working on this issue|The agent opened' },
          jobs: [
            { id: 'ack', name: 'Answer on the issue', kind: 'custom' },
            { id: 'change', name: 'Agent makes the change in a sandbox', kind: 'agent' },
            { id: 'open_pr', name: 'Open the pull request', kind: 'custom', needs: ['change'], note: 'download artifact · apply patch · push · open PR' },
          ],
        },
      },
      {
        title: 'A normal job opens the PR',
        body: [
          'open_pr downloads the artifact, applies the patch to the default branch, and refuses changes to .eas or .github.',
          'It pushes agent-session/issue-<n>, opens the PR with "Closes #<n>", and adds the agent-verify label. The label starts the next flow: agents test the PR on simulators.',
        ],
        visual: { type: 'pr' },
        files: [
          { path: '.eas/agents/open-agent-session-pr.sh', note: 'Applies the patch and opens the PR' },
          { path: '.eas/agents/github.mjs', note: 'The small GitHub REST client the jobs use' },
        ],
      },
      {
        title: 'The issue links to the PR',
        body: ['The workflow reports back on the issue. The new PR starts the next two flows: agents test it on simulators, and the e2e smoke runs.'],
        visual: {
          type: 'comment',
          on: 'issue',
          match: 'The agent opened',
          title: 'The workflow reports back',
          mock: { author: 'keith-kurak', body: '## Issue to PR (Agent Session)\n\nThe agent opened a pull request.' },
        },
      },
    ],
    live: {
      intro: 'File a new issue, or use the open one from the last run.',
      steps: [
        'Open a new issue that asks for a small, visible change in the app.',
        'Comment `/agent` (optionally with guidance, for example `/agent keep it small`).',
        'Follow the run link. The PR appears in about 5–10 minutes, with the agent-verify label.',
      ],
    },
    upkeep: {
      intro: 'The weekly refresh closes the last demo issue and its agent PR, files the issue again, and comments /agent on it.',
      steps: [
        'Refresh only this demo: `eas workflow:run refresh-demos.yml --ref main -F demos=issue-to-pr` in apps/demo-app. The agent PR appears in about 5–10 minutes.',
        'The issue text is in `scripts/demo/scenarios.mjs`. If the Tasks screen changes, check that the request still makes sense.',
        'The agent PR also refreshes "Agents verify a PR" and the e2e smoke.',
      ],
      files: [{ path: 'scripts/demo/scenarios.mjs', note: 'The issue text and the /agent comment' }],
    },
  },
  {
    id: 'pr-verify',
    app: 'demo-todo',
    title: 'Agents verify a PR on simulators',
    tagline:
      'The agent-verify label (or a /verify comment) starts two Agent Sessions. They read the diff and test the change as a user would, on an iPhone and an iPhone Duo simulator, then post screenshots and a verdict.',
    why: [
      'Tests show that the code does what the tests expect. They do not show that the change does what the PR says.',
      'Agents read the diff and use the app like a person, on two device types. The reviewer gets screenshots and a verdict for this change, and nobody writes a test.',
      'Use it on demand: for PRs that an agent wrote, or for changes that the tests do not cover yet.',
      'It costs model calls on each run, and two runs can take different paths. So it gives evidence to a reviewer. It does not gate the merge.',
    ],
    compare: VERIFY_VS_E2E,
    services: ['EAS Workflows', 'Agent Sessions', 'Expo Simulators', 'EAS Build + fingerprint', 'Repack'],
    duration: 'About 10 minutes live',
    trigger: 'agent-verify label or /verify comment',
    sources: [{ label: 'demo:issue-to-pr', kind: 'pr' }],
    steps: [
      {
        title: 'A PR asks for verification',
        body: [
          'The agent-verify label starts the workflow. The issue-to-PR flow adds it to every PR that an agent opens. A /verify comment starts it again.',
        ],
        visual: { type: 'pr' },
        files: [{ path: '.eas/workflows/pr-verify.yml', note: 'on.pull_request_labeled and on.pull_request_comment' }],
      },
      {
        title: 'Fingerprint, then reuse a build',
        body: [
          'The fingerprint job hashes the native parts of the project. get-build looks for a preview build with the same hash.',
          'If one exists, repack swaps in this PR\'s JavaScript in about a minute. Only a native change needs a new build.',
        ],
        visual: {
          type: 'workflow',
          file: '.eas/workflows/pr-verify.yml',
          trigger: 'pull_request_labeled: agent-verify',
          runFrom: { on: 'pr', match: 'Agent verification' },
          jobs: [
            { id: 'diff', name: 'Read the PR diff', kind: 'custom' },
            { id: 'fingerprint', name: 'Fingerprint', kind: 'fingerprint' },
            { id: 'get_build', name: 'Find a matching build', kind: 'build', needs: ['fingerprint'] },
            { id: 'repack_ios', name: 'Repack (match)', kind: 'repack', needs: ['get_build'] },
            { id: 'build_ios', name: 'Build (no match)', kind: 'build', needs: ['get_build'] },
            { id: 'verify_iphone', name: 'Agent on iPhone 17', kind: 'agent', needs: ['diff', 'repack_ios'] },
            { id: 'verify_duo', name: 'Agent on iPhone Duo', kind: 'agent', needs: ['diff', 'repack_ios'] },
            { id: 'report', name: 'Read both sessions', kind: 'custom', needs: ['verify_iphone', 'verify_duo'] },
            { id: 'comment', name: 'Comment on the PR', kind: 'github', needs: ['report'] },
          ],
        },
        files: [{ path: 'eas.json', note: 'The preview profile: an iOS simulator build' }, { path: 'fingerprint.config.js', note: 'What the fingerprint ignores' }],
      },
      {
        title: 'Two agents test the change on simulators',
        body: [
          'Each agent gets the diff in its prompt. It starts an Expo Simulator session with the build, then taps, types and takes screenshots with the automation tools.',
          'The iPhone Duo agent also checks that the layout fits a device with two screen layouts.',
          'Each session keeps a recording, the taps and the logs on expo.dev.',
        ],
        visual: {
          type: 'screenshots',
          on: 'pr',
          match: 'Agent verification',
          caption: 'Screenshots that the iPhone agent took, in order',
          mock: [
            { label: 'Screenshot 1', title: 'Tasks', rows: ['3 tasks to do', 'Add a task', 'To do (3)', ...TODO_ROWS], highlight: [2] },
            { label: 'Screenshot 2', title: 'Tasks', rows: ['4 tasks to do', 'Add a task', 'To do (4)', ...TODO_ROWS, 'Buy oat milk'], highlight: [2, 7] },
          ],
        },
      },
      {
        title: 'One comment with the verdicts',
        body: [
          'A normal job downloads each agent\'s verdict artifact and reads both simulator sessions with eas simulator:get. It builds one comment: a verdict per device, the iPhone screenshots, and links to each session.',
          'It is an on-demand review, not a merge gate. The e2e smoke is the gate.',
        ],
        visual: {
          type: 'comment',
          on: 'pr',
          match: 'Agent verification',
          title: 'The verdict on the PR',
          mock: { author: 'expo', bot: true, body: '## ✅ Agent verification: PASS\n\n| Device | Verdict |\n| --- | --- |\n| iPhone | ✅ PASS |\n| iPhone Duo | ✅ PASS |' },
        },
        files: [{ path: '.eas/agents/pr-verify-report.mjs', note: 'Builds the comment from the two sessions' }],
      },
    ],
    live: {
      intro: 'Any open PR in this repo works.',
      steps: [
        'Add the `agent-verify` label to a PR, or comment `/verify`.',
        'Follow the run on expo.dev. Open a simulator session while it runs to watch the agent tap.',
        'The comment appears in about 10 minutes.',
      ],
    },
    upkeep: {
      intro: 'This flow has no refresh of its own. The agent PR from "Issue to PR" has the agent-verify label, so each refresh of that demo runs this flow too.',
      steps: [
        'When the native fingerprint changes, the first run makes a new preview build. That run takes longer.',
        'The agent prompts are inline in `.eas/workflows/pr-verify.yml`. Keep them in step with the UI text in `src/`.',
      ],
    },
  },
  {
    id: 'e2e',
    app: 'demo-todo',
    title: 'Zero-token e2e smoke on every PR',
    tagline:
      'Every commit to a PR runs an e2e suite on a hosted Expo Simulator. Agent steps were recorded once and replay from a committed cache, so CI makes zero model calls.',
    why: [
      'A merge gate must give the same answer every time, and it must be cheap enough to run on every commit.',
      'An agent step makes a test easy to write for UI with no test IDs. But a model call in CI costs money on each run and can give a different result each time.',
      'Here a person records the agent step once. CI replays the recording with zero model calls and no API key.',
      'If the UI changes, the replay fails with REPLAY_STALE. Somebody records the step again on purpose, so the test never changes silently.',
    ],
    compare: VERIFY_VS_E2E,
    services: ['EAS Workflows', 'Expo Simulators', 'EAS Build + fingerprint', 'Repack'],
    duration: 'About 5 minutes live',
    trigger: 'Open or push to a PR',
    sources: [{ label: 'demo:issue-to-pr', kind: 'pr' }],
    steps: [
      {
        title: 'A PR is opened or updated',
        body: ['The pull_request trigger runs on opened, reopened and synchronize, only for changes under apps/demo-app (paths filter).'],
        visual: { type: 'pr' },
        files: [{ path: '.eas/workflows/e2e-pr.yml', note: 'The deterministic PR gate' }],
      },
      {
        title: 'The test mixes code and an agent step',
        body: [
          'The form is SwiftUI (@expo/ui) with no testIDs, so adding a task is one agent.act() step. The checks after it are normal assertions.',
          'A person records the agent step once with their Claude Code login. The recording is committed in e2e/.e2e/cache.',
        ],
        visual: {
          type: 'code',
          file: 'e2e/tests/01-tasks.e2e.ts',
          language: 'ts',
          code: `await agent.act('Add a task titled {title} with the Add task button, then mark that task as done.', {
  params: { title: 'Buy oat milk' },
});

// The default seed has 7 tasks, 4 done. One new task, done, makes 5 of 8.
await expect(screen.getByText('5 of 8 tasks done')).toBeVisible({ timeout: 15_000 });`,
        },
        files: [
          { path: 'e2e/e2e.eas.config.ts', note: 'Hosted Expo Simulators as the device' },
          { path: 'e2e/tests/01-tasks.e2e.ts', note: 'The smoke test' },
        ],
      },
      {
        title: 'CI replays the recording with --strict-cache',
        body: [
          'The job reuses or builds the app by fingerprint, starts a simulator, and replays the cached agent step. No model API key is needed.',
          'If the UI drifts from the recording, the run fails with REPLAY_STALE instead of calling a model.',
        ],
        visual: {
          type: 'workflow',
          file: '.eas/workflows/e2e-pr.yml',
          trigger: 'pull_request',
          runFrom: { on: 'pr', match: 'e2e smoke' },
          jobs: [
            { id: 'fingerprint', name: 'Fingerprint', kind: 'fingerprint' },
            { id: 'get_build', name: 'Find a matching build', kind: 'build', needs: ['fingerprint'] },
            { id: 'repack_ios', name: 'Repack (match)', kind: 'repack', needs: ['get_build'] },
            { id: 'build_ios', name: 'Build (no match)', kind: 'build', needs: ['get_build'] },
            { id: 'e2e_ios', name: 'e2e smoke on Expo Simulators', kind: 'simulator', needs: ['repack_ios'] },
            { id: 'comment', name: 'Comment on the PR', kind: 'github', needs: ['e2e_ios'] },
          ],
        },
      },
      {
        title: 'The result on the PR',
        body: ['The comment has the verdict and a summary. Traces, video and screenshots are in the e2e-ios artifact of the run.'],
        visual: {
          type: 'comment',
          on: 'pr',
          match: 'e2e smoke',
          title: 'The e2e comment',
          mock: { author: 'expo', bot: true, body: '## 🧪 e2e smoke (zero model calls)\n\n**Result:** ✅ PASS' },
        },
      },
    ],
    live: {
      intro: 'Any PR that touches apps/demo-app starts it.',
      steps: [
        'Push a commit to an open PR (or open one).',
        'Watch the e2e-pr run on expo.dev. The comment appears in about 5 minutes.',
        'To show a failure: change the "tasks done" text on the Tasks tab. The replay fails with REPLAY_STALE.',
      ],
    },
    upkeep: {
      intro: 'Every PR that the weekly refresh opens runs this flow, so it needs no refresh of its own.',
      steps: [
        'When the Tasks screen changes, record the agent step again: `E2E_IOS_BUILD_ID=<preview build id> npm --prefix e2e run test:eas` in apps/demo-app. Then commit `e2e/.e2e/cache`.',
        'Without a new recording, every PR fails with REPLAY_STALE.',
      ],
      files: [{ path: 'e2e/.e2e/cache', note: 'The recorded agent step' }],
    },
  },
  {
    id: 'observe',
    app: 'demo-todo',
    title: 'Expo Observe: how the app performs for real users',
    tagline:
      'Expo Observe records how the app performs on real devices: launch times, screen timings, custom events, errors, and the timeline of each session. Two lines of code turn it on. Coding agents can read the same data.',
    why: [
      'Tests and simulators show how the app works on one device. They do not show how it performs for real users on real devices.',
      'Observe shows startup and screen timings against target values, errors grouped with the number of users they affect, and what one user did before an error.',
      'It needs two lines of code. Startup metrics, unhandled errors and native crashes need no other code.',
      'Coding agents read the same data through EAS CLI and the Expo MCP server, so a fix can start from production data.',
    ],
    services: ['Expo Observe', 'Expo Router', 'EAS CLI', 'Expo MCP server'],
    duration: 'About 5 minutes live',
    trigger: 'Open the Observe tab on expo.dev',
    sources: [{ label: 'demo:observe', kind: 'issue' }],
    hideSources: true,
    steps: [
      {
        title: 'Turn on Observe with two lines',
        body: [
          'Observe.configure turns on the Expo Router integration: per-screen render and interaction times. ObserveRoot wraps the app and adds an error boundary that reports render errors with the component stack.',
          'Startup metrics, unhandled JavaScript errors and native crashes need no other code.',
        ],
        visual: {
          type: 'code',
          file: 'src/app/_layout.tsx',
          language: 'tsx',
          code: `Observe.configure({
  integrations: { "expo-router": true },
});

export default function RootLayout() {
  return (
    <ObserveRoot
      errorBoundaryFallback={({ error, resetError }) => (
        <ErrorFallback error={error} onRetry={resetError} />
      )}
    >
      <TabLayout />
    </ObserveRoot>
  );
}`,
        },
        files: [{ path: 'src/app/_layout.tsx', note: 'Observe.configure and ObserveRoot' }],
        links: [{ label: 'Observe on expo.dev', url: OBSERVE_URL }],
      },
      {
        title: 'App startup, on every launch',
        body: [
          'Observe measures every launch: cold launch time, time to first render (TTR), bundle load time, and time to interactive (TTI). TTI starts when a screen calls markInteractive().',
          'Each metric shows the median, P90 and P99. Filter by platform, environment and release (app version, native build or OTA update) to compare releases.',
        ],
        visual: { type: 'observe', panel: 'startup', caption: 'App startup, last 7 days' },
        files: [{ path: 'src/app/index.tsx', note: 'markInteractive() when the task list is ready' }],
        links: [{ label: 'App startup on expo.dev', url: OBSERVE_URL }],
      },
      {
        title: 'Every screen has its own timings',
        body: [
          'With the Expo Router integration, each navigation records cold TTR (the first render of a screen), warm TTR (a screen that was already rendered), and TTI.',
          'The route name is the route pattern, so screens with parameters group together. Find the slowest screen first.',
        ],
        visual: { type: 'observe', panel: 'routes', caption: 'Navigation, last 7 days' },
        files: [
          { path: 'src/app/index.tsx', note: 'useObserve().markInteractive() on the Tasks screen' },
          { path: 'src/app/done.tsx', note: 'The same on the Done screen' },
        ],
        links: [{ label: 'Navigation on expo.dev', url: OBSERVE_URL }],
      },
      {
        title: 'Custom events show what people do',
        body: [
          'Observe.logEvent records product events with attributes, for example `todo.added` with the new total.',
          'Each event keeps its session, so you can go from "who completed all tasks" to the full session of that person.',
        ],
        visual: { type: 'observe', panel: 'events', caption: 'Custom events, last 7 days' },
        files: [{ path: 'src/state/todos.ts', note: 'Observe.logEvent on add, complete, reopen and delete' }],
        links: [{ label: 'Events on expo.dev', url: OBSERVE_URL }],
      },
      {
        title: 'Errors, grouped and counted',
        body: [
          'Observe groups errors by fingerprint and counts events, users and sessions. It records unhandled JavaScript errors and native crashes automatically.',
          'Observe.reportError adds handled errors from catch blocks. Open a group on expo.dev to see the stack trace and the split by version, OS and device.',
        ],
        visual: { type: 'observe', panel: 'errors', caption: 'Error groups, last 7 days' },
        files: [{ path: 'src/app/admin.tsx', note: 'Observe.reportError for a handled error' }],
        links: [{ label: 'Errors on expo.dev', url: OBSERVE_URL }],
      },
      {
        title: 'One session, start to finish',
        body: [
          'A session timeline puts one person\'s launch metrics, screen timings, custom events and errors in time order.',
          'Open a session from an event or an error to see what happened just before it.',
        ],
        visual: { type: 'observe', panel: 'session', caption: 'One session from the last day' },
        links: [{ label: 'Observe on expo.dev', url: OBSERVE_URL }],
      },
      {
        title: 'Ask an agent about production',
        body: [
          'Coding agents can read the same data. The `eas observe:*` commands print JSON, and the Expo MCP server has read-only Observe tools for metrics, routes, events, sessions and errors.',
          'Try it live in Claude Code: "Which screen is slowest to become interactive this week, and what happened in the session with the slowest cold launch?"',
        ],
        visual: {
          type: 'code',
          file: 'Terminal',
          language: 'sh',
          code: `eas observe:metrics-summary --days 7 --json
eas observe:routes --days 7 --json
eas observe:events --days 7 --json
eas observe:errors --days 7 --json
eas observe:session <session-id> --json`,
        },
        links: [{ label: 'Observe for AI agents (docs)', url: 'https://docs.expo.dev/eas/observe/ai-agents/' }],
      },
    ],
    live: {
      intro: 'Observe data arrives a minute or two after the app sends it.',
      steps: [
        `Open [Observe on expo.dev](${OBSERVE_URL}) and walk through App startup, Navigation, Events and Errors.`,
        'To add data in front of the audience: install the preview build on a phone or a simulator and use the app.',
        'On the Admin tab, tap "Report a handled error", then "Send events now". The error group gets a new event in a minute or two.',
        'Open the session of that error to show the timeline.',
      ],
    },
    upkeep: {
      intro: 'Observe shows only recent data, so a schedule keeps it fresh. observe-traffic.yml runs at 02:00, 10:00 and 18:00 UTC.',
      steps: [
        'Three Agent Sessions use the preview build on three simulators (iPhone 17, iPhone Duo, iPhone 17 Pro). Each one does 8 to 14 random actions as a persona (planner, reviewer, tinkerer).',
        'At the end, each agent taps Admin → "Send events now". Observe sends events when the app goes to the background, and a simulator session can end before that.',
        'The report job comments a summary on the issue labeled demo:observe. The comment also holds the data snapshot that this guide shows.',
        'Start a run by hand: `eas workflow:run observe-traffic.yml --ref main` in apps/demo-app.',
        'Cost: up to 3 simulator sessions of 8 minutes per run, 3 runs a day. Change the cron schedule to lower it.',
      ],
      files: [
        { path: '.eas/workflows/observe-traffic.yml', note: 'The schedule, the three agents and their actions' },
        { path: 'scripts/demo/observe-report.mjs', note: 'Reads Observe with eas-cli and posts the summary and the snapshot' },
        { path: 'src/app/admin.tsx', note: 'The "Send events now" row' },
      ],
    },
  },
  // ── Release loop: verify → ship → Observe → fix → ship ──────────────────
  {
    id: 'rl-verify',
    app: 'demo-todo',
    title: 'Agents verify a PR, and it ships as an update',
    tagline:
      'Two Agent Sessions test a new feature on simulators. When both pass, the PR merges. The merge ships the app: an over-the-air update when the fingerprint matches the installed build, a new build when it does not.',
    services: ['Agent Sessions', 'Expo Simulators', 'EAS Workflows', 'EAS Update', 'EAS Build + fingerprint'],
    duration: 'About 25 minutes live',
    trigger: 'Add the agent-verify label to a PR',
    why: [
      'Developers write code faster than ever. Testing each change on a device is now the slow part.',
      'Agents test the PR the way a person would, on more than one simulator, with no test to write. This works for any native app.',
      'A passing PR ships at once. When only JavaScript changed, it ships as an update, so users get it on their next launch, with no store review.',
    ],
    sources: [{ label: 'demo:release-loop', kind: 'pr', head: 'demo/release-loop' }],
    steps: [
      {
        title: 'A PR adds a feature',
        body: [
          'This PR groups the Done tab by day: one section for each day, newest first.',
          'Nobody has tried it on a device yet.',
        ],
        visual: { type: 'pr' },
        files: [
          { path: 'src/app/done.tsx', note: 'dayKey() and the sections for each day' },
        ],
      },
      {
        title: 'Two agents test it on simulators',
        body: [
          'The agent-verify label starts the workflow. Each agent reads the diff, starts an Expo Simulator session, and uses the feature: it opens the Done tab, checks the day sections, and unchecks a task.',
          'One agent uses an iPhone, the other an iPhone Duo.',
        ],
        visual: {
          type: 'screenshots',
          on: 'pr',
          match: 'Agent verification',
          caption: 'Screenshots from the iPhone agent',
          mock: [
            { label: 'Screenshot 1', title: 'Done', rows: ['Today', 'Pay the rent', 'Yesterday', 'Book an oil change', 'Dec 15', 'Return library books'], highlight: [0, 2, 4] },
            { label: 'Screenshot 2', title: 'Tasks', rows: ['3 tasks to do', 'To do', ...TODO_ROWS], highlight: [4] },
          ],
        },
      },
      {
        title: 'Both pass, so the PR merges',
        body: [
          'Each agent posts a verdict, and one comment collects them. In this demo the PR has the auto-merge label, so a passing verdict merges it.',
        ],
        visual: {
          type: 'comment',
          on: 'pr',
          match: 'Agent verification',
          title: 'The verdict on the PR',
          mock: { author: 'expo', bot: true, body: '## ✅ Agent verification: PASS\n\n| Device | Verdict |\n| --- | --- |\n| iPhone | ✅ PASS |\n| iPhone Duo | ✅ PASS |' },
        },
        files: [{ path: '.eas/workflows/pr-verify.yml', note: 'The two agents, the report, and the merge job' }],
      },
      {
        title: 'The merge ships an update',
        body: [
          'A push to the release branch starts the ship workflow. The fingerprint job hashes the native code, and get-build looks for a build with the same fingerprint.',
          'A match means only JavaScript changed: the workflow publishes an update to the channel. The runtime version (the app version) must match too. No match means native code changed, so it makes a new build.',
        ],
        visual: {
          type: 'workflow',
          file: '.eas/workflows/release-loop-ship.yml',
          trigger: 'on.push: main-demo-release-loop',
          jobs: [
            { id: 'fingerprint', name: 'Fingerprint', kind: 'fingerprint' },
            { id: 'get_build', name: 'Find a build with the same fingerprint', kind: 'build', needs: ['fingerprint'] },
            { id: 'update', name: 'Publish an update (match)', kind: 'custom', needs: ['get_build'] },
            { id: 'build_ios', name: 'Make a new build (no match)', kind: 'build', needs: ['get_build'] },
            { id: 'try', name: 'A user tries the release', kind: 'agent', needs: ['update', 'build_ios'] },
            { id: 'report', name: 'Comment on the PR', kind: 'github', needs: ['try'] },
          ],
          runFrom: { on: 'pr', match: 'Released to the release-loop channel' },
        },
        files: [
          { path: '.eas/workflows/release-loop-ship.yml', note: 'Fingerprint, then update or build' },
          { path: 'app.config.ts', note: 'runtimeVersion: the appVersion policy' },
        ],
      },
    ],
    live: {
      intro: 'Open a PR into main-demo-release-loop with a visible change. The next flow needs a change that can fail for a user but not on the test simulators.',
      steps: [
        'Add the `agent-verify` and `auto-merge` labels to the PR.',
        'Follow the PR verify run on expo.dev. The verdict appears in about 10 minutes, and a pass merges the PR.',
        'Follow the release-loop ship run. An update takes a few minutes; a new build takes longer.',
      ],
    },
    upkeep: {
      intro: 'The weekly refresh resets main-demo-release-loop to main and opens this PR again, with the agent-verify and auto-merge labels.',
      steps: [
        'Refresh only this group: `eas workflow:run refresh-demos.yml --ref main -F demos=release-loop` in `apps/demo-app`.',
        'The PR text and the change are in `scripts/demo/scenarios.mjs` (scenario release-loop).',
        'The first run after a native change makes a new release-loop build, so it takes longer.',
      ],
      files: [{ path: 'scripts/demo/scenarios.mjs', note: 'The release-loop scenario' }],
    },
  },
  {
    id: 'rl-observe',
    app: 'demo-todo',
    title: 'Expo Observe catches what the tests missed',
    tagline:
      'A user in Germany tries the new version, and the Done tab shows an error. Expo Observe records the error, the session before it, and the user\'s feedback. A new error group starts a workflow that files the issue.',
    services: ['Expo Observe', 'EAS Workflows', 'EAS CLI'],
    duration: 'About 10 minutes live',
    trigger: 'A new error group in Expo Observe',
    why: [
      'No test catches everything. Some bugs show up only when real people use the app in ways nobody planned for.',
      'Expo Observe shows performance, errors and what users do, from the field. It finds a new error the first time it happens, with the session that led to it.',
      'A new error can start a workflow at once. The team gets an issue with the stack trace, the steps before the error, and what the user said, before anyone opens a dashboard.',
    ],
    sources: [
      { label: 'demo:release-loop', kind: 'pr', head: 'demo/release-loop' },
      { label: 'demo:release-loop', kind: 'issue' },
    ],
    steps: [
      {
        title: 'A user tries the new version',
        body: [
          'The app downloads the update when it starts. Admin shows the running update.',
          'This user is in Germany. The Done tab shows "Your completed tasks could not be shown." The code reads dates in the US format only, and German dates look like 19.12.2026.',
          'The agents in the last flow used US English simulators, so the change worked for them.',
        ],
        visual: {
          type: 'screenshots',
          on: 'pr',
          match: 'Released to the release-loop channel',
          caption: 'Screenshots from the user session',
          mock: [
            { label: 'Screenshot 1', title: 'Admin', rows: ['Channel: release-loop', 'Runtime version: 1.0.0', 'Running update: 01a2…'], highlight: [2] },
            { label: 'Screenshot 2', title: 'Done', rows: ['Completed', 'Your completed tasks could not be shown.', 'Clear history'], highlight: [1] },
          ],
        },
      },
      {
        title: 'Observe records the error and the feedback',
        body: [
          'An error boundary catches the error, so the app keeps running, and Expo Observe records it. Observe groups errors by fingerprint, and each update channel has its own environment.',
          'The user also sent feedback from the app. Feedback lands in Observe next to the error and the session.',
        ],
        visual: { type: 'observe', panel: 'errors', caption: 'Errors in Expo Observe' },
        links: [{ label: 'Errors in Expo Observe', url: `${OBSERVE_URL}/errors` }],
      },
      {
        title: 'The session that led to the error',
        body: [
          'Each session is a timeline: the launch, the update download, each screen, the custom events, and the error. It shows the exact steps before the error.',
        ],
        visual: { type: 'observe', panel: 'session', caption: 'The session with the error' },
      },
      {
        title: 'A new error group starts a workflow',
        body: [
          'The workflow trigger on.observe.new_error runs once for each new error group. This one listens to the release-loop environment.',
          'The event has no stack trace, so a job reads one occurrence, its session, and recent feedback with eas observe commands.',
        ],
        visual: {
          type: 'code',
          file: '.eas/workflows/observe-error.yml',
          language: 'yaml',
          code: "on:\n  observe:\n    new_error:\n      environments: [release-loop]\n\njobs:\n  issue:\n    steps:\n      - run: node scripts/demo/observe-error-context.mjs\n      - run: node .eas/agents/github.mjs observe-error-issue",
        },
        files: [
          { path: '.eas/workflows/observe-error.yml', note: 'The new_error trigger' },
          { path: 'scripts/demo/observe-error-context.mjs', note: 'Stack trace, session and feedback with eas observe' },
          { path: 'src/app/_layout.tsx', note: 'Observe environment = update channel' },
        ],
      },
      {
        title: 'The issue tells the whole story',
        body: [
          'The issue has the error, the stack trace, what the user did before it, and the user\'s feedback. A person or an agent can start from it.',
        ],
        visual: { type: 'issue' },
      },
    ],
    live: {
      intro: 'Use the app from the release-loop channel and make an error that Observe has not seen before.',
      steps: [
        'Start a simulator with the release-loop build and the launch arguments `-AppleLanguages (de) -AppleLocale de_DE`.',
        'Open the Done tab. The error message has the date of a completed task, so the error is a new group on a new day.',
        'In Admin, tap "Send events now". Observe starts observe-error.yml within a few minutes.',
      ],
    },
    upkeep: {
      intro: 'The user session in the ship workflow makes the error each week. The error message has the date of a completed task, which changes each day, so each refresh makes a new error group.',
      steps: [
        'Observe starts a workflow only for a new error group. The same message again does not start it.',
        'Test errors from the Admin tab are skipped.',
      ],
    },
  },
  {
    id: 'rl-fix',
    app: 'demo-todo',
    title: 'An agent fixes the error, and the fix ships as an update',
    tagline:
      'The workflow comments /agent on the issue. An Agent Session reads the error, the session and the feedback, and opens a fix PR. Agents verify it, it merges, and it ships as an update. A user session shows the fix running.',
    services: ['Agent Sessions', 'Expo sandboxes', 'Expo Simulators', 'EAS Update', 'EAS Workflows'],
    duration: 'About 25 minutes live',
    trigger: 'Comment /agent on the issue',
    why: [
      'Feedback comes from many places: errors, sessions, and what users say. An agent can read all of it together and start the fix.',
      'The fix goes through the same checks as any PR: agents test it on simulators before it merges.',
      'A fix that changes only JavaScript reaches users as an update, in minutes, without a store release.',
    ],
    sources: [
      { label: 'demo:release-loop', kind: 'issue' },
      { label: 'demo:release-loop', kind: 'pr', head: 'agent-session/' },
    ],
    steps: [
      {
        title: 'The workflow asks an agent to fix it',
        body: ['The issue gets an /agent comment. An Agent Session starts in an Expo sandbox from the release branch.'],
        visual: {
          type: 'comment',
          on: 'issue',
          match: 'An Agent Session is working',
          title: 'The workflow acknowledges the request',
          mock: { author: 'keith-kurak', body: '🤖 An Agent Session is working on this issue. Follow the run.' },
        },
        files: [{ path: '.eas/workflows/issue-to-pr.yml', note: 'Builds on the release branch for a release-loop issue' }],
      },
      {
        title: 'The agent opens a fix PR',
        body: ['The agent reads the stack trace and the steps before the error, finds the cause, and makes the smallest fix. A normal job opens the PR.'],
        visual: { type: 'pr' },
      },
      {
        title: 'Agents verify the fix, and it merges',
        body: ['The fix PR has the same labels, so two agents test it on simulators. A pass merges it.'],
        visual: {
          type: 'comment',
          on: 'pr',
          match: 'Agent verification',
          title: 'The verdict on the fix',
          mock: { author: 'expo', bot: true, body: '## ✅ Agent verification: PASS' },
        },
      },
      {
        title: 'The fix ships as an update',
        body: [
          'The fingerprint matches, so the fix ships as an update to the same channel. A user session in Germany starts the same build: it downloads the update at launch, and the Done tab shows the days.',
        ],
        visual: {
          type: 'screenshots',
          on: 'pr',
          match: 'Released to the release-loop channel',
          caption: 'Screenshots from the user session on the fixed update',
          mock: [{ label: 'Screenshot 1', title: 'Admin', rows: ['Channel: release-loop', 'Running update: 01a2…'], highlight: [1] }],
        },
      },
    ],
    live: {
      intro: 'Use the issue from the last flow.',
      steps: [
        'Comment `/agent` on the issue (observe-error.yml does this for you).',
        'The fix PR appears in about 10 minutes. Agents verify it, and a pass merges it.',
        'Follow the release-loop ship run. The comment on the fix PR shows the update running.',
      ],
    },
    upkeep: {
      intro: 'This flow has no refresh of its own: the error from the last flow starts it.',
      steps: ['If the agent opens no PR, comment `/agent` on the issue again.'],
    },
  },
];

export const getDemo = (id: string) => DEMOS.find((d) => d.id === id);

// A demo group is one story told by several flows in the same project. Each
// flow is still a demo of its own; the group page walks through all of them
// in order, with one overview and one "Run it live" for the whole story.
export type Group = {
  id: string;
  app: string;
  title: string;
  tagline: string;
  flows: string[];
  duration: string;
  trigger: string;
  live: { intro: string; steps: string[] };
  upkeep: Upkeep;
  why: string[];
  compare?: Compare;
};

export const GROUPS: Group[] = [
  {
    id: 'agent-pipeline',
    app: 'demo-todo',
    title: 'From issue to verified PR',
    tagline:
      'One /agent comment on an issue starts the whole story. An Agent Session writes the change and opens a PR. The PR then starts two more flows: agents test it on simulators, and a zero-token e2e smoke replays on a hosted simulator.',
    why: [
      'Each flow answers one question about a change. Who writes it? An agent, from the issue. Does it do what was asked? Agents test it on simulators. Did it break what worked? The e2e smoke.',
      'A person still decides. The reviewer gets a PR with screenshots, a verdict for each device, and a passing gate, before they read the code.',
      'Each step runs in EAS Workflows with limits that the team sets, and only people with write access can start it.',
    ],
    compare: VERIFY_VS_E2E,
    flows: ['issue-to-pr', 'pr-verify', 'e2e'],
    duration: 'About 20 minutes live',
    trigger: 'Comment /agent on an issue',
    live: {
      intro: 'One comment starts all three flows. Start it at the beginning of the talk, show the last run, then come back to the live one.',
      steps: [
        'Open a new issue that asks for a small, visible change in the app.',
        'Comment `/agent` (optionally with guidance, for example `/agent keep it small`).',
        'Follow the issue-to-pr run on expo.dev. The PR appears in about 5–10 minutes, with the `agent-verify` label.',
        'The PR starts pr-verify (the label) and e2e-pr (the new commits) at the same time. Follow both runs on expo.dev.',
        'Open a simulator session while pr-verify runs to watch the agents tap.',
        'The e2e comment appears in about 5 minutes, the verification comment in about 10.',
      ],
    },
    upkeep: {
      intro: 'One weekly refresh keeps all three flows fresh: it files the issue again and comments /agent. The agent PR then runs the other two flows.',
      steps: [
        'Refresh only this group: `eas workflow:run refresh-demos.yml --ref main -F demos=issue-to-pr` in apps/demo-app. All three results are on the PR in about 20 minutes.',
        'When the Tasks screen changes, record the e2e agent step again (see the e2e smoke flow).',
      ],
      files: [{ path: 'scripts/demo/scenarios.mjs', note: 'The issue text and the /agent comment' }],
    },
  },
  {
    id: 'release-loop',
    app: 'demo-todo',
    title: 'From PR to production and back',
    tagline:
      'A PR passes agent verification and ships as an over-the-air update. A user hits a bug that no test caught. Expo Observe catches the new error, an agent fixes it, and the fix ships the same way.',
    flows: ['rl-verify', 'rl-observe', 'rl-fix'],
    duration: 'About 60 minutes live, or show the last run',
    trigger: 'Add the agent-verify label to a PR',
    why: [
      'Developers are going faster, and testing is the bottleneck. Agent verification tests each PR on simulators, for any native app, with no test to write.',
      'Expo Observe shows how the app performs and what users do, and it detects a new error early, with the session that led to it.',
      'An agent reads the error, the session and the feedback together, and fixes it. The fix ships as an update when the native code did not change.',
    ],
    live: {
      intro: 'The whole loop takes about an hour. Start it before the talk, show the last run, then come back to the live one.',
      steps: [
        'Run `eas workflow:run refresh-demos.yml --ref main -F demos=release-loop` in `apps/demo-app`. It opens the PR with the labels.',
        'Follow PR verify, then the release-loop ship run on expo.dev.',
        'After the user session, Observe starts observe-error.yml, which files the issue and comments /agent.',
        'The fix PR is verified, merges, and ships. The comment on the fix PR shows the update running.',
      ],
    },
    upkeep: {
      intro: 'The weekly refresh resets main-demo-release-loop to main and opens the feature PR again. Everything after that runs by itself.',
      steps: [
        'Refresh only this group: `eas workflow:run refresh-demos.yml --ref main -F demos=release-loop` in `apps/demo-app`.',
        'If the chain stops, see which workflow failed on expo.dev: pr-verify, release-loop-ship, observe-error, or issue-to-pr.',
      ],
      files: [
        { path: '.eas/workflows/release-loop-ship.yml', note: 'Ship on merge' },
        { path: '.eas/workflows/observe-error.yml', note: 'New Observe error to issue' },
      ],
    },
  },
];

export const getGroup = (id: string) => GROUPS.find((g) => g.id === id);
export const groupOf = (demoId: string) => GROUPS.find((g) => g.flows.includes(demoId));
export const groupDemos = (group: Group) => group.flows.map((id) => getDemo(id)!).filter(Boolean);
