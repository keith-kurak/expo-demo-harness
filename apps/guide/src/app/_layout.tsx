import '@/global.css';

import { Link, Slot } from 'expo-router';

import { HealthPill } from '@/components/health';
import { EXPO_PROJECT, REPO } from '@/demos';

export default function Layout() {
  return (
    <div className="shell">
      <header className="topbar">
        <Link href="/" className="brand">
          <span className="brand-mark">◆</span> Expo demo harness
        </Link>
        <nav>
          <HealthPill />
          <a href={`https://github.com/${REPO}`} target="_blank" rel="noreferrer">
            GitHub
          </a>
          <a href={`${EXPO_PROJECT}/workflows`} target="_blank" rel="noreferrer">
            Workflow runs
          </a>
        </nav>
      </header>
      <main>
        <Slot />
      </main>
    </div>
  );
}
