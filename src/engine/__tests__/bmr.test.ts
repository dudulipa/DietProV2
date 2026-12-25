import { describe, expect, it } from 'vitest';
import { calculateBmr, calculateBootstrapTdee, tdeeLimits } from '../bmr';

const base = { birthYear: 1996, heightCm: 180, initialWeightKg: 80 };

describe('Mifflin-St Jeor', () => {
  it('calcula cada sexo biológico', () => {
    expect(calculateBmr({ ...base, sex: 'male' }, 2026)).toBe(1780);
    expect(calculateBmr({ ...base, sex: 'female' }, 2026)).toBe(1614);
    expect(calculateBmr({ ...base, sex: 'other' }, 2026)).toBe(1697);
  });

  it('limita a idade entre 15 e 100 anos', () => {
    expect(calculateBmr({ ...base, birthYear: 2020, sex: 'male' }, 2026)).toBe(800 + 1125 - 75 + 5);
    expect(calculateBmr({ ...base, birthYear: 1900, sex: 'male' }, 2026)).toBe(800 + 1125 - 500 + 5);
  });

  it('aplica o fator de atividade e arredonda para dezenas', () => {
    expect(calculateBootstrapTdee({ ...base, sex: 'male', activityLevel: 'moderate' }, 2026)).toBe(2760);
  });

  it('respeita o TDEE informado pelo usuário', () => {
    const input = { ...base, sex: 'male' as const, activityLevel: 'moderate' as const, customTdeeOverride: 2915 };
    expect(calculateBootstrapTdee(input, 2026)).toBe(2915);
  });

  it('define limites fisiológicos', () => {
    expect(tdeeLimits(1780)).toEqual({ min: 1246, max: 4984 });
    expect(tdeeLimits(1000)).toEqual({ min: 900, max: 2800 });
    expect(tdeeLimits(3000).max).toBe(6500);
  });
});
