import type { ActivityLevel, BiologicalSex } from '@/types/domain';

/** Densidade energética prática do tecido corporal misto (gordura + massa magra). */
export const KCAL_PER_KG = 7700;

export const WEIGHT_EMA_ALPHA = 0.1;
/** Gaps ampliam o alfa só até aqui, para um pico pós-gap não dominar a tendência. */
export const WEIGHT_GAP_MAX_EFFECTIVE_DAYS = 3;
export const WEIGHT_MAX_ALPHA = 0.25;
/** Acima disso a tendência antiga já não diz muito: reancora com alfa alto. */
export const WEIGHT_HIATUS_DAYS = 14;
export const WEIGHT_HIATUS_ALPHA = 0.5;
/** Desvio diário típico de retenção hídrica, não de tecido. */
export const WEIGHT_SPIKE_KG = 1.2;
export const WEIGHT_SPIKE_DAMPING = 0.75;

export const TDEE_WINDOW_DAYS = 14;
export const TDEE_EMA_BETA = 0.15;
export const TDEE_MAX_DAILY_STEP_KCAL = 25;

export const MIN_LOGGED_DAYS_HIGH = 10;
export const MIN_LOGGED_DAYS_MEDIUM = 7;
export const MIN_WEIGHINS_HIGH = 5;
export const MIN_WEIGHINS_MEDIUM = 3;

export const CALORIE_FLOOR: Record<BiologicalSex, number> = { female: 1200, male: 1500, other: 1350 };
export const FAT_ABSOLUTE_MIN_GRAMS = 35;

export const ACTIVITY_MULTIPLIERS: Record<ActivityLevel, number> = {
  sedentary: 1.2,
  light: 1.375,
  moderate: 1.55,
  very_active: 1.725,
  athlete: 1.9,
};
