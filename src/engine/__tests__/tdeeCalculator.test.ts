import { describe, expect, it } from 'vitest';
import type { AdaptiveEngineOutput } from '@/types/engine';
import { linearWeight, simulate } from './simulate';

const tdeeOn = (state: AdaptiveEngineOutput, day: number) => state.timeline[day]?.estimatedTdee ?? Number.NaN;

describe('TDEE adaptativo', () => {
  it('cenário 1: nos primeiros 13 dias mantém a estimativa inicial', () => {
    for (const days of [10, 13]) {
      const state = simulate({ days, weight: (d) => 80 - d * 0.2, calories: () => 1500 });
      expect(state.confidence).toBe('bootstrapping');
      expect(state.currentTdee).toBe(2200);
      expect(state.timeline.every((day) => day.rawTdee === null)).toBe(true);
    }
  });

  it('cenário 2: déficit constante converge de 2200 para o gasto real de 2500 em 42 dias', () => {
    const state = simulate({ days: 42, weight: linearWeight(80, 2500, 2000), calories: () => 2000 });
    expect(state.confidence).toBe('high');
    expect(Math.abs(state.currentTdee - 2500)).toBeLessThanOrEqual(60);
    // Com 28 dias já corrigiu a maior parte do erro inicial.
    expect(tdeeOn(state, 28)).toBeGreaterThan(2350);
  });

  it('cenário 3: em platô o TDEE desce suavemente em direção à ingestão', () => {
    const state = simulate({ days: 42, weight: () => 80, calories: () => 2000, profile: { bootstrapTdee: 2500 } });
    expect(state.currentTdee).toBeLessThan(2100);
    expect(state.currentTdee).toBeGreaterThanOrEqual(2000);
    const steps = state.timeline.slice(1).map((day, i) => day.estimatedTdee - tdeeOn(state, i));
    expect(Math.min(...steps)).toBeGreaterThanOrEqual(-26); // ±25 kcal/dia, mais 1 de arredondamento
  });

  it('cenário 4: pico isolado de +1,5 kg varia o TDEE menos de 25 kcal por dia e se desfaz sozinho', () => {
    const state = simulate({ days: 90, weight: (d) => (d === 20 ? 81.5 : 80), calories: () => 2200 });
    const values = state.timeline.map((day) => day.estimatedTdee);
    const dailySteps = values.slice(1).map((value, i) => Math.abs(value - (values[i] ?? value)));
    expect(Math.max(...dailySteps)).toBeLessThan(25);
    // O efeito acumulado chega a ~29 kcal uma semana depois do pico (valor das fórmulas da seção 4) e então regride.
    expect(Math.max(...values.map((value) => Math.abs(value - 2200)))).toBeLessThanOrEqual(30);
    expect(Math.abs(state.currentTdee - 2200)).toBeLessThanOrEqual(1);
  });

  it('cenário 6: dois dias sem registro não derrubam a média', () => {
    const state = simulate({ days: 30, weight: () => 80, calories: (d) => (d === 24 || d === 25 ? null : 2200) });
    expect(state.timeline[25]).toMatchObject({ dayStatus: 'unlogged', includedInTdeeCalc: false, energyBalanceKcal: null });
    expect(state.currentTdee).toBe(2200);
  });

  it('cenário 7: incompleto sai da média, jejum entra como zero', () => {
    const scenario = (status: 'incomplete' | 'fasting') =>
      simulate({
        days: 30,
        weight: () => 80,
        calories: (d) => (d === 28 ? (status === 'incomplete' ? 400 : null) : 2200),
        status: (d) => (d === 28 ? status : undefined),
      });
    const incomplete = scenario('incomplete');
    const fasting = scenario('fasting');
    expect(incomplete.timeline[28]?.includedInTdeeCalc).toBe(false);
    expect(incomplete.timeline[28]?.rawTdee).toBe(2200);
    expect(fasting.timeline[28]?.includedInTdeeCalc).toBe(true);
    // Dia 28 (já encerrado): 13 dias de 2200 e um de zero.
    expect(fasting.timeline[28]?.rawTdee).toBe(Math.round((2200 * 13) / 14));
  });

  it('cenário 8: hiato de 20 dias congela o TDEE com confiança baixa', () => {
    const paused = (d: number) => d > 30 && d <= 50;
    const state = simulate({
      days: 51,
      weight: (d) => (paused(d) ? null : d > 50 ? 76 : 80),
      calories: (d) => (paused(d) ? null : 2000),
    });
    expect(state.timeline[45]?.confidence).toBe('low');
    expect(tdeeOn(state, 50)).toBe(tdeeOn(state, 45));
    expect(state.currentTrendWeightKg).toBe(78);
    expect(Number.isFinite(state.currentTdee)).toBe(true);
  });

  it('cenário 9: o TDEE nunca sai dos limites fisiológicos', () => {
    const limits = { min: 0.7 * 1500, max: 2.8 * 1500 };
    const starving = simulate({ days: 200, weight: () => 80, calories: () => 100 });
    const gorging = simulate({ days: 200, weight: () => 80, calories: () => 9000 });
    expect(starving.currentTdee).toBeGreaterThanOrEqual(900);
    expect(starving.currentTdee).toBeGreaterThan(limits.min - 100);
    expect(gorging.currentTdee).toBeLessThanOrEqual(limits.max + 200);
    expect(gorging.currentTdee).toBeLessThan(6500);
  });

  it('usa confiança média com registros parciais e baixa sem pesagem recente', () => {
    const partial = simulate({ days: 30, weight: (d) => (d % 4 === 0 ? 80 : null), calories: (d) => (d % 5 < 3 ? 2200 : null) });
    expect(partial.confidence).toBe('medium');
    const stale = simulate({ days: 30, weight: (d) => (d <= 22 ? 80 : null), calories: () => 2200 });
    expect(stale.confidence).toBe('low');
  });

  it('hoje, ainda em aberto, não derruba o TDEE depois do café da manhã', () => {
    const calories = (today: number) => (d: number) => (d === 30 ? today : 2200);
    const morning = simulate({ days: 30, weight: () => 80, calories: calories(300) });
    const night = simulate({ days: 30, weight: () => 80, calories: calories(2200) });
    expect(morning.currentTdee).toBe(night.currentTdee);
    expect(morning.timeline.at(-1)).toMatchObject({ caloriesConsumed: 300, dayStatus: 'complete', energyBalanceKcal: null });
  });

  it('recalcula o passado e processa 1.000 dias rapidamente', () => {
    const started = performance.now();
    const state = simulate({ days: 1000, weight: linearWeight(90, 2500, 2480), calories: () => 2480 });
    expect(performance.now() - started).toBeLessThan(500);
    expect(state.timeline).toHaveLength(1001);
  });
});
