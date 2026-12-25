import { Minus } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { ProgressBar } from '@/components/ui/ProgressBar';
import { addWater } from '@/db/repositories/foodLogRepo';
import type { DateKey } from '@/types/domain';
import { formatNumber } from '@/utils/units';

const liters = (ml: number) => `${formatNumber(ml / 1000, 2)} L`;

export function HydrationCard({ date, waterMl, targetMl }: { date: DateKey; waterMl: number; targetMl: number }) {
  const change = (deltaMl: number) => {
    navigator.vibrate?.(35);
    void addWater(date, deltaMl);
  };
  return (
    <Card title="Água">
      <p className="text-3xl font-bold tracking-tight">
        {liters(waterMl)}
        <span className="ml-1.5 text-base font-medium tracking-normal text-text-secondary">de {liters(targetMl)}</span>
      </p>
      {/* Beber além da meta não é "excesso": a barra só completa. */}
      <ProgressBar className="mt-3 h-2.5" label="Água" value={Math.min(waterMl, targetMl)} max={targetMl} color="bg-hydration" />
      <div className="mt-5 grid grid-cols-[auto_1fr_1fr] gap-2">
        <Button variant="secondary" aria-label="Remover 250 ml" disabled={waterMl === 0} onClick={() => change(-250)}>
          <Minus size={18} aria-hidden />
        </Button>
        <Button variant="secondary" onClick={() => change(250)}>
          +250 ml
        </Button>
        <Button variant="secondary" onClick={() => change(500)}>
          +500 ml
        </Button>
      </div>
    </Card>
  );
}
