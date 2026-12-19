import { Link, useLocalSearchParams } from 'expo-router';

import { Walkthrough } from '@/components/walkthrough';
import { getDemo, groupOf } from '@/demos';
import { useEvidence } from '@/lib/github';

export default function DemoPage() {
  const { id, step } = useLocalSearchParams<{ id: string; step?: string }>();
  const demo = getDemo(id);
  const { evidence, error, loading } = useEvidence(demo);

  if (!demo) {
    return (
      <div className="page">
        <p>
          No demo named &quot;{id}&quot;. <Link href="/" className="link">See all demos</Link>.
        </p>
      </div>
    );
  }

  const group = groupOf(demo.id);
  return (
    <Walkthrough
      title={demo.title}
      tagline={demo.tagline}
      trigger={demo.trigger}
      duration={demo.duration}
      services={demo.services}
      flows={[{ demo, evidence }]}
      live={demo.live}
      upkeep={demo.upkeep}
      why={demo.why}
      app={demo.app}
      compare={demo.compare}
      step={Number(step ?? 0) || 0}
      loading={loading}
      error={error}
      context={
        group ? (
          <p className="part-of">
            Part of <Link href={`/group/${group.id}`} className="link">{group.title}</Link>
          </p>
        ) : null
      }
    />
  );
}
