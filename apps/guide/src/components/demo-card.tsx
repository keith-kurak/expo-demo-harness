import { Link } from 'expo-router';

import { type Demo } from '@/demos';

// A card that links to one demo. `step` numbers it inside a group.
export function DemoCard({ demo, step }: { demo: Demo; step?: number }) {
  return (
    <Link href={`/demo/${demo.id}`} className={`card ${demo.status === 'planned' ? 'planned' : ''}`}>
      <div className="card-top">
        <span className="trigger">{step ? `Flow ${step} · ` : ''}{demo.trigger}</span>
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
