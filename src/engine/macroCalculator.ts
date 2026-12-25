import type { GoalType, MacroPreference, MacroTargets, UserProfile } from '@/types/domain';
import { clamp } from '@/utils/units';
import { round10 } from './bmr';
import { CALORIE_FLOOR, FAT_ABSOLUTE_MIN_GRAMS, KCAL_PER_KG } from './constants';

const MACRO_SPLIT: Record<
  MacroPreference,
  { protein: number; proteinLosing: number; fatPerKg: number; fatShare: number }
> = {
  balanced: { protein: 1.8, proteinLosing: 2.0, fatPerKg: 0.75, fatShare: 0.25 },
  high_protein: { protein: 2.2, proteinLosing: 2.4, fatPerKg: 0.7, fatShare: 0.22 },
  low_carb: { protein: 2.0, proteinLosing: 2.2, fatPerKg: 1.0, fatShare: 0.38 },
  low_fat: { protein: 1.9, proteinLosing: 2.1, fatPerKg: 0.55, fatShare: 0.18 },
};
const LOW_CARB_MAX_SHARE = 0.25;

/** Em IMC alto, a proteína é calculada sobre um peso ajustado, não sobre o peso total. */
export function referenceWeight(weightKg: number, heightCm: number): number {
  const heightSquared = (heightCm / 100) ** 2;
  if (weightKg / heightSquared <= 30) return weightKg;
  const weightAtBmi25 = 25 * heightSquared;
  return weightAtBmi25 + 0.25 * (weightKg - weightAtBmi25);
}

interface MacroInput {
  calories: number;
  weightKg: number;
  heightCm: number;
  goalType: GoalType;
  preference: MacroPreference;
}

export function distributeMacros({ calories, weightKg, heightCm, goalType, preference }: MacroInput): MacroTargets {
  const refWeight = referenceWeight(weightKg, heightCm);
  const split = MACRO_SPLIT[preference];

  let protein = (goalType === 'lose' ? split.proteinLosing : split.protein) * refWeight;
  let fat = Math.max(split.fatPerKg * refWeight, (split.fatShare * calories) / 9, FAT_ABSOLUTE_MIN_GRAMS);

  // Metas muito baixas: cede primeiro a gordura, depois a proteína, cada uma até o próprio piso.
  if (protein * 4 + fat * 9 > calories) {
    fat = clamp((calories - protein * 4) / 9, Math.max(FAT_ABSOLUTE_MIN_GRAMS, 0.5 * refWeight), fat);
  }
  if (protein * 4 + fat * 9 > calories) {
    protein = clamp((calories - fat * 9) / 4, 1.2 * refWeight, protein);
  }
  if (preference === 'low_carb') {
    const maxCarbCalories = LOW_CARB_MAX_SHARE * calories;
    fat = Math.max(fat, (calories - protein * 4 - maxCarbCalories) / 9);
  }

  const proteinGrams = Math.round(protein);
  const fatGrams = Math.round(fat);
  return {
    calories,
    proteinGrams,
    fatGrams,
    carbsGrams: Math.max(0, Math.round((calories - proteinGrams * 4 - fatGrams * 9) / 4)),
    fiberGrams: clamp(Math.round((calories / 1000) * 14), 20, 45),
    waterMl: Math.round(clamp(weightKg * 35, 1800, 4500) / 50) * 50,
  };
}

type GoalProfile = Pick<
  UserProfile,
  'sex' | 'heightCm' | 'goalType' | 'weeklyRatePercent' | 'maintenanceAnchorKg' | 'macroPreference'
>;

export interface TargetResult {
  targets: MacroTargets;
  hitCalorieFloor: boolean;
  aggressiveDeficitWarning: boolean;
}

/** Déficit ou superávit diário para o objetivo, em kcal. */
function goalAdjustment(profile: GoalProfile, trendWeightKg: number): number {
  if (profile.goalType !== 'maintain') {
    return ((trendWeightKg * profile.weeklyRatePercent) / 100) * (KCAL_PER_KG / 7);
  }
  const anchor = profile.maintenanceAnchorKg;
  if (anchor === undefined || Math.abs(trendWeightKg - anchor) <= 0.015 * anchor) return 0;
  return trendWeightKg > anchor ? -100 : 100;
}

export function calculateTargets(profile: GoalProfile, tdee: number, trendWeightKg: number): TargetResult {
  const floor = CALORIE_FLOOR[profile.sex];
  const rawCalories = tdee + goalAdjustment(profile, trendWeightKg);
  const calories = round10(Math.max(floor, rawCalories));
  return {
    targets: distributeMacros({
      calories,
      weightKg: trendWeightKg,
      heightCm: profile.heightCm,
      goalType: profile.goalType,
      preference: profile.macroPreference,
    }),
    hitCalorieFloor: rawCalories < floor,
    aggressiveDeficitWarning: profile.goalType === 'lose' && tdee - calories > Math.min(1000, 0.25 * tdee),
  };
}
