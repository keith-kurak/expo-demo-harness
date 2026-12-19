import { Link } from 'expo-router';
import Head from 'expo-router/head';

import { HealthDetails } from '@/components/health';
import { DEMOS, fileUrl, GROUPS, groupOf } from '@/demos';

// Presenter notes: how the evidence of each demo stays fresh. Nothing here is
// for the audience.
export default function Evergreen() {
  const walkthroughs = [
    ...GROUPS.map((g) => ({ href: `/group/${g.id}`, title: g.title })),
    ...DEMOS.filter((d) => !groupOf(d.id)).map((d) => ({ href: `/demo/${d.id}`, title: d.title })),
  ];
  return (
    <div className="page">
      <Head>
        <title>Keep the demos evergreen · Expo demo harness</title>
      </Head>
      <Link href="/" className="back">
        ← All demos
      </Link>
      <section className="hero">
        <h1>Keep the demos evergreen</h1>
        <p>
          Workflow logs and Observe data expire, so schedules run each demo again and a daily check reports what is
          broken. These notes are for the presenter.
        </p>
      </section>

      <section className="panel">
        <h2>Schedules</h2>
        <ul>
          <li>
            <a href={fileUrl('.eas/workflows/refresh-demos.yml')} target="_blank" rel="noreferrer">
              <b>refresh-demos.yml</b>
            </a>{' '}
            runs every Monday at 11:00 UTC. It closes last week&apos;s demo issues and PRs (label <code>demo-run</code>)
            and starts each demo again with the same comment a presenter would type.
          </li>
          <li>
            <a href={fileUrl('.eas/workflows/observe-traffic.yml')} target="_blank" rel="noreferrer">
              <b>observe-traffic.yml</b>
            </a>{' '}
            runs at 02:00, 10:00 and 18:00 UTC. Three Agent Sessions use the app on simulators, so Expo Observe always has
            recent data.
          </li>
          <li>
            The release loop runs by itself after the refresh opens its PR:{' '}
            <a href={fileUrl('.eas/workflows/release-loop-ship.yml')} target="_blank" rel="noreferrer">
              <b>release-loop-ship.yml</b>
            </a>{' '}
            on each merge into <code>main-demo-release-loop</code>, and{' '}
            <a href={fileUrl('.eas/workflows/observe-error.yml')} target="_blank" rel="noreferrer">
              <b>observe-error.yml</b>
            </a>{' '}
            when Expo Observe sees a new error group in the <code>release-loop</code> environment.
          </li>
          <li>
            <a href={fileUrl('.eas/workflows/health-check.yml')} target="_blank" rel="noreferrer">
              <b>health-check.yml</b>
            </a>{' '}
            runs every day at 12:00 UTC. It checks the GitHub token, the Expo token, Expo Simulators access, the Agent
            Sessions connection, and the age of each demo&apos;s evidence.
          </li>
        </ul>
        <h2>Refresh on demand (optional)</h2>
        <p className="muted">
          The schedules above keep the evidence recent, so you can usually present with what is there. Check the health
          status below. Refresh by hand only when you want a newer run, or when the health check reports a problem. A
          full refresh takes about 20 minutes.
        </p>
        <ul>
          <li>
            Refresh everything: <code>eas workflow:run refresh-demos.yml --ref main</code> in{' '}
            <code>apps/demo-app</code>.
          </li>
          <li>
            Refresh one demo: add <code>-F demos=explore</code>, <code>-F demos=issue-to-pr</code> or{' '}
            <code>-F demos=release-loop</code>.
          </li>
          <li>
            Fresh Observe data: <code>eas workflow:run observe-traffic.yml --ref main</code>.
          </li>
        </ul>
        <h2>Per demo</h2>
        <ul>
          {walkthroughs.map((w) => (
            <li key={w.href}>
              <Link href={w.href} className="link">{w.title}</Link> · see its &quot;Keep it evergreen&quot; page
            </li>
          ))}
        </ul>
      </section>

      <section className="panel" style={{ marginTop: 16 }}>
        <h2>Health</h2>
        <HealthDetails />
      </section>
    </div>
  );
}
