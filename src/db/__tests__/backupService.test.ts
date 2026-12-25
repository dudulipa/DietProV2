import { beforeEach, describe, expect, it } from 'vitest';
import tacoSeed from '@/data/tacoSeed.json';
import { makeEntry, makeProfile, makeWeight } from '@/test/factories';
import type { CheckInRecord } from '@/types/domain';
import { buildHistoryCsv, createBackup, InvalidBackupError, resetAllUserData, validateAndImportBackupJson } from '../backupService';
import { db } from '../database';
import { addFoodEntry, addWater } from '../repositories/foodLogRepo';
import { saveCustomFood, saveRecipe, toggleFavorite } from '../repositories/foodRepo';
import { ensureTacoSeedLoaded } from '../seed';

const profile = makeProfile();
const checkIn: CheckInRecord = {
  id: 'check-1',
  date: '2026-01-12',
  periodStart: '2026-01-06',
  periodEnd: '2026-01-12',
  previousTdee: 2200,
  newTdee: 2240,
  tdeeDelta: 40,
  startTrendWeightKg: 70,
  endTrendWeightKg: 69.6,
  avgCaloriesLogged: 1850,
  loggedDaysCount: 7,
  weighInsCount: 6,
  confidence: 'high',
  previousTargets: profile.currentTargets,
  proposedTargets: profile.currentTargets,
  appliedTargets: profile.currentTargets,
  userAccepted: true,
  explanationPtBr: 'Tudo certo.',
  createdAt: '2026-01-12T12:00:00.000Z',
};

async function dump() {
  const { data } = await createBackup();
  const sort = <T extends { id?: string; date?: string }>(rows: T[]) =>
    rows.toSorted((a, b) => (a.id ?? a.date ?? '').localeCompare(b.id ?? b.date ?? ''));
  return { ...data, foods: sort(data.foods), foodLogs: sort(data.foodLogs) };
}

beforeEach(async () => {
  await Promise.all(db.tables.map((table) => table.clear()));
  await ensureTacoSeedLoaded();
  await db.profile.put(profile);
  await db.checkIns.put(checkIn);
  await db.weightLogs.bulkPut([makeWeight('2026-01-01', 70), { ...makeWeight('2026-01-02', 69.8), waistCm: 80, note: 'após treino; manhã' }]);
  await db.foodLogs.put(makeEntry('2026-01-01', 500, { foodName: 'Pão com "requeijão"', mealSlot: 'breakfast' }));
  await addWater('2026-01-01', 750);
  const custom = await saveCustomFood({
    name: 'Granola caseira',
    barcode: '7891000100103',
    unitType: 'g',
    per100g: { calories: 420, protein: 10, carbs: 60, fat: 14, fiber: 8 },
    servingSizes: [{ id: 'p', label: '1 porção', grams: 40, isDefault: true }],
  });
  await saveRecipe({
    name: 'Mix',
    ingredients: [{ foodId: custom.id, foodName: custom.name, grams: 200, nutrientsSnapshot: custom.per100g }],
    servingsCount: 5,
  });
  await addFoodEntry({ date: '2026-01-02', mealSlot: 'snack', food: custom, grams: 40, servingLabel: '1 porção' });
  const avocado = await db.foods.get('taco_abacate');
  if (avocado) await toggleFavorite(avocado);
});

describe('backup JSON', () => {
  it('restaura 100% dos registros após exportar, resetar e importar', async () => {
    const before = await dump();
    const file = JSON.stringify(await createBackup());

    await resetAllUserData();
    expect(await db.profile.count()).toBe(0);
    expect(await db.foodLogs.count()).toBe(0);
    expect(await db.foods.count()).toBe(tacoSeed.length);

    await validateAndImportBackupJson(file, 'replace');
    expect(await dump()).toEqual(before);
    expect(await db.foods.count()).toBe(tacoSeed.length + 2);
    expect((await db.foods.get('taco_abacate'))?.isFavorite).toBe(true);
  });

  it('não leva o catálogo TACO intocado no arquivo', async () => {
    const { data } = await createBackup();
    expect(data.foods.map((food) => food.name).sort()).toEqual(['Abacate', 'Granola caseira', 'Mix']);
  });

  it('ao mesclar, mantém o registro mais recente e acrescenta o que falta', async () => {
    const file = JSON.stringify(await createBackup());
    await db.weightLogs.put({ ...makeWeight('2026-01-01', 71.5), updatedAt: '2026-02-01T10:00:00.000Z' });
    await db.weightLogs.delete('2026-01-02');
    await db.weightLogs.put(makeWeight('2026-01-03', 69.5));

    await validateAndImportBackupJson(file, 'merge');
    expect((await db.weightLogs.toArray()).map((log) => [log.date, log.weightKg])).toEqual([
      ['2026-01-01', 71.5],
      ['2026-01-02', 69.8],
      ['2026-01-03', 69.5],
    ]);
  });

  it('rejeita arquivos inválidos sem tocar no banco', async () => {
    const before = await dump();
    const valid = await createBackup();
    const badFiles = [
      '{"app":"macropulse", "data":',
      '[]',
      JSON.stringify({ ...valid, app: 'outro-app' }),
      JSON.stringify({ ...valid, schemaVersion: 2 }),
      JSON.stringify({ ...valid, data: { ...valid.data, weightLogs: [{ ...makeWeight('2026-02-30', 70) }] } }),
      JSON.stringify({ ...valid, data: { ...valid.data, foodLogs: [makeEntry('2026-01-01', -10)] } }),
    ];
    for (const file of badFiles) {
      await expect(validateAndImportBackupJson(file, 'replace')).rejects.toBeInstanceOf(InvalidBackupError);
    }
    expect(await dump()).toEqual(before);
  });
});

describe('CSV', () => {
  it('preserva acentos e escapa aspas e separadores para o Excel', async () => {
    const foods = await buildHistoryCsv('foods');
    expect(foods.startsWith('\uFEFFData;Refeição;')).toBe(true);
    expect(foods).toContain('2026-01-01;Café da manhã;"Pão com ""requeijão""";');
    expect(await buildHistoryCsv('weights')).toContain('2026-01-02;69,8;80;;"após treino; manhã"');
  });

  it('resume cada dia com água e peso', async () => {
    const [, first] = (await buildHistoryCsv('daily')).split('\r\n');
    expect(first).toBe('2026-01-01;Completo;500;0;0;0;0;0;750;70');
  });

  it('neutraliza fórmulas em nomes de alimentos', async () => {
    await db.foodLogs.put(makeEntry('2026-01-05', 10, { foodName: '=HYPERLINK("x")' }));
    expect(await buildHistoryCsv('foods')).toContain(`"'=HYPERLINK(""x"")"`);
  });
});
