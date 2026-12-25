import type { CheckInRecord, DateKey, MacroPreference, UserProfile } from '@/types/domain';
import type { AdaptiveEngineOutput, CheckInProposal } from '@/types/engine';
import { addDays, dateKeyFromIso, dayOfWeek, diffDays } from '@/utils/date';
import { clamp, formatNumber, formatSigned, formatWeightDelta } from '@/utils/units';
import { calculateTargets, distributeMacros, type TargetResult } from './macroCalculator';

/**
 * Primeiro dia de check-in a partir de uma semana após o onboarding; depois disso, um por semana
 * no dia escolhido. O mínimo de 4 dias entre dois check-ins faz um atraso de um dia não custar
 * a semana inteira: feito na terça, o próximo volta a ser na segunda.
 */
export function nextCheckInDate(profile: Pick<UserProfile, 'createdAt' | 'checkInDay'>, lastCheckIn?: CheckInRecord): DateKey {
  const earliest = lastCheckIn ? addDays(lastCheckIn.date, 4) : addDays(dateKeyFromIso(profile.createdAt), 7);
  return addDays(earliest, (profile.checkInDay - dayOfWeek(earliest) + 7) % 7);
}

export const latestCheckIn = (checkIns: CheckInRecord[]): CheckInRecord | undefined =>
  checkIns.reduce<CheckInRecord | undefined>(
    (latest, record) => (!latest || record.createdAt > latest.createdAt ? record : latest),
    undefined,
  );

function describe(
  profile: UserProfile,
  proposal: Omit<CheckInProposal, 'explanationPtBr'>,
  days: number,
  calibrated: boolean,
): string {
  const { proposedTargets, previousTargets, newTdee, previousTdee, tdeeDelta } = proposal;
  const kcal = formatNumber;

  if (!calibrated) {
    const missing =
      proposal.loggedDaysCount < 7
        ? 'registrar a alimentação na maioria dos dias'
        : proposal.weighInsCount < 3
          ? 'se pesar pelo menos 3 vezes por semana'
          : 'completar 14 dias de histórico';
    return (
      `Ainda faltam dados para recalibrar seu gasto com segurança: foram ${proposal.loggedDaysCount} dias de alimentação ` +
      `e ${proposal.weighInsCount} pesagens no período. A recomendação é manter a meta de ` +
      `${kcal(previousTargets.calories)} kcal e ${missing}. O ajuste vem sozinho assim que houver histórico suficiente.`
    );
  }

  const trend = formatWeightDelta(proposal.endTrendWeightKg - proposal.startTrendWeightKg, profile.weightUnit);
  const sentences = [
    `Nos últimos ${days} dias, sua tendência de peso variou ${trend}, com média de ${kcal(proposal.avgCaloriesLogged)} kcal/dia.`,
    tdeeDelta === 0
      ? `Seu gasto estimado continua em ${kcal(newTdee)} kcal/dia.`
      : `Seu gasto estimado foi calibrado de ${kcal(previousTdee)} para ${kcal(newTdee)} kcal/dia (${formatSigned(tdeeDelta)} kcal).`,
    proposedTargets.calories === previousTargets.calories
      ? `Sua meta diária segue em ${kcal(proposedTargets.calories)} kcal.`
      : `Sua nova meta diária passa para ${kcal(proposedTargets.calories)} kcal.`,
  ];
  if (proposal.hitCalorieFloor) {
    sentences.push(
      'A meta foi mantida no piso de segurança. Se quiser continuar perdendo peso, um ritmo mais lento ou mais movimento funcionam melhor do que comer menos.',
    );
  } else if (proposal.aggressiveDeficitWarning) {
    sentences.push('Esse déficit é grande em relação ao seu gasto. Um ritmo mais lento preserva melhor massa muscular e disposição.');
  }
  return sentences.join(' ');
}

export function generateCheckInProposal(
  profile: UserProfile,
  state: AdaptiveEngineOutput,
  lastCheckIn?: CheckInRecord,
  macroPreference: MacroPreference = profile.macroPreference,
): CheckInProposal {
  const { timeline, latestDate } = state;
  // Resume o período desde o último check-in, entre 7 e 14 dias.
  const days = clamp(lastCheckIn ? diffDays(lastCheckIn.date, latestDate) : 14, 7, Math.min(14, Math.max(7, timeline.length)));
  const period = timeline.slice(-days);
  const first = timeline.at(-days - 1) ?? timeline[0];
  const last = timeline.at(-1);
  const logged = period.filter((day) => day.includedInTdeeCalc);
  const calibrated = state.confidence === 'medium' || state.confidence === 'high';

  const keepCalories = (): TargetResult => ({
    targets:
      macroPreference === profile.macroPreference
        ? profile.currentTargets
        : distributeMacros({
            calories: profile.currentTargets.calories,
            weightKg: state.currentTrendWeightKg,
            heightCm: profile.heightCm,
            goalType: profile.goalType,
            preference: macroPreference,
          }),
    hitCalorieFloor: false,
    aggressiveDeficitWarning: false,
  });
  const result = calibrated
    ? calculateTargets({ ...profile, macroPreference }, state.currentTdee, state.currentTrendWeightKg)
    : keepCalories();

  const previousTdee = lastCheckIn?.newTdee ?? profile.bootstrapTdee;
  const proposal = {
    date: latestDate,
    periodStart: period[0]?.date ?? latestDate,
    periodEnd: latestDate,
    previousTdee,
    newTdee: state.currentTdee,
    tdeeDelta: state.currentTdee - previousTdee,
    startTrendWeightKg: first?.trendWeightKg ?? state.currentTrendWeightKg,
    endTrendWeightKg: last?.trendWeightKg ?? state.currentTrendWeightKg,
    avgCaloriesLogged: logged.length
      ? Math.round(logged.reduce((sum, day) => sum + day.caloriesConsumed, 0) / logged.length)
      : 0,
    loggedDaysCount: logged.length,
    weighInsCount: period.filter((day) => day.scaleWeightKg !== null).length,
    confidence: state.confidence,
    previousTargets: profile.currentTargets,
    proposedTargets: result.targets,
    hitCalorieFloor: result.hitCalorieFloor,
    aggressiveDeficitWarning: result.aggressiveDeficitWarning,
  };
  return { ...proposal, explanationPtBr: describe(profile, proposal, period.length, calibrated) };
}
