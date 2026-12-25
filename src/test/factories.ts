import type { FoodLogEntry, UserProfile, WeightLog } from '@/types/domain';

export function makeProfile(overrides: Partial<UserProfile> = {}): UserProfile {
  return {
    id: 'default',
    name: 'Ana',
    sex: 'female',
    birthYear: 1994,
    heightCm: 165,
    initialWeightKg: 70,
    activityLevel: 'light',
    goalType: 'lose',
    weeklyRatePercent: -0.5,
    macroPreference: 'balanced',
    bootstrapTdee: 2200,
    currentTargets: { calories: 1800, proteinGrams: 140, carbsGrams: 180, fatGrams: 58, fiberGrams: 25, waterMl: 2450 },
    checkInDay: 1,
    weightUnit: 'kg',
    remindersEnabled: false,
    onboardingCompleted: true,
    createdAt: '2026-01-01T12:00:00.000Z',
    updatedAt: '2026-01-01T12:00:00.000Z',
    ...overrides,
  };
}

export const makeWeight = (date: string, weightKg: number): WeightLog => ({
  date,
  weightKg,
  createdAt: `${date}T10:00:00.000Z`,
  updatedAt: `${date}T10:00:00.000Z`,
});

export const makeEntry = (date: string, calories: number, overrides: Partial<FoodLogEntry> = {}): FoodLogEntry => ({
  id: `${date}-${calories}-${Math.random()}`,
  date,
  mealSlot: 'lunch',
  isQuickAdd: true,
  foodName: 'Refeição',
  servingLabel: 'Quick Add',
  grams: 0,
  calories,
  protein: 0,
  carbs: 0,
  fat: 0,
  fiber: 0,
  sodiumMg: 0,
  createdAt: `${date}T15:00:00.000Z`,
  ...overrides,
});
