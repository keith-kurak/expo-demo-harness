// Dashboard-style panels with real Expo Observe data. The guide cannot read
// Observe itself, so observe-report.mjs (observe-traffic.yml) puts a data
// snapshot in its GitHub comment, and these panels draw it.
import { OBSERVE_URL } from '@/demos';
import { findObserveSnapshot, timeAgo, type Evidence, type ObserveSnapshot, type Stat } from '@/lib/github';

type Panel = 'startup' | 'routes' | 'events' | 'errors' | 'session';

export function ObservePanel({ panel, caption, evidence }: { panel: Panel; caption: string; evidence?: Evidence }) {
  const snapshot = findObserveSnapshot(evidence);
  if (!snapshot) {
    return (
      <figure className="visual">
        <div className="empty">
          No Observe data yet. Open <a href={OBSERVE_URL}>Observe on expo.dev</a>, or see &quot;Keep it evergreen&quot;.
        </div>
      </figure>
    );
  }
  return (
    <figure className="visual">
      <div className="obs-card">
        <div className="obs-head">
          <b>Expo Observe</b>
          <span className="obs-filter">{platforms(snapshot)}</span>
          <span className="obs-filter">{releases(snapshot)}</span>
          {snapshot.environment ? <span className="obs-filter">Environment: {snapshot.environment}</span> : null}
          <span className="obs-filter">Last {snapshot.days} days</span>
          <a className="push" href={OBSERVE_URL} target="_blank" rel="noreferrer">
            Open on expo.dev ↗
          </a>
        </div>
        <div className="obs-body">
          {panel === 'startup' ? <Startup s={snapshot} /> : null}
          {panel === 'routes' ? <Routes s={snapshot} /> : null}
          {panel === 'events' ? <Events s={snapshot} /> : null}
          {panel === 'errors' ? <Errors s={snapshot} /> : null}
          {panel === 'session' ? <Session s={snapshot} /> : null}
        </div>
      </div>
      <figcaption>
        <span className="badge badge-real">Real data</span> {caption} · {snapshot.users} users, {snapshot.eventCount} events ·
        snapshot {timeAgo(snapshot.at)}
      </figcaption>
    </figure>
  );
}

const PLATFORM: Record<string, string> = { IOS: 'iOS', ANDROID: 'Android', IPADOS: 'iPadOS', MACOS: 'macOS', TVOS: 'tvOS' };
const platforms = (s: ObserveSnapshot) => [...new Set(s.versions.map((v) => PLATFORM[v.platform] ?? v.platform))].join(' · ') || 'All platforms';
const releases = (s: ObserveSnapshot) =>
  s.versions.map((v) => `v${v.appVersion} (${v.builds.map((b) => b.number).join(', ')})`).join(' · ') || 'All releases';

export const duration = (v?: number) =>
  typeof v !== 'number' ? '—' : v < 0.01 ? `${(v * 1000).toFixed(1)} ms` : v < 1 ? `${Math.round(v * 1000)} ms` : `${v.toFixed(2)} s`;

// Targets from https://docs.expo.dev/eas/observe/reference/metrics/
const STARTUP: { key: string; name: string; note: string; target?: number }[] = [
  { key: 'cold_launch_time', name: 'Cold launch', note: 'Process start to app ready', target: 1.5 },
  { key: 'ttr', name: 'Time to first render', note: 'Native launch end to first render', target: 2 },
  { key: 'tti', name: 'Time to interactive', note: 'Until markInteractive()', target: 3 },
  { key: 'bundle_load_time', name: 'Bundle load', note: 'Load and run the JS bundle', target: 0.3 },
  { key: 'warm_launch_time', name: 'Warm launch', note: 'Back to the foreground', target: 0.5 },
];

function Startup({ s }: { s: ObserveSnapshot }) {
  const merged: Record<string, Stat> = {};
  for (const v of s.startup) for (const [k, stat] of Object.entries(v.metrics)) if (stat && !merged[k]) merged[k] = stat;
  return (
    <div className="obs-metrics">
      {STARTUP.map((m) => {
        const stat = merged[m.key];
        const over = stat && m.target !== undefined && stat.median > m.target;
        return (
          <div key={m.key} className={`obs-metric ${stat ? '' : 'obs-none'}`}>
            <div className="obs-name">{m.name}</div>
            <div className={`obs-value ${over ? 'obs-over' : ''}`}>{stat ? duration(stat.median) : 'No data'}</div>
            <div className="obs-sub">
              {stat ? (
                <>
                  median · P90 {duration(stat.p90)} · {stat.count} launches
                </>
              ) : (
                m.note
              )}
            </div>
            {m.target !== undefined ? <div className="obs-target">Target under {duration(m.target)}</div> : null}
          </div>
        );
      })}
    </div>
  );
}

function Routes({ s }: { s: ObserveSnapshot }) {
  if (!s.routes.length) return <p className="muted">No navigation data in this period.</p>;
  const cell = (st: Stat) =>
    st ? (
      <>
        {duration(st.median)} <span className="muted">· P90 {duration(st.p90)} · {st.count}</span>
      </>
    ) : (
      '—'
    );
  return (
    <div className="obs-table">
      <table>
        <thead>
          <tr>
            <th>Route</th>
            <th>Cold TTR</th>
            <th>Warm TTR</th>
            <th>TTI</th>
          </tr>
        </thead>
        <tbody>
          {s.routes.map((r) => (
            <tr key={`${r.route}-${r.platform}`}>
              <td>
                <code>{r.route}</code> <span className="muted">{PLATFORM[r.platform] ?? r.platform}</span>
              </td>
              <td>{cell(r.coldTtr)}</td>
              <td>{cell(r.warmTtr)}</td>
              <td>{cell(r.tti)}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <p className="obs-foot muted">Median · P90 · navigations</p>
    </div>
  );
}

function Events({ s }: { s: ObserveSnapshot }) {
  if (!s.events.length) return <p className="muted">No custom events in this period.</p>;
  const max = Math.max(...s.events.map((e) => e.count));
  return (
    <div className="obs-bars">
      {s.events.map((e) => (
        <div key={e.name} className="obs-bar-row">
          <code>{e.name}</code>
          <div className="obs-bar">
            <span style={{ width: `${Math.max(4, (e.count / max) * 100)}%` }} />
          </div>
          <span className="obs-count">{e.count}</span>
        </div>
      ))}
    </div>
  );
}

function Errors({ s }: { s: ObserveSnapshot }) {
  if (!s.errors.length) return <p className="muted">No errors in this period.</p>;
  return (
    <div className="obs-errors">
      {s.errors.map((e) => (
        <div key={`${e.type}-${e.message}`} className="obs-error">
          <div className="obs-error-title">
            <span className={`obs-sev ${e.fatal ? 'fatal' : ''}`}>{e.fatal ? 'Crash' : 'Handled'}</span>
            <span>
              <b>{e.type}</b>: {e.message}
            </span>
          </div>
          <div className="obs-error-stats">
            <span>
              <b>{e.count}</b> events
            </span>
            <span>
              <b>{e.users}</b> users
            </span>
            <span>
              <b>{e.sessions}</b> sessions
            </span>
            <span className="muted">
              first {timeAgo(e.firstSeen)} · last {timeAgo(e.lastSeen)}
            </span>
          </div>
        </div>
      ))}
    </div>
  );
}

const METRIC_NAME: Record<string, string> = {
  'expo.app_startup.cold_launch_time': 'Cold launch',
  'expo.app_startup.warm_launch_time': 'Warm launch',
  'expo.app_startup.tti': 'Time to interactive',
  'expo.app_startup.ttr': 'Time to first render',
  'expo.app_startup.bundle_load_time': 'Bundle load',
  'expo.navigation.cold_ttr': 'Screen render (cold)',
  'expo.navigation.warm_ttr': 'Screen render (warm)',
  'expo.navigation.tti': 'Screen interactive',
};

function Session({ s }: { s: ObserveSnapshot }) {
  const session = s.session;
  if (!session?.entries.length) return <p className="muted">No session in this period.</p>;
  const start = Date.parse(session.entries[0].t);
  const offset = (t: string) => {
    const sec = Math.max(0, Math.round((Date.parse(t) - start) / 1000));
    return `+${Math.floor(sec / 60)}:${String(sec % 60).padStart(2, '0')}`;
  };
  return (
    <div className="obs-session">
      <div className="obs-session-head">
        <span>{session.device}</span>
        <span>{session.os}</span>
        <span>v{session.appVersion}</span>
        <span className="muted">{timeAgo(session.entries[0].t)}</span>
      </div>
      <ol className="obs-timeline">
        {session.entries.map((e, i) => {
          const kind = e.severity === 'ERROR' || e.severity === 'FATAL' ? 'error' : e.source === 'log' ? 'event' : 'metric';
          const message = e.props.find((p) => p.startsWith('message='))?.slice(8);
          return (
            <li key={i} className={`obs-entry obs-k-${kind}`}>
              <span className="obs-time">{offset(e.t)}</span>
              <span className="obs-dot" />
              <span className="obs-what">
                {kind === 'metric' ? (
                  <>
                    {METRIC_NAME[e.name] ?? e.name} <b>{duration(e.value)}</b>
                    {e.url ? <code>{e.url}</code> : null}
                  </>
                ) : kind === 'error' ? (
                  <>
                    <b>{e.name}</b>: {message ?? ''}
                  </>
                ) : (
                  <>
                    <code>{e.name}</code>
                    {e.props.length ? <span className="muted"> {e.props.join(' · ')}</span> : null}
                  </>
                )}
              </span>
            </li>
          );
        })}
      </ol>
    </div>
  );
}
