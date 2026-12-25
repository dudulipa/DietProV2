import { describe, expect, it } from 'vitest';
import type { DailyEnginePoint } from '@/types/engine';
import { addDays } from '@/utils/date';
import { inPeriod, intakeBars, niceAxis, periodAverages } from '../series';

const START = '2026-01-01';

function makePoints(count: number, overrides: (index: number) => Partial<DailyEnginePoint> = () => ({})): DailyEnginePoint[] {
  return Array.from({ length: count }, (_, index) => ({
    date: addDays(START, index),
    scaleWeightKg: null,
    trendWeightKg: 70,
    caloriesConsumed: 2000,
    proteinConsumed: 100,
    carbsConsumed: 200,
    fatConsumed: 60,
    fiberConsumed: 25,
    dayStatus: 'complete',
    includedInTdeeCalc: true,
    rawTdee: null,
    estimatedTdee: 2300,
    energyBalanceKcal: -300,
    confidence: 'high',
    ...overrides(index),
  }));
}

describe('séries dos gráficos', () => {
  it('recorta o período a partir do dia mais recente', () => {
    const points = makePoints(40);
    expect(inPeriod(points, '7d').map((day) => day.date)).toEqual(points.slice(33).map((day) => day.date));
    expect(inPeriod(points, 'all')).toHaveLength(40);
    expect(inPeriod(makePoints(3), '30d')).toHaveLength(3);
  });

  it('mantém dias sem registro como lacuna, não como zero', () => {
    const [bar] = intakeBars(makePoints(1, () => ({ dayStatus: 'unlogged', caloriesConsumed: 0, energyBalanceKcal: null })));
    expect(bar).toMatchObject({ calories: null, balance: null });
  });

  it('agrupa períodos longos por semana, só com dias completos', () => {
    const points = makePoints(100, (index) =>
      index === 99 ? { caloriesConsumed: 300, includedInTdeeCalc: false, energyBalanceKcal: null } : {},
    );
    const bars = intakeBars(points);
    expect(bars).toHaveLength(15);
    expect(bars.at(-1)).toMatchObject({ date: addDays(START, 93), endDate: addDays(START, 99), calories: 2000, balance: -300 });
    expect(bars[0]).toMatchObject({ date: START, endDate: addDays(START, 1) });
  });

  it('calcula médias apenas dos dias incluídos no cálculo', () => {
    const points = makePoints(4, (index) => (index === 3 ? { includedInTdeeCalc: false, caloriesConsumed: 100 } : {}));
    expect(periodAverages(points)).toEqual({ days: 3, calories: 2000, protein: 100, carbs: 200, fat: 60, balance: -300 });
    expect(periodAverages([])).toBeNull();
  });

  it('monta o eixo com passos redondos, iguais e amplitude mínima', () => {
    expect(niceAxis([70, 70.2], 3).ticks).toEqual([68, 69, 70, 71, 72]);
    expect(niceAxis([1945, 2106], 400).ticks).toEqual([1800, 1900, 2000, 2100, 2200, 2300]);
    expect(niceAxis([0, 2087, 1700]).ticks).toEqual([0, 500, 1000, 1500, 2000, 2500]);
    expect(niceAxis([0, -830, 120]).ticks).toEqual([-1000, -800, -600, -400, -200, 0, 200]);
    expect(niceAxis([0]).ticks).toEqual([0]);
  });
});
