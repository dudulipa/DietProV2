import { ChevronRight, Scale } from 'lucide-react';
import { Link } from 'react-router-dom';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { WeightTrendSummary } from '@/features/weight/WeightTrendSummary';
import type { UserProfile } from '@/types/domain';
import type { AdaptiveEngineOutput } from '@/types/engine';

interface WeightSnapshotCardProps {
  profile: UserProfile;
  adaptive: AdaptiveEngineOutput;
  onWeighIn: () => void;
}

export function WeightSnapshotCard({ profile, adaptive, onWeighIn }: WeightSnapshotCardProps) {
  const weighedToday = adaptive.timeline.at(-1)?.scaleWeightKg !== null;
  return (
    <Card
      title="Peso"
      action={
        <Link to="/weight" className="-my-2 -mr-1 inline-flex min-h-11 items-center gap-0.5 text-sm font-medium text-text-secondary hover:text-text-primary">
          Histórico <ChevronRight size={16} aria-hidden />
        </Link>
      }
    >
      <WeightTrendSummary profile={profile} adaptive={adaptive} />
      <Button variant="secondary" icon={Scale} className="mt-5 w-full" onClick={onWeighIn}>
        {weighedToday ? 'Corrigir peso de hoje' : 'Pesar hoje'}
      </Button>
    </Card>
  );
}
