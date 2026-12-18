import { Link } from 'expo-router';

import { HealthDetails } from '@/components/health';
import { DEMOS } from '@/demos';

export default function Home() {
  return (
    <div className="page">
      <section className="hero">
        <h1>Show Expo services with runs that already finished</h1>
        <p>
          Each demo below walks through a real run from the last weekly refresh: the issue or PR, the workflow, the
          simulators, and the result on GitHub. Start a live run at the beginning of a talk, show the finished one, then
          come back to the live one.
        </p>
      </section>

      <section className="grid">
        {DEMOS.map((demo) => (
          <Link key={demo.id} href={`/demo/${demo.id}`} className={`card ${demo.status === 'planned' ? 'planned' : ''}`}>
            <div className="card-top">
              <span className="trigger">{demo.trigger}</span>
              {demo.status === 'planned' ? <span className="badge badge-mock">Planned</span> : null}
            </div>
            <h2>{demo.title}</h2>
            <p>{demo.tagline}</p>
            <div className="chips">
              {demo.services.map((s) => (
                <span key={s} className="chip">
                  {s}
                </span>
              ))}
            </div>
          </Link>
        ))}
      </section>

      <section className="panel">
        <h2>How the evidence stays fresh</h2>
        <ul>
          <li>
            <b>refresh-demos.yml</b> runs every Monday. It closes last week&apos;s demo issues and PRs (label{' '}
            <code>demo-run</code>) and starts each demo again with the same comment a presenter would type.
          </li>
          <li>
            <b>health-check.yml</b> runs every day. It checks the GitHub token, the Expo token, Expo Simulators access,
            the Agent Sessions connection, and the age of each demo&apos;s evidence.
          </li>
          <li>
            Before a talk, refresh by hand: <code>eas workflow:run refresh-demos.yml --ref main</code> in{' '}
            <code>apps/demo-app</code>.
          </li>
        </ul>
        <HealthDetails />
      </section>
    </div>
  );
}
