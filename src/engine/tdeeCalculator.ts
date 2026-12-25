import type { TdeeConfidence } from '@/types/domain';
import { clamp } from '@/utils/units';
import {
  KCAL_PER_KG,
  MIN_LOGGED_DAYS_HIGH,
  MIN_LOGGED_DAYS_MEDIUM,
  MIN_WEIGHINS_HIGH,
  MIN_WEIGHINS_MEDIUM,
  TDEE_EMA_BETA,
  TDEE_MAX_DAILY_STEP_KCAL,
  TDEE_WINDOW_DAYS,
} from './constants';

export interface TdeeDayInput {
  trendWeightKg: number;
  weighedIn: boolean;
  /** Calorias do dia, ou `null` quando ele não pode entrar na média (sem registro, incompleto). */
  validCalories: number | null;
}

export interface TdeeDayResult {
  confidence: TdeeConfidence;
  rawTdee: number | null;
  estimatedTdee: number;
}

function assessConfidence(window: TdeeDayInput[]): { confidence: TdeeConfidence; factor: number } {
  const foodDays = window.filter((day) => day.validCalories !== null).length;
  const weighIns = window.filter((day) => day.weighedIn).length;
  const hasRecentWeighIn = window.slice(-7).some((day) => day.weighedIn);

  if (hasRecentWeighIn && foodDays >= MIN_LOGGED_DAYS_HIGH && weighIns >= MIN_WEIGHINS_HIGH) {
    return { confidence: 'high', factor: 1 };
  }
  if (hasRecentWeighIn && foodDays >= MIN_LOGGED_DAYS_MEDIUM && weighIns >= MIN_WEIGHINS_MEDIUM) {
    return { confidence: 'medium', factor: 0.5 };
  }
  return { confidence: 'low', factor: 0 };
}

/** TDEE por balanço energético: ingestão média menos a energia guardada (ou gasta) no peso em 14 dias. */
export function computeTdeeSeries(
  days: TdeeDayInput[],
  bootstrapTdee: number,
  limits: { min: number; max: number },
): TdeeDayResult[] {
  let tdee = bootstrapTdee;
  return days.map((day, index) => {
    const windowStart = days[index - TDEE_WINDOW_DAYS];
    if (!windowStart) return { confidence: 'bootstrapping', rawTdee: null, estimatedTdee: tdee };

    const window = days.slice(index - TDEE_WINDOW_DAYS + 1, index + 1);
    const { confidence, factor } = assessConfidence(window);
    if (factor === 0) return { confidence, rawTdee: null, estimatedTdee: tdee };

    const intakes = window.flatMap((d) => (d.validCalories === null ? [] : [d.validCalories]));
    const avgIntake = intakes.reduce((sum, kcal) => sum + kcal, 0) / intakes.length;
    const dailyBalance = ((day.trendWeightKg - windowStart.trendWeightKg) * KCAL_PER_KG) / TDEE_WINDOW_DAYS;
    const rawTdee = avgIntake - dailyBalance;

    const step = clamp(factor * TDEE_EMA_BETA * (rawTdee - tdee), -TDEE_MAX_DAILY_STEP_KCAL, TDEE_MAX_DAILY_STEP_KCAL);
    tdee = clamp(tdee + step, limits.min, limits.max);
    return { confidence, rawTdee, estimatedTdee: tdee };
  });
}
