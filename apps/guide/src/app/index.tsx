import { Link } from 'expo-router';

import { DemoCard } from '@/components/demo-card';
import { DEMOS, GROUPS, groupDemos, groupOf } from '@/demos';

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
            <div className="group-grid">
              {groupDemos(group).map((demo, i) => (
                <DemoCard key={demo.id} demo={demo} step={i + 1} />
              ))}
            </div>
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
