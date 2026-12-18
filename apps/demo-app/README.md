# Agentic Workflows + Expo Simulators

A demo of agentic workflows on EAS. [EAS Workflows](https://docs.expo.dev/eas/workflows/get-started/) hand work to coding agents, the agents drive the app on [Expo Simulators](https://docs.expo.dev/eas/simulators/) in the cloud, and every step leaves a verdict and screenshots on GitHub.

## Feature/Bug Agentic Workflow

1. **A tester reports a bug or feature.** They take a screenshot in the [TestFlight](https://docs.expo.dev/submit/testflight/) build, write a short description, and tap Submit.
2. **An agent files the issue.** App Store Connect [fires](https://docs.expo.dev/eas/workflows/syntax/) an [EAS Workflow](https://docs.expo.dev/eas/workflows/get-started/). An agent reads the description and the screenshot, decides whether it is a bug or a feature request, and opens a GitHub issue with reproduction steps.
3. **An agent reproduces it on an Expo Simulator.** A second workflow boots an [Expo Simulator](https://docs.expo.dev/eas/simulators/) with the right build, follows the reproduction steps, and takes screenshots as it goes. It posts a verdict on the issue: replicated or not.
4. **An agent fixes it.** If confirmed, the agent makes the fix or enhancement, and opens a pull request.
5. **Two agents verify the fix.** One reviews the diff. The other runs the PR's app on a fresh Expo Simulator and taps through the change. The verdict and the [evidence](https://github.com/jacobhammerle/eas-simulator-evidence) land on the PR.
6. **You merge.** A [fingerprint](https://docs.expo.dev/eas/workflows/pre-packaged-jobs/#fingerprint) check decides what ships: an [over-the-air update](https://docs.expo.dev/eas-update/introduction/) when only JavaScript changed, or a [new build](https://docs.expo.dev/build/introduction/) [submitted to TestFlight](https://docs.expo.dev/submit/testflight/) when native code changed.

<br>

```mermaid
flowchart LR
    A[TestFlight feedback] --> B[GitHub issue]
    B --> C[Reproduced on an Expo Simulator]
    C --> D[Fix PR]
    D --> E[Verified on an Expo Simulator]
    E --> F[Merge and ship]
```

## Observe Error Agentic Workflow

The same loop with [Expo Observe](https://docs.expo.dev/eas/observe/) as the reporter. No tester has to notice anything: the first time a release build reports a new error, the workflow starts.

1. **The app reports an error.** [expo-observe](https://docs.expo.dev/eas/observe/errors/) records unhandled JavaScript errors and native crashes on its own. The root error boundary in [_layout.tsx](src/app/_layout.tsx) adds render errors with their component stack, and `Observe.reportError` adds the errors the app recovers from. Builds upload source maps, so stack traces name files and lines.
2. **Observe fires the workflow.** A new error group [starts](https://docs.expo.dev/eas/workflows/syntax/#onobservenew_error) [observe-error.yml](.eas/workflows/observe-error.yml) once. Repeats of the same error do not.
3. **An agent files the issue.** The job pulls the error group, its recent occurrences with stack traces, and the session timeline that led to the newest one, with [`eas observe:errors`](https://docs.expo.dev/eas/observe/eas-cli/) and `eas observe:session`. An agent maps the stack trace to a screen, writes a cause hypothesis and reproduction steps, and opens a GitHub issue. The same fingerprint seen again is added to the open issue instead.
4. **Reproduce, fix, verify, merge.** From here the issue takes the same path as a TestFlight report: reproduced on an Expo Simulator, fixed in a PR, verified on a second simulator, and shipped over the air or in a new build.

The TestFlight and Observe intakes share one wrapper, [intake.sh](scripts/agent/intake.sh), and one library, [intake-lib.mjs](scripts/agent/intake-lib.mjs), for the agent triage, the duplicate check, the issue, and the dispatch. Each reporter adds only its fetch, its facts, and its prompt: [intake-observe.mjs](scripts/agent/intake-observe.mjs) and [observe-triage-prompt.md](.eas/observe-triage-prompt.md). A third reporter is one more pair of files.

To watch it run, open the Admin tab of a release build and use the Expo Observe section: report a handled error, or throw an unhandled one. Both carry a marker the intake recognizes, so the issue is filed with the full triage and the fix is skipped.

<br>

```mermaid
flowchart LR
    A[Error in the field] --> B[Expo Observe: new error group]
    B --> C[GitHub issue with stack trace and session]
    C --> D[Reproduced on an Expo Simulator]
    D --> E[Fix PR]
    E --> F[Verified on an Expo Simulator]
    F --> G[Merge and ship]
```

## Comment-driven Agentic Helpers

Mention the bot on a pull request or an issue and a GitHub Action routes the comment to an [EAS Workflow](https://docs.expo.dev/eas/workflows/get-started/). Every helper runs on an [Expo Simulator](https://docs.expo.dev/eas/simulators/). The mention is yours to pick: it is the `botHandle` field in [package.json](package.json), `@expo-bot` by default, and every message and branch name follows it.

1. **`@your-bot`** or **`@your-bot review [guidance]`** on a PR. One agent reviews the diff, a second runs the PR's app on an Expo Simulator and taps through the change. The verdict and screenshots land on the PR. Opening a pull request runs this mode by itself ([expo-bot-pr-opened.yml](.github/workflows/expo-bot-pr-opened.yml)); drafts wait until they are marked ready, and the bot's own fix PRs are skipped because the issue flow already verifies them.
2. **`@your-bot <instruction>`** on a PR. An agent applies the change, pushes to the PR branch, then an agent verifies the result on an Expo Simulator.
3. **`@your-bot preview [minutes] [ios or android] [device]`** on a PR. Boots an Expo Simulator running the PR's app and posts a browser link, so anyone can drive it. Words in any order, for example `@your-bot preview iPhone 16 Pro`.
4. **`@your-bot [guidance]`** on an issue. Starts the loop above: reproduce on an Expo Simulator, fix, verify. Guidance such as missing repro steps goes to the replication agent.

The modes are small shell scripts in [scripts/agent/](scripts/agent/), one per helper, and the agent prompts are Markdown files in [.eas/](.eas/). Add a mode, drop one, or rewrite what an agent is asked to check.

<br>

```mermaid
flowchart LR
    A["@your-bot comment"] --> B[GitHub Action]
    B --> C[Review + verify on an Expo Simulator]
    B --> D[Apply the change, then verify on an Expo Simulator]
    B --> E[Live preview in the browser, streamed from an Expo Simulator]
    B --> F[Issue: reproduce on an Expo Simulator, fix, verify on an Expo Simulator]
```

## Agentic QA Swarm

One command tests the whole app at once. Five agents each get their own [Expo Simulator](https://docs.expo.dev/eas/simulators/) in the cloud and one short flow to check, so a full pass takes as long as the slowest lane instead of five flows in a row. Every verdict comes with screenshots.

```bash
eas workflow:run qa-swarm.yml -F pr_number=<n>
```

1. **A fingerprint picks the builds.** A [fingerprint](https://docs.expo.dev/eas/workflows/pre-packaged-jobs/#fingerprint) check finds a preview build per platform whose native code matches this checkout, or builds one when native code changed.
2. **The current JavaScript goes in.** A found build still carries the JavaScript it was built with, so a [repack](https://docs.expo.dev/eas/workflows/pre-packaged-jobs/#repack) swaps in this checkout's. No update channel is touched, so a run on a PR never changes what `preview` testers see.
3. **Five lanes run at the same time.** Three iOS simulators and two Android emulators boot, each driven by a headless coding agent with one flow: toggle a task on the Tasks tab, add a task, or complete one and clear history on the Done tab. The agent reads the accessibility tree, taps through the flow, screenshots each step, and writes a verdict. A lane's job status is its verdict. This example spins up 5 at once but you could easily spin up 50 at once if you would like.
4. **One report stitches the swarm together.** Lane verdicts, timings (parallel against serial), device minutes, and the [evidence](https://github.com/jacobhammerle/eas-simulator-evidence) sites land on the run's report page, and as one PR comment with thumbnails when you pass a PR number.

The flows are short Markdown files in [.eas/qa-flows/](.eas/qa-flows/), one per lane, and a `<flow>.<platform>.md` file overrides one platform. Add a lane by adding a flow and a job in [qa-swarm.yml](.eas/workflows/qa-swarm.yml). The Admin tab is left out on purpose: switching channels there would reload the app out from under the agent.

<br>

```mermaid
flowchart LR
    A[eas workflow:run qa-swarm.yml] --> B[Fingerprint-matched builds, repacked with this JS]
    B --> C[iOS: Tasks]
    B --> D[iOS: Add]
    B --> E[iOS: Done]
    B --> F[Android: Tasks]
    B --> G[Android: Add]
    C --> H[One report: verdicts, timings, screenshots]
    D --> H
    E --> H
    F --> H
    G --> H
```

## Try it on your own project

See [SETUP.md](SETUP.md). To run the app itself:

```bash
npm install
npx expo run:ios
```
