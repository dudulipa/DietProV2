import {
  WEIGHT_EMA_ALPHA,
  WEIGHT_GAP_MAX_EFFECTIVE_DAYS,
  WEIGHT_HIATUS_ALPHA,
  WEIGHT_HIATUS_DAYS,
  WEIGHT_MAX_ALPHA,
  WEIGHT_SPIKE_DAMPING,
  WEIGHT_SPIKE_KG,
} from './constants';

/** Peso da nova pesagem na tendência, dado o intervalo desde a anterior e o desvio observado. */
export function effectiveAlpha(daysSinceLastWeighIn: number, deviationKg: number): number {
  if (daysSinceLastWeighIn > WEIGHT_HIATUS_DAYS) return WEIGHT_HIATUS_ALPHA;
  const effectiveDays = Math.min(daysSinceLastWeighIn, WEIGHT_GAP_MAX_EFFECTIVE_DAYS);
  const alpha = Math.min(WEIGHT_MAX_ALPHA, 1 - (1 - WEIGHT_EMA_ALPHA) ** effectiveDays);
  const isSpike = daysSinceLastWeighIn <= 2 && Math.abs(deviationKg) > WEIGHT_SPIKE_KG;
  return isSpike ? alpha * WEIGHT_SPIKE_DAMPING : alpha;
}

/**
 * Tendência diária (EMA causal). Recebe um peso ou `null` por dia corrido e devolve um valor por dia.
 * Sem pesagem no primeiro dia, parte de `initialWeightKg`.
 */
export function computeWeightTrend(dailyWeights: (number | null)[], initialWeightKg: number): number[] {
  let trend = dailyWeights[0] ?? initialWeightKg;
  let lastWeighIn = 0;
  return dailyWeights.map((weight, day) => {
    if (weight !== null && day > 0) {
      trend += effectiveAlpha(day - lastWeighIn, weight - trend) * (weight - trend);
      lastWeighIn = day;
    }
    return trend;
  });
}
