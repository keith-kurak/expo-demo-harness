<img src="assets/icon.svg" width="64" height="64" alt="">

# Expo demo harness

Demos of Expo services that you can show **"in arrears"**: a finished run with all its evidence (issues, PRs, comments, workflow runs, simulator sessions), plus the steps to start the same run live.

- **Guide:** https://expo-demo-harness-guide.expo.app walks through each demo step by step, with the real evidence from the last run.
- **Health:** the [Demo health](../../issues?q=label%3Ademo-health) issue says if the demos still work.

## Demos

| Demo | Trigger | Workflow | Evidence label |
| --- | --- | --- | --- |
| Visual review with Expo Explore | `/explore` comment on a PR | [explore.yml](apps/demo-app/.eas/workflows/explore.yml) | `demo:explore` (PR) |
| Issue to PR with an Agent Session | `/agent` comment on an issue | [issue-to-pr.yml](apps/demo-app/.eas/workflows/issue-to-pr.yml) | `demo:issue-to-pr` (issue + PR) |
| Agents verify a PR on simulators | `agent-verify` label or `/verify` comment | [pr-verify.yml](apps/demo-app/.eas/workflows/pr-verify.yml) | `demo:issue-to-pr` (PR) |
| Zero-token e2e smoke on every PR | PR opened or pushed | [e2e-pr.yml](apps/demo-app/.eas/workflows/e2e-pr.yml) | `demo:issue-to-pr` (PR) |
| Expo Observe: how the app performs for real users | the Observe tab on expo.dev (data from a schedule, 3× a day) | [observe-traffic.yml](apps/demo-app/.eas/workflows/observe-traffic.yml) | `demo:observe` (issue) |
| Agents verify a PR, and it ships as an update | `agent-verify` + `auto-merge` labels on a PR into `main-demo-release-loop` | [pr-verify.yml](apps/demo-app/.eas/workflows/pr-verify.yml), [release-loop-ship.yml](apps/demo-app/.eas/workflows/release-loop-ship.yml) | `demo:release-loop` (PR from `demo/release-loop-*`) |
| Expo Observe catches what the tests missed | a new error group in the `release-loop` Observe environment | [observe-error.yml](apps/demo-app/.eas/workflows/observe-error.yml) | `demo:release-loop` (issue) |
| An agent fixes the error, and the fix ships as an update | `/agent` on that issue | [issue-to-pr.yml](apps/demo-app/.eas/workflows/issue-to-pr.yml), [release-loop-ship.yml](apps/demo-app/.eas/workflows/release-loop-ship.yml) | `demo:release-loop` (issue + PR from `agent-session/*`) |

Two **demo groups** tell a story with several flows. The guide shows each group as one walkthrough, and each flow on its own.

- **From issue to verified PR** (issue to PR, agent verification, e2e smoke): one `/agent` comment starts all three flows.
- **From PR to production and back** (the last three rows, the "release loop"): a PR passes agent verification and merges (`auto-merge` label). The merge ships to the `release-loop` channel: an update when the fingerprint and the runtime version match the installed build, otherwise a new build. A user session hits a bug that the agents did not try. Expo Observe sees a new error group, `observe-error.yml` files an issue with the stack trace, the session and user feedback, and comments `/agent`. The fix is verified, merges and ships the same way.

**Apps.** Each demo runs against an app (`APPS` in `apps/guide/src/demos.ts`). For now all demos share `apps/demo-app`. Demos in one app stay apart on GitHub by their `demo:*` labels. The release loop also has its own base branch (`main-demo-release-loop`), update channel and Observe environment (`release-loop`); the e2e smoke runs only on PRs into `main`.

The Explore and issue-to-PR demos are adapted from [expo-explore-eas-workflow-demo](https://github.com/keith-kurak/expo-explore-eas-workflow-demo) and [workshop-dryrun-todo](https://github.com/keith-kurak/workshop-dryrun-todo).

## Keeping the evidence fresh

Job logs and simulator recordings expire, so the evidence must be recent.

- **[refresh-demos.yml](apps/demo-app/.eas/workflows/refresh-demos.yml)** runs every Monday. It closes last week's demo issues and PRs (label `demo-run`), deletes their branches, then starts each demo again: it opens the demo PR and comments `/explore`, and files the demo issue and comments `/agent`. That chain also starts PR verify and the e2e smoke. The scenarios are in [scenarios.mjs](apps/demo-app/scripts/demo/scenarios.mjs).
- **[health-check.yml](apps/demo-app/.eas/workflows/health-check.yml)** runs every day. It checks the GitHub token, the Expo token, Expo Simulators access, the Agent Sessions (Claude Code) connection, and the age and result of each demo's evidence. It updates the [Demo health](../../issues?q=label%3Ademo-health) issue and comments there only when the status changes. The run fails when a check fails.

The schedules keep the evidence recent, so you can usually present without a refresh. To get a newer run on demand (a full refresh takes about 20 minutes):

```bash
cd apps/demo-app
eas workflow:run refresh-demos.yml --ref main -F demos=all     # or: -F demos=explore, -F demos=cleanup
eas workflow:run observe-traffic.yml --ref main
eas workflow:run health-check.yml --ref main
```

Pass `--ref main`. Without it, `eas workflow:run` uploads your local folder, and the run has no GitHub context.

## Layout

```
apps/demo-app/   The app the demos run against (Expo project @keithco/expo-demo-harness).
                 The Expo GitHub connection uses this folder as its base directory.
  .eas/workflows/  All demo workflows, the refresh and the health check
  .eas/agents/     Helper scripts the workflows call
  scripts/demo/    Refresh, health and Observe report scripts, and the demo scenarios
  e2e/             The e2e smoke suite and its recorded agent step
apps/guide/      The guide web app (Expo Router, web only; @keithco/expo-demo-harness-guide on EAS Hosting)
```

## Setup (already done for this repository)

1. The Expo project `@keithco/expo-demo-harness` is connected to this repository, base directory `apps/demo-app`.
2. Account-level EAS environment variables (preview): `GITHUB_TOKEN` (contents, issues, pull requests: write on this repository).
3. Project variables: `APP_VARIANT` in development, preview, production and `explore`. The `explore` environment has no secret variables, because Explore cannot repack a build that uses them.
4. The account has Expo Simulators access and a Claude Code connection for Agent Sessions.
5. Explore reports deploy to the existing Expo Hosting project `@keithco/explore-eas-workflow-demo-explore` (see `.expo-explore/config.yaml`). The report links use the `explore-demo-reports--*.expo.app` domain.

## Deploy the guide

```bash
cd apps/guide
npx expo export -p web && eas deploy --prod
```

The guide reads the newest evidence from the public GitHub API in the browser (no token, 60 requests an hour per viewer, cached for 5 minutes).

The guide cannot read Expo Observe. `observe-report.mjs` puts a base64 JSON snapshot of the Observe data in an HTML comment in its GitHub comment, and the Observe panels in the guide draw it. To post a snapshot by hand: `GITHUB_TOKEN=$(gh auth token) node scripts/demo/observe-report.mjs` in `apps/demo-app` (`OBSERVE_REPORT_DRY_RUN=1` prints it and posts nothing).

Step text in the guide is for the audience. It describes the product, not how the harness makes the run. Put harness notes in the `upkeep` of a demo: the guide shows them on the "Keep it evergreen" page after "Run it live", and on `/evergreen`.

## Add a demo

1. Add the workflow to `apps/demo-app/.eas/workflows/`.
2. If the demo needs a fresh issue or PR each week, add a scenario with a `demo:<id>` label to `scripts/demo/scenarios.mjs`.
3. Add an evidence check to `scripts/demo/health.mjs`.
4. Add the walkthrough to `apps/guide/src/demos.ts`, with its `app`, `sources` that point at the label (`head` narrows PRs by branch), a `why`, and an `upkeep` section. To tell one story with several flows, add a group to `GROUPS`. A group uses one app.
