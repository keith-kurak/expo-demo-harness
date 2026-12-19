# Demo Todo (apps/demo-app)

The app that the Expo demos run against. It lives in a monorepo: the repository root has the guide web app in `apps/guide` too.

Read the versioned docs at https://docs.expo.dev/versions/v58.0.0/ before writing Expo code.

- The app is three Expo Router screens under `src/app/` (`index.tsx` Tasks, `done.tsx` Done, `admin.tsx` Admin) on native tabs from `@expo/ui`. State lives in `src/state/todos.ts`; launch data and demo presets in `src/state/seed.ts`.
- Before you finish a change, run `npm run typecheck` and `npm run lint` in this folder.
- The point of the app is the automation: EAS Workflows in `.eas/workflows/` (Expo Explore, issue to PR, PR verify, e2e smoke, Observe traffic, the release loop: ship on merge and Observe error to issue, the weekly demo refresh and the daily health check). Agent prompts are inline in the YAML (EAS caps a workflow file at 16 KiB). Keep prompts in step with the UI text in `src/`.
- `scripts/demo/` holds the refresh, health and Observe report scripts. `scripts/demo/scenarios.mjs` has the text of the demo issue and the demo PR change: keep it in step with `src/`.
- The e2e smoke replays a recorded agent step from `e2e/.e2e/cache`. When you change the Tasks screen, record it again: `E2E_IOS_BUILD_ID=<preview build id> npm --prefix e2e run test:eas`, then commit the cache.
- The release loop demo works on its own branch, `main-demo-release-loop`, and its own update channel and Observe environment, `release-loop`. The refresh resets that branch to main each week. Do not change it by hand.
