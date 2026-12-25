import type { AdaptiveEngineInput, AdaptiveEngineOutput, DailyEnginePoint } from '@/types/engine';
import { dateKeyFromIso, enumerateDateRange, yearOf } from '@/utils/date';
import { totalsByDate, ZERO_TOTALS } from '@/utils/nutrition';
import { roundTo } from '@/utils/units';
import { calculateBmr, tdeeLimits } from './bmr';
import { latestCheckIn, nextCheckInDate } from './checkInEngine';
import { computeTdeeSeries } from './tdeeCalculator';
import { computeWeightTrend } from './weightTrend';

/** Recalcula toda a linha do tempo a partir dos registros: editar o passado nunca deixa cache incoerente. */
export function computeAdaptiveState(input: AdaptiveEngineInput): AdaptiveEngineOutput {
  const { profile, weightLogs, foodLogs, dayLogs, checkIns, today } = input;

  const startDate = [dateKeyFromIso(profile.createdAt), today, ...weightLogs.map((l) => l.date), ...foodLogs.map((l) => l.date)]
    .reduce((earliest, date) => (date < earliest ? date : earliest));
  const dates = enumerateDateRange(startDate, today);

  const weights = new Map(weightLogs.map((log) => [log.date, log.weightKg]));
  const statuses = new Map(dayLogs.map((log) => [log.date, log.status]));
  const totals = totalsByDate(foodLogs);

  const trend = computeWeightTrend(dates.map((date) => weights.get(date) ?? null), profile.initialWeightKg);

  const intake = dates.map((date) => {
    const total = totals.get(date) ?? ZERO_TOTALS;
    const explicit = statuses.get(date);
    const dayStatus: DailyEnginePoint['dayStatus'] =
      explicit === 'fasting' || explicit === 'incomplete' ? explicit : total.calories > 0 ? 'complete' : 'unlogged';
    // O dia de hoje ainda está em aberto: contar só o café da manhã derrubaria o TDEE toda manhã.
    const included = dayStatus === 'fasting' || (dayStatus === 'complete' && date !== today);
    return { total, dayStatus, included };
  });

  const tdee = computeTdeeSeries(
    intake.map(({ total, included }, i) => ({
      trendWeightKg: trend[i] ?? profile.initialWeightKg,
      weighedIn: weights.has(dates[i] ?? ''),
      validCalories: included ? total.calories : null,
    })),
    profile.bootstrapTdee,
    tdeeLimits(calculateBmr(profile, yearOf(today))),
  );

  const timeline = dates.flatMap((date, i): DailyEnginePoint[] => {
    const day = intake[i];
    const estimate = tdee[i];
    const trendWeightKg = trend[i];
    if (!day || !estimate || trendWeightKg === undefined) return [];
    return [
      {
        date,
        scaleWeightKg: weights.get(date) ?? null,
        trendWeightKg: roundTo(trendWeightKg, 2),
        caloriesConsumed: Math.round(day.total.calories),
        proteinConsumed: roundTo(day.total.protein, 1),
        carbsConsumed: roundTo(day.total.carbs, 1),
        fatConsumed: roundTo(day.total.fat, 1),
        fiberConsumed: roundTo(day.total.fiber, 1),
        dayStatus: day.dayStatus,
        includedInTdeeCalc: day.included,
        rawTdee: estimate.rawTdee === null ? null : Math.round(estimate.rawTdee),
        estimatedTdee: Math.round(estimate.estimatedTdee),
        energyBalanceKcal: day.included ? Math.round(day.total.calories - estimate.estimatedTdee) : null,
        confidence: estimate.confidence,
      },
    ];
  });

  const daysAgo = (days: number) => timeline.at(-1 - days) ?? timeline[0];
  const current = timeline.at(-1);
  const currentTdee = current?.estimatedTdee ?? profile.bootstrapTdee;
  const currentTrendWeightKg = current?.trendWeightKg ?? profile.initialWeightKg;
  const last14 = timeline.slice(-14);

  return {
    timeline,
    latestDate: today,
    currentTdee,
    tdee7dDelta: currentTdee - (daysAgo(7)?.estimatedTdee ?? currentTdee),
    tdee14dDelta: currentTdee - (daysAgo(14)?.estimatedTdee ?? currentTdee),
    currentTrendWeightKg,
    latestScaleWeightKg: timeline.findLast((day) => day.scaleWeightKg !== null)?.scaleWeightKg ?? null,
    weeklyWeightChangeKg: roundTo(currentTrendWeightKg - (daysAgo(7)?.trendWeightKg ?? currentTrendWeightKg), 2),
    confidence: current?.confidence ?? 'bootstrapping',
    validLoggedDaysLast14: last14.filter((day) => day.dayStatus === 'complete' || day.dayStatus === 'fasting').length,
    weighInsLast14: last14.filter((day) => day.scaleWeightKg !== null).length,
    isCheckInDue: today >= nextCheckInDate(profile, latestCheckIn(checkIns)),
  };
}

export { calculateBmr, calculateBootstrapTdee } from './bmr';
export { generateCheckInProposal, latestCheckIn, nextCheckInDate } from './checkInEngine';
export { calculateTargets, type TargetResult } from './macroCalculator';
