import type { ActivityLevel, BiologicalSex, UserProfile } from '@/types/domain';
import { clamp } from '@/utils/units';
import { ACTIVITY_MULTIPLIERS } from './constants';

const SEX_OFFSET: Record<BiologicalSex, number> = { male: 5, female: -161, other: -78 };

type BmrInput = Pick<UserProfile, 'sex' | 'birthYear' | 'heightCm' | 'initialWeightKg'>;

export const round10 = (value: number): number => Math.round(value / 10) * 10;

/** Mifflin-St Jeor. */
export function calculateBmr(input: BmrInput, currentYear: number): number {
  const age = clamp(currentYear - input.birthYear, 15, 100);
  return 10 * input.initialWeightKg + 6.25 * input.heightCm - 5 * age + SEX_OFFSET[input.sex];
}

export function calculateBootstrapTdee(
  input: BmrInput & { activityLevel: ActivityLevel; customTdeeOverride?: number },
  currentYear: number,
): number {
  return input.customTdeeOverride ?? round10(calculateBmr(input, currentYear) * ACTIVITY_MULTIPLIERS[input.activityLevel]);
}

export const tdeeLimits = (bmr: number): { min: number; max: number } => ({
  min: Math.max(900, Math.round(bmr * 0.7)),
  max: Math.min(6500, Math.round(bmr * 2.8)),
});
