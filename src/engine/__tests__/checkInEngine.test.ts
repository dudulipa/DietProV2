import { describe, expect, it } from 'vitest';
import { makeProfile } from '@/test/factories';
import type { CheckInRecord, UserProfile } from '@/types/domain';
import { generateCheckInProposal, nextCheckInDate } from '..';
import { linearWeight, simulate, START } from './simulate';

const profileWith = (overrides: Partial<UserProfile>) => makeProfile({ createdAt: `${START}T12:00:00.000Z`, ...overrides });

const recordOn = (date: string, newTdee = 2400): CheckInRecord => {
  const { currentTargets } = makeProfile();
  return {
    id: date,
    date,
    periodStart: date,
    periodEnd: date,
    previousTdee: 2300,
    newTdee,
    tdeeDelta: 100,
    startTrendWeightKg: 80,
    endTrendWeightKg: 80,
    avgCaloriesLogged: 2000,
    loggedDaysCount: 7,
    weighInsCount: 7,
    confidence: 'high',
    previousTargets: currentTargets,
    proposedTargets: currentTargets,
    appliedTargets: currentTargets,
    userAccepted: true,
    explanationPtBr: '',
    createdAt: `${date}T12:00:00.000Z`,
  };
};

describe('proposta de check-in', () => {
  it('explica a calibração com os números do período', () => {
    const profile = profileWith({ initialWeightKg: 80 });
    const state = simulate({ days: 42, weight: linearWeight(80, 2500, 2000), calories: () => 2000, profile });
    const proposal = generateCheckInProposal(profile, state);

    expect(proposal).toMatchObject({ previousTdee: 2200, newTdee: state.currentTdee, avgCaloriesLogged: 2000, confidence: 'high' });
    expect(proposal.tdeeDelta).toBe(state.currentTdee - 2200);
    expect(proposal.explanationPtBr).toContain('Nos últimos 14 dias');
    expect(proposal.explanationPtBr).toContain('média de 2.000 kcal/dia');
    expect(proposal.explanationPtBr).toContain('calibrado de 2.200 para');
  });

  it('resume só a semana desde o último check-in', () => {
    const profile = profileWith({});
    const state = simulate({ days: 42, weight: () => 80, calories: () => 2200, profile });
    const proposal = generateCheckInProposal(profile, state, recordOn('2026-02-05'));
    expect(proposal).toMatchObject({ periodStart: '2026-02-06', periodEnd: '2026-02-12', previousTdee: 2400 });
  });

  it('cenário 3: platô reduz a meta e respeita o piso', () => {
    const profile = profileWith({ sex: 'male', bootstrapTdee: 2500, currentTargets: { ...makeProfile().currentTargets, calories: 2060 } });
    const plateau = simulate({ days: 42, weight: () => 80, calories: () => 2000, profile });
    const proposal = generateCheckInProposal(profile, plateau);
    expect(proposal.proposedTargets.calories).toBeLessThan(2060);
    expect(proposal.proposedTargets.calories).toBeGreaterThanOrEqual(1500);
  });

  it('cenário 9: déficit extremo para no piso e explica', () => {
    const profile = profileWith({ weeklyRatePercent: -1.5 });
    const state = simulate({ days: 42, weight: () => 90, calories: () => 1500, profile });
    const proposal = generateCheckInProposal(profile, state);
    expect(proposal.proposedTargets.calories).toBe(1200);
    expect(proposal.hitCalorieFloor).toBe(true);
    expect(proposal.explanationPtBr).toContain('piso de segurança');
  });

  it('com poucos dados, mantém as metas e diz o que falta', () => {
    const profile = profileWith({});
    const early = generateCheckInProposal(profile, simulate({ days: 8, weight: () => 80, calories: () => 1500, profile }));
    expect(early.proposedTargets).toEqual(profile.currentTargets);
    expect(early.explanationPtBr).toContain('Ainda faltam dados');

    const sparse = simulate({ days: 30, weight: () => null, calories: (d) => (d % 4 === 0 ? 1500 : null), profile });
    expect(sparse.confidence).toBe('low');
    expect(generateCheckInProposal(profile, sparse).proposedTargets).toEqual(profile.currentTargets);
  });

  it('com poucos dados, trocar a preferência redistribui os macros sem mudar as calorias', () => {
    const profile = profileWith({});
    const state = simulate({ days: 8, weight: () => 80, calories: () => 1500, profile });
    const { proposedTargets } = generateCheckInProposal(profile, state, undefined, 'low_carb');
    expect(proposedTargets.calories).toBe(profile.currentTargets.calories);
    expect(proposedTargets.carbsGrams).toBeLessThan(profile.currentTargets.carbsGrams);
  });
});

describe('agenda do check-in', () => {
  const monday = { createdAt: '2026-01-01T12:00:00.000Z', checkInDay: 1 as const }; // quinta-feira

  it('o primeiro cai no dia escolhido, com ao menos uma semana de uso', () => {
    expect(nextCheckInDate(monday)).toBe('2026-01-12');
  });

  it('um atraso não empurra o próximo para fora do dia escolhido', () => {
    expect(nextCheckInDate(monday, recordOn('2026-01-12'))).toBe('2026-01-19');
    expect(nextCheckInDate(monday, recordOn('2026-01-13'))).toBe('2026-01-19');
    expect(nextCheckInDate(monday, recordOn('2026-01-16'))).toBe('2026-01-26');
  });

  it('fica pendente até ser feito', () => {
    const due = (days: number) => simulate({ days, weight: () => 80, calories: () => 2000 }).isCheckInDue;
    expect([due(10), due(11), due(15)]).toEqual([false, true, true]);
  });
});
