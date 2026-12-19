import { Link, useLocalSearchParams } from 'expo-router';

import { Walkthrough } from '@/components/walkthrough';
import { getGroup, groupDemos } from '@/demos';
import { useEvidenceList } from '@/lib/github';

export default function GroupPage() {
  const { id, step } = useLocalSearchParams<{ id: string; step?: string }>();
  const group = getGroup(id);
  const demos = group ? groupDemos(group) : [];
  const { evidence, error, loading } = useEvidenceList(demos);

  if (!group) {
    return (
      <div className="page">
        <p>
          No demo group named &quot;{id}&quot;. <Link href="/" className="link">See all demos</Link>.
        </p>
      </div>
    );
  }

  const services = [...new Set(demos.flatMap((d) => d.services))];
  return (
    <Walkthrough
      title={group.title}
      tagline={group.tagline}
      trigger={group.trigger}
      duration={group.duration}
      services={services}
      flows={demos.map((demo, i) => ({ demo, evidence: evidence[i] }))}
      live={group.live}
      upkeep={group.upkeep}
      why={group.why}
      app={group.app}
      compare={group.compare}
      step={Number(step ?? 0) || 0}
      loading={loading}
      error={error}
      context={<p className="part-of">Demo group · {demos.length} flows</p>}
    />
  );
}
