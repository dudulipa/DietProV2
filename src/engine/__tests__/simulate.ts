import { makeEntry, makeProfile, makeWeight } from '@/test/factories';
import type { DayLog, UserProfile } from '@/types/domain';
import type { AdaptiveEngineOutput } from '@/types/engine';
import { addDays } from '@/utils/date';
import { computeAdaptiveState } from '..';

export const START = '2026-01-01';

interface Scenario {
  /** Dias simulados; o último é "hoje" (dia 0 = START). */
  days: number;
  /** Peso na balança no dia, ou null se não pesou. */
  weight: (day: number) => number | null;
  /** Calorias registradas no dia, ou null se não registrou. */
  calories: (day: number) => number | null;
  status?: (day: number) => DayLog['status'] | undefined;
  profile?: Partial<UserProfile>;
}

export function simulate({ days, weight, calories, status, profile }: Scenario): AdaptiveEngineOutput {
  const range = Array.from({ length: days + 1 }, (_, day) => ({ day, date: addDays(START, day) }));
  return computeAdaptiveState({
    profile: makeProfile({ initialWeightKg: weight(0) ?? 80, createdAt: `${START}T12:00:00.000Z`, ...profile }),
    weightLogs: range.flatMap(({ day, date }) => {
      const kg = weight(day);
      return kg === null ? [] : [makeWeight(date, kg)];
    }),
    foodLogs: range.flatMap(({ day, date }) => {
      const kcal = calories(day);
      return kcal === null ? [] : [makeEntry(date, kcal)];
    }),
    dayLogs: range.flatMap(({ day, date }) => {
      const value = status?.(day);
      return value ? [{ date, status: value, waterMl: 0, updatedAt: `${date}T12:00:00.000Z` }] : [];
    }),
    checkIns: [],
    today: addDays(START, days),
  });
}

/** Peso de quem gasta `tdee` e come `intake` todos os dias. */
export const linearWeight = (start: number, tdee: number, intake: number) => (day: number) =>
  start - (day * (tdee - intake)) / 7700;
