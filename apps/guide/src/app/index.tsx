import { Link } from 'expo-router';

import { DEMOS, GROUPS, groupDemos, groupOf, type Demo } from '@/demos';

export default function Home() {
  return (
    <div className="page">
      <section className="hero">
        <h1>Show Expo services with runs that already finished</h1>
        <p>
          Each demo walks through a real run that already finished: the issue or PR, the workflow, the simulators, and
          the result. Start a live run at the beginning of a talk, show the finished one, then come back to the live
          one.
        </p>
      </section>

      <section className="grid">
        {GROUPS.map((group) => (
          <div key={group.id} className="card group-card">
            <div className="card-top">
              <span className="trigger">{group.trigger}</span>
              <span className="badge badge-mock">Demo group</span>
            </div>
            <Link href={`/group/${group.id}`} className="group-title">
              <h2>{group.title} →</h2>
            </Link>
            <p>{group.tagline}</p>
            <ol className="group-flows">
              {groupDemos(group).map((demo) => (
                <li key={demo.id}>
                  <Link href={`/demo/${demo.id}`} className="link">{demo.title}</Link>
                  <span className="muted"> · {demo.trigger}</span>
                </li>
              ))}
            </ol>
          </div>
        ))}
        {DEMOS.filter((d) => !groupOf(d.id)).map((demo) => (
          <DemoCard key={demo.id} demo={demo} />
        ))}
      </section>

      <p className="muted small">
        Presenter notes: <Link href="/evergreen" className="link">keep the demos evergreen</Link>.
      </p>
    </div>
  );
}

function DemoCard({ demo }: { demo: Demo }) {
  return (
    <Link href={`/demo/${demo.id}`} className={`card ${demo.status === 'planned' ? 'planned' : ''}`}>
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
  );
}
