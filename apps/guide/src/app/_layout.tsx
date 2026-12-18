import '@/global.css';

import { Link, Slot } from 'expo-router';
import Head from 'expo-router/head';

import { HealthPill } from '@/components/health';
import { EXPO_PROJECT, REPO } from '@/demos';

export default function Layout() {
  return (
    <div className="shell">
      <Head>
        <title>Expo demo harness</title>
        <meta name="description" content="Walkthroughs of Expo services demos, with the evidence from the last run." />
      </Head>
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
