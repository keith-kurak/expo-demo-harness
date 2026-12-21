// Screen-share mode: Caret presents one step as if on a video call. The step's
// stylized visual plays inside a shared browser window, a cursor points at and
// clicks its parts, and the captions and the action log sit under the call.
// The narration is the step's own text, so every step works with no extra data.
import { useEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react';

import { StepVisual } from '@/components/visuals';
import { EXPO_PROJECT, fileUrl, OBSERVE_URL, REPO, type Step, type Visual } from '@/demos';
import { findComment, type Evidence } from '@/lib/github';

const WORDS_PER_SEC = 2.8; // about 170 words a minute
const LEAD = 700; // ms before Caret starts a sentence
const TAIL = 900; // ms of pause after a sentence
const MOVE = 750; // ms for the cursor to reach its target before it clicks
const TICK = 100;

type Target = {
  kind: 'click' | 'point';
  find: (root: HTMLElement) => Element | null;
  label: (el: Element | null) => string;
};

type Beat = { say: string; words: string[]; start: number; end: number };
type Cue = { beat: number; at: number; target: Target };

const text = (el: Element | null | undefined, sel?: string) =>
  ((sel ? el?.querySelector(sel) : el)?.textContent ?? '').replace(/\s+/g, ' ').trim();
const clip = (s: string, n = 48) => (s.length > n ? `${s.slice(0, n - 1)}…` : s);
const nth = (sel: string, i = 0) => (root: HTMLElement) => root.querySelectorAll(sel)[i] ?? null;

// Step text uses `code` and [label](url). Captions show plain text.
const plain = (s: string) => s.replace(/\[([^\]]+)\]\([^)]+\)/g, '$1').replace(/`([^`]+)`/g, '$1');

function targetsFor(visual: Visual, evidence?: Evidence): Target[] {
  switch (visual.type) {
    case 'issue':
      return [
        { kind: 'click', find: nth('.gh-title a'), label: () => (evidence?.issue ? `Opened issue #${evidence.issue.number}` : 'Opened the issue') },
        { kind: 'point', find: nth('.gh-body'), label: () => 'Read the issue description' },
      ];
    case 'pr':
      return [
        { kind: 'click', find: nth('.gh-title a'), label: () => (evidence?.pr ? `Opened pull request #${evidence.pr.number}` : 'Opened the pull request') },
        { kind: 'click', find: nth('.diffstat a'), label: (el) => `Clicked ${text(el) || 'Files changed'}` },
        { kind: 'point', find: nth('.gh-body'), label: () => 'Read the PR description' },
      ];
    case 'comment':
      return [
        { kind: 'click', find: nth('.comment-head'), label: (el) => `Opened the comment from ${text(el, 'b') || 'the workflow'}` },
        { kind: 'point', find: nth('.gh-body'), label: () => 'Read the comment' },
      ];
    case 'workflow':
      return [
        { kind: 'click', find: nth('.wf-head a'), label: () => `Opened ${visual.file.split('/').pop()}` },
        ...visual.jobs.map(
          (_, i): Target => ({ kind: 'point', find: nth('.wf-job', i), label: (el) => `Pointed at the job “${text(el, '.wf-name')}”` }),
        ),
      ];
    case 'phones':
    case 'screenshots':
    case 'explore': {
      const count = visual.type === 'phones' ? visual.phones.length : visual.type === 'screenshots' ? visual.mock.length : visual.fallback.length;
      return Array.from({ length: Math.min(count, 4) }, (_, i): Target => ({
        kind: 'point',
        find: nth('.phone-wrap', i),
        label: (el) => `Looked at ${text(el, '.phone-label') || `screen ${i + 1}`}`,
      }));
    }
    case 'observe':
      return [
        { kind: 'click', find: nth('.obs-head'), label: () => `Opened ${visual.caption} in Expo Observe` },
        ...[0, 1, 2].map(
          (i): Target => ({
            kind: 'point',
            find: nth('.obs-metric, .obs-bar-row, .obs-error, .obs-entry', i),
            label: (el) => `Pointed at ${clip(text(el, '.obs-name, .obs-error-title, .obs-what, code') || text(el))}`,
          }),
        ),
      ];
    case 'code':
      return [
        { kind: 'click', find: nth('.code-head'), label: () => `Opened ${visual.file.split('/').pop()}` },
        { kind: 'point', find: nth('.code-card pre'), label: () => 'Walked through the code' },
      ];
  }
}

function addressFor(visual: Visual, evidence?: Evidence) {
  const strip = (u: string) => u.replace(/^https?:\/\//, '');
  switch (visual.type) {
    case 'issue':
      return strip(evidence?.issue?.html_url ?? `https://github.com/${REPO}/issues`);
    case 'pr':
      return strip(evidence?.pr?.html_url ?? `https://github.com/${REPO}/pulls`);
    case 'comment':
      return strip(findComment(evidence, visual.on, visual.match)?.html_url ?? `https://github.com/${REPO}`);
    case 'workflow':
      return strip(`${EXPO_PROJECT}/workflows`);
    case 'observe':
      return strip(OBSERVE_URL);
    case 'code':
      return strip(visual.file.includes('.') ? fileUrl(visual.file) : `https://github.com/${REPO}`);
    case 'explore':
      return 'Expo Explore · before and after';
    case 'phones':
    case 'screenshots':
      return 'Expo Simulators';
  }
}

function buildScript(step: Step, targets: Target[]) {
  const beats: Beat[] = [];
  let t = 0;
  for (const p of step.body) {
    const say = plain(p);
    const words = say.split(/\s+/).filter(Boolean);
    const end = t + LEAD + Math.max(2200, (words.length / WORDS_PER_SEC) * 1000) + TAIL;
    beats.push({ say, words, start: t, end });
    t = end;
  }
  // Spread the targets over the sentences in order: target j goes to sentence
  // floor(j * sentences / targets), so the first sentence always has one.
  const cues: Cue[] = [];
  const perBeat = new Map<number, Target[]>();
  targets.forEach((target, j) => {
    const b = Math.floor((j * beats.length) / targets.length);
    perBeat.set(b, [...(perBeat.get(b) ?? []), target]);
  });
  for (const [b, list] of perBeat) {
    const { start, end } = beats[b];
    const span = end - start - LEAD - MOVE;
    list.forEach((target, k) => cues.push({ beat: b, at: start + LEAD / 2 + (k * span) / list.length, target }));
  }
  cues.sort((a, b) => a.at - b.at);
  return { beats, cues, total: t };
}

const REDUCED = '(prefers-reduced-motion: reduce)';
function useReducedMotion() {
  return useSyncExternalStore(
    (on) => {
      const mq = window.matchMedia(REDUCED);
      mq.addEventListener('change', on);
      return () => mq.removeEventListener('change', on);
    },
    () => window.matchMedia(REDUCED).matches,
    () => false,
  );
}

const SPEEDS = [1, 1.5, 2];
const ADVANCE_MS = 2500;
let lastSpeed = 1;

export function ScreenShare({
  step,
  evidence,
  onBeat,
  onNext,
  nextTitle,
  autoAdvance,
}: {
  step: Step;
  evidence?: Evidence;
  onBeat?: (beat: number | null) => void;
  onNext?: () => void;
  nextTitle?: string;
  // Go to the next step a moment after Caret finishes.
  autoAdvance?: boolean;
}) {
  const reduced = useReducedMotion();
  const targets = useMemo(() => targetsFor(step.visual, evidence), [step.visual, evidence]);
  const { beats, cues, total } = useMemo(() => buildScript(step, targets), [step, targets]);

  const [t, setT] = useState(0);
  const [playing, setPlaying] = useState(true);
  // The speed carries over to the next step, so auto-play keeps it.
  const [speed, setSpeedState] = useState(() => lastSpeed);
  const setSpeed = (f: (s: number) => number) =>
    setSpeedState((s) => {
      lastSpeed = f(s);
      return lastSpeed;
    });
  const done = t >= total;
  const [transcript, setTranscript] = useState(false);
  const advancing = Boolean(done && autoAdvance && onNext && !transcript);

  useEffect(() => {
    if (!advancing) return;
    const id = setTimeout(() => onNext?.(), ADVANCE_MS);
    return () => clearTimeout(id);
  }, [advancing, onNext]);

  useEffect(() => {
    if (!playing || done) return;
    const id = setInterval(() => setT((v) => Math.min(total, v + TICK * speed)), TICK);
    return () => clearInterval(id);
  }, [playing, done, speed, total]);

  // Space pauses and plays while the call is on screen.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== ' ' || e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
      e.preventDefault();
      if (t >= total) {
        setT(0);
        setPlaying(true);
      } else setPlaying((p) => !p);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [t, total]);

  const beatIndex = Math.max(0, beats.findLastIndex((b) => b.start <= t));
  const beat = beats[beatIndex];
  const spoken = reduced
    ? beat.words.length
    : Math.max(0, Math.min(beat.words.length, Math.floor(((t - beat.start - LEAD) / 1000) * WORDS_PER_SEC) + 1));
  const speaking = playing && !done && t > beat.start + LEAD && spoken < beat.words.length;

  useEffect(() => {
    onBeat?.(done ? null : beatIndex);
  }, [beatIndex, done, onBeat]);
  useEffect(() => () => onBeat?.(null), [onBeat]);

  // The cursor follows the newest cue. Its position is in the coordinates of
  // the shared content, so it scrolls with the content.
  const viewport = useRef<HTMLDivElement>(null);
  const content = useRef<HTMLDivElement>(null);
  const cueIndex = cues.findLastIndex((c) => c.at <= t);
  const cue = cueIndex >= 0 ? cues[cueIndex] : undefined;
  const clicked = cue ? t >= cue.at + MOVE : false;
  const [box, setBox] = useState<{ x: number; y: number; w: number; h: number } | null>(null);

  useEffect(() => {
    const root = content.current;
    const port = viewport.current;
    if (!root || !port) return;
    const el = cue?.target.find(root);
    if (!el) {
      setBox(null);
      return;
    }
    const r = el.getBoundingClientRect();
    const c = root.getBoundingClientRect();
    const next = { x: r.left - c.left, y: r.top - c.top, w: r.width, h: r.height };
    setBox(next);
    const top = Math.max(0, next.y - 48);
    if (top < port.scrollTop || next.y + Math.min(next.h, 200) > port.scrollTop + port.clientHeight)
      port.scrollTo({ top, behavior: reduced ? 'auto' : 'smooth' });
  }, [cue, reduced]);

  // Back to the top when the step restarts.
  useEffect(() => {
    if (t === 0) viewport.current?.scrollTo({ top: 0 });
  }, [t]);

  // Each click adds a line to the action log. The label reads the clicked
  // element, so it names the real PR number, job or screen.
  const clicks = cues.filter((c) => t >= c.at + MOVE).length;
  const [actions, setActions] = useState<{ kind: Target['kind']; label: string }[]>([]);
  useEffect(() => {
    const root = content.current;
    setActions(cues.slice(0, clicks).map((c) => ({ kind: c.target.kind, label: c.target.label(root ? c.target.find(root) : null) })));
  }, [cues, clicks]);

  // Point at the upper part of a tall element, near its left edge.
  const cursor = box
    ? { x: box.x + Math.min(box.w * 0.35, 120), y: box.y + Math.min(box.h * 0.5, 22) }
    : { x: 40, y: 40 };

  const restart = () => {
    setTranscript(false);
    setT(0);
    setPlaying(true);
  };
  const elapsed = Math.floor(t / 1000);

  return (
    <div className="ss">
      <div className="ss-call" aria-label="Caret shares a screen">
        <div className="ss-bar">
          <span className="ss-live" aria-hidden />
          <span>
            <b>Caret</b> is sharing a screen
          </span>
          <span className="ss-clock">
            {String(Math.floor(elapsed / 60)).padStart(2, '0')}:{String(elapsed % 60).padStart(2, '0')}
          </span>
        </div>
        <div className="ss-window">
          <div className="ss-chrome">
            <span className="ss-dots" aria-hidden>
              <i />
              <i />
              <i />
            </span>
            <span className="ss-address">{addressFor(step.visual, evidence)}</span>
          </div>
          <div
            className="ss-viewport"
            ref={viewport}
            onClick={() => (done ? restart() : setPlaying((p) => !p))}
            title={done ? 'Play again' : playing ? 'Pause' : 'Play'}
          >
            <div className="ss-content" ref={content}>
              <div className="ss-inert">
                <StepVisual visual={step.visual} evidence={evidence} />
              </div>
              {box ? (
                <div
                  key={cueIndex}
                  className={`ss-focus ${clicked ? 'on' : ''}`}
                  style={{ transform: `translate(${box.x - 4}px, ${box.y - 4}px)`, width: box.w + 8, height: box.h + 8 }}
                />
              ) : null}
              <div className="ss-cursor" style={{ transform: `translate(${cursor.x}px, ${cursor.y}px)` }} aria-hidden>
                {clicked && cue?.target.kind === 'click' ? <span key={cueIndex} className="ss-ripple" /> : null}
                <svg width="22" height="22" viewBox="0 0 24 24">
                  <path d="M4 2l15 11.5-6.6.9 3.9 7.4-2.7 1.4-3.9-7.5L4 20z" fill="#fff" stroke="#111" strokeWidth="1.4" strokeLinejoin="round" />
                </svg>
              </div>
            </div>
            {!playing && !done ? <div className="ss-paused">Paused · click to play</div> : null}
          </div>
        </div>
        <div className={`ss-tile ${speaking ? 'speaking' : ''}`}>
          <CaretFace speaking={speaking && !reduced} />
          <div className="ss-name">
            <span className={`ss-mic ${speaking ? 'on' : ''}`} aria-hidden>
              <svg width="10" height="12" viewBox="0 0 10 14">
                <rect x="2.5" y="0.5" width="5" height="8.5" rx="2.5" fill="currentColor" />
                <path d="M1 6.5a4 4 0 0 0 8 0M5 10.5v3" stroke="currentColor" strokeWidth="1.3" fill="none" />
              </svg>
            </span>
            Caret
          </div>
        </div>
      </div>

      <div className={`ss-captions ${transcript ? 'full' : ''}`} aria-live="polite">
        <span className="ss-speaker">Caret</span>
        {transcript ? (
          <div className="ss-transcript">
            {beats.map((b, i) => (
              <p key={i}>{b.say}</p>
            ))}
          </div>
        ) : (
          // Every sentence of the step sits in the same grid cell, hidden, so
          // the box keeps the height of the longest one and nothing below it
          // moves when the sentence changes.
          <span className="ss-said">
            {beats.map((b, i) => (
              <span key={`r${i}`} className="ss-reserve" aria-hidden>
                {b.say}
              </span>
            ))}
            <span>
              {beat.words.map((w, i) => (
                <span key={i} className={i < spoken ? '' : 'ss-unsaid'}>
                  {w}{' '}
                </span>
              ))}
            </span>
          </span>
        )}
        {done ? (
          <button className="ss-transcript-button" onClick={() => setTranscript(!transcript)}>
            {transcript ? 'Hide transcript' : 'Full transcript'}
          </button>
        ) : null}
      </div>

      <ol className="ss-actions">
        {actions.length === 0 ? <li className="ss-action-empty">Actions appear here as Caret clicks</li> : null}
        {actions.slice(-4).map((a, i, list) => (
          <li key={`${actions.length - list.length + i}`} className={i === list.length - 1 ? 'latest' : ''}>
            <span className="ss-action-icon">{a.kind === 'click' ? '↖' : '•'}</span>
            {a.label}
          </li>
        ))}
      </ol>

      <div className="ss-controls">
        <button onClick={() => (done ? restart() : setPlaying((p) => !p))}>{done ? '↺ Play again' : playing ? '❚❚ Pause' : '▶ Play'}</button>
        <button onClick={restart} disabled={t === 0}>
          ↺ Restart
        </button>
        <button onClick={() => setSpeed((s) => SPEEDS[(SPEEDS.indexOf(s) + 1) % SPEEDS.length])} title="Playback speed">
          {speed}×
        </button>
        <span className="ss-progress" aria-hidden>
          <span style={{ width: `${(t / total) * 100}%` }} />
        </span>
        {onNext ? (
          <button
            className={`primary ss-next ${done ? '' : 'ss-hidden'} ${advancing ? 'advancing' : ''}`}
            style={{ '--advance': `${ADVANCE_MS}ms` } as React.CSSProperties}
            onClick={onNext}
            tabIndex={done ? 0 : -1}
            aria-hidden={!done}
          >
            {advancing ? 'Next: ' : ''}
            {nextTitle ?? 'Next'} →
          </button>
        ) : null}
      </div>
    </div>
  );
}

// Caret's mouth opens and closes at a random pace while Caret talks. Both
// frames stay loaded, so the switch does not flicker.
function CaretFace({ speaking }: { speaking: boolean }) {
  const [open, setOpen] = useState(false);
  useEffect(() => {
    if (!speaking) return;
    let timer: ReturnType<typeof setTimeout>;
    let next = true;
    const flap = () => {
      setOpen(next);
      next = !next;
      timer = setTimeout(flap, 140 + Math.random() * 140);
    };
    flap();
    return () => {
      clearTimeout(timer);
      setOpen(false);
    };
  }, [speaking]);
  return (
    <div className="ss-face">
      <img src="/caret.png" alt="Caret, the Expo mascot" />
      <img src="/caret-talk.png" alt="" aria-hidden className={open ? 'open' : ''} />
    </div>
  );
}
