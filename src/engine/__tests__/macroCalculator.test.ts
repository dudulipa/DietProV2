import { describe, expect, it } from 'vitest';
import { makeProfile } from '@/test/factories';
import type { GoalType, MacroPreference } from '@/types/domain';
import { calculateTargets, distributeMacros, referenceWeight } from '../macroCalculator';

const PREFERENCES: MacroPreference[] = ['balanced', 'high_protein', 'low_carb', 'low_fat'];
const GOALS: GoalType[] = ['lose', 'maintain', 'gain'];

describe('distribuição de macros', () => {
  it('cenário 10: os 4 perfis fecham as calorias em até 15 kcal, com gordura >= 35 g', () => {
    for (const preference of PREFERENCES) {
      for (const goalType of GOALS) {
        for (const calories of [1200, 1500, 2000, 2800, 4000]) {
          for (const [weightKg, heightCm] of [[45, 150], [70, 170], [110, 175], [140, 165], [110, 200]] as const) {
            const macros = distributeMacros({ calories, weightKg, heightCm, goalType, preference });
            const total = macros.proteinGrams * 4 + macros.carbsGrams * 4 + macros.fatGrams * 9;
            const label = `${preference} ${goalType} ${calories} kcal ${weightKg} kg`;
            expect(Math.abs(total - calories), label).toBeLessThanOrEqual(15);
            expect(macros.fatGrams, label).toBeGreaterThanOrEqual(35);
          }
        }
      }
    }
  });

  it('segue a tabela de g/kg e protege a proteína no déficit', () => {
    const base = { calories: 2400, weightKg: 75, heightCm: 178, preference: 'balanced' as const };
    expect(distributeMacros({ ...base, goalType: 'maintain' }).proteinGrams).toBe(135);
    expect(distributeMacros({ ...base, goalType: 'lose' }).proteinGrams).toBe(150);
    expect(distributeMacros({ ...base, goalType: 'lose', preference: 'high_protein' }).proteinGrams).toBe(180);
  });

  it('limita o carboidrato a 25% das calorias em low carb', () => {
    const macros = distributeMacros({ calories: 2400, weightKg: 75, heightCm: 178, goalType: 'maintain', preference: 'low_carb' });
    expect(macros.carbsGrams * 4).toBeLessThanOrEqual(2400 * 0.25 + 4);
  });

  it('usa peso ajustado acima de IMC 30', () => {
    expect(referenceWeight(80, 180)).toBe(80);
    expect(referenceWeight(130, 180)).toBeCloseTo(81 + 0.25 * 49);
  });

  it('limita fibras e água', () => {
    const small = distributeMacros({ calories: 1200, weightKg: 45, heightCm: 150, goalType: 'lose', preference: 'balanced' });
    const large = distributeMacros({ calories: 4500, weightKg: 150, heightCm: 200, goalType: 'gain', preference: 'balanced' });
    expect([small.fiberGrams, small.waterMl]).toEqual([20, 1800]);
    expect([large.fiberGrams, large.waterMl]).toEqual([45, 4500]);
  });
});

describe('meta calórica', () => {
  it('converte a taxa semanal em déficit diário', () => {
    const { targets } = calculateTargets(makeProfile({ weeklyRatePercent: -0.5 }), 2500, 80);
    expect(targets.calories).toBe(2060); // 0,4 kg/sem × 1100 = 440 kcal
  });

  it('cenário 9: nunca prescreve abaixo do piso', () => {
    for (const [sex, floor] of [['female', 1200], ['male', 1500], ['other', 1350]] as const) {
      const result = calculateTargets(makeProfile({ sex, weeklyRatePercent: -1.5 }), 1600, 90);
      expect(result.targets.calories).toBe(floor);
      expect(result.hitCalorieFloor).toBe(true);
    }
  });

  it('avisa sobre déficit agressivo', () => {
    expect(calculateTargets(makeProfile({ weeklyRatePercent: -1 }), 2500, 80).aggressiveDeficitWarning).toBe(true);
    expect(calculateTargets(makeProfile({ weeklyRatePercent: -0.5 }), 2500, 80).aggressiveDeficitWarning).toBe(false);
  });

  it('na manutenção, corrige 100 kcal só quando sai da faixa da âncora', () => {
    const profile = makeProfile({ goalType: 'maintain', weeklyRatePercent: 0, maintenanceAnchorKg: 80 });
    expect(calculateTargets(profile, 2500, 80.5).targets.calories).toBe(2500);
    expect(calculateTargets(profile, 2500, 82).targets.calories).toBe(2400);
    expect(calculateTargets(profile, 2500, 78).targets.calories).toBe(2600);
  });
});
