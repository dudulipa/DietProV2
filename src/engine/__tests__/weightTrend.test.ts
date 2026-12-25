import { describe, expect, it } from 'vitest';
import { computeWeightTrend, effectiveAlpha } from '../weightTrend';

const at = (trend: number[], day: number) => trend[day] ?? Number.NaN;

describe('alfa efetivo', () => {
  it('cresce com o intervalo entre pesagens e tem teto', () => {
    expect(effectiveAlpha(1, 0)).toBeCloseTo(0.1);
    expect(effectiveAlpha(2, 0)).toBeCloseTo(0.19);
    expect(effectiveAlpha(3, 0)).toBe(0.25);
    expect(effectiveAlpha(14, 0)).toBe(0.25);
    expect(effectiveAlpha(15, 0)).toBe(0.5);
  });

  it('amortece só picos em pesagens próximas', () => {
    expect(effectiveAlpha(1, 1.5)).toBeCloseTo(0.075);
    expect(effectiveAlpha(1, -1.5)).toBeCloseTo(0.075);
    expect(effectiveAlpha(1, 1.2)).toBeCloseTo(0.1);
    expect(effectiveAlpha(5, 3)).toBe(0.25);
  });
});

describe('tendência de peso', () => {
  it('começa na primeira pesagem ou, sem ela, no peso do perfil', () => {
    expect(computeWeightTrend([72], 80)).toEqual([72]);
    expect(computeWeightTrend([null, null], 80)).toEqual([80, 80]);
  });

  it('cenário 4: pico de +1,5 kg por um dia move a tendência menos de 0,20 kg', () => {
    const weights = Array.from({ length: 30 }, (_, day) => (day === 20 ? 81.5 : 80));
    const trend = computeWeightTrend(weights, 80);
    expect(at(trend, 20) - 80).toBeCloseTo(0.1125, 4);
    expect(Math.max(...trend) - 80).toBeLessThan(0.2);
    expect(at(trend, 22)).toBeLessThan(at(trend, 20));
  });

  it('cenário 5: quatro dias sem pesagem mantêm a tendência e a volta usa alfa 0,25', () => {
    const trend = computeWeightTrend([80, null, null, null, null, 79], 80);
    expect(trend.slice(0, 5)).toEqual([80, 80, 80, 80, 80]);
    expect(at(trend, 5)).toBeCloseTo(79.75);
    expect(trend.every(Number.isFinite)).toBe(true);
  });

  it('cenário 8: após 20 dias sem pesagem reancora com alfa 0,50', () => {
    const trend = computeWeightTrend([80, ...Array.from({ length: 20 }, () => null), 76], 80);
    expect(at(trend, 20)).toBe(80);
    expect(at(trend, 21)).toBe(78);
  });

  it('é causal: uma pesagem nova não muda os dias anteriores', () => {
    const past = [80, 79.6, null, 79.9];
    expect(computeWeightTrend([...past, 75], 80).slice(0, 4)).toEqual(computeWeightTrend(past, 80));
  });
});
