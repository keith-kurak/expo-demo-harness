import { Markdown } from '@/components/markdown';
import { useHealth } from '@/lib/github';

const TEXT = { ok: 'Demos healthy', warn: 'Demos need a refresh', fail: 'Demos broken', unknown: 'Health unknown' };

export function HealthPill() {
  const health = useHealth();
  return (
    <a className={`pill pill-${health.status}`} href={health.url ?? '#'} target="_blank" rel="noreferrer" title={health.updated ? `Checked ${health.updated} UTC` : undefined}>
      <span className="dot" /> {TEXT[health.status]}
    </a>
  );
}

export function HealthDetails() {
  const health = useHealth();
  if (!health.body) return <p className="muted">The daily health check has not run yet.</p>;
  return <Markdown source={health.body} className="health-body" />;
}
