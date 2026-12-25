import type { Table } from 'dexie';
import { z } from 'zod';
import type { BackupEnvelopeV1 } from '@/types/backup';
import type { DateKey } from '@/types/domain';
import { toCsv } from '@/utils/csv';
import { isDateKey, todayKey } from '@/utils/date';
import { totalsByDate, ZERO_TOTALS } from '@/utils/nutrition';
import { roundTo } from '@/utils/units';
import { db } from './database';
import { ensureTacoSeedLoaded } from './seed';

const amount = z.number().finite().nonnegative();
const text = z.string().max(500);
const id = z.string().min(1).max(200);
const dateKey = z.string().refine(isDateKey, 'data inválida');
const timestamp = z.string().datetime({ offset: true });
const confidence = z.enum(['bootstrapping', 'low', 'medium', 'high']);

const targets = z.object({
  calories: amount,
  proteinGrams: amount,
  carbsGrams: amount,
  fatGrams: amount,
  fiberGrams: amount,
  waterMl: amount,
});

const nutrients = z.object({
  calories: amount,
  protein: amount,
  carbs: amount,
  fat: amount,
  saturatedFat: amount.optional(),
  fiber: amount.optional(),
  sodiumMg: amount.optional(),
});

const profile = z.object({
  id: z.literal('default'),
  name: text,
  sex: z.enum(['male', 'female', 'other']),
  birthYear: z.number().int().min(1900).max(2100),
  heightCm: z.number().min(100).max(250),
  initialWeightKg: z.number().positive().max(500),
  activityLevel: z.enum(['sedentary', 'light', 'moderate', 'very_active', 'athlete']),
  goalType: z.enum(['lose', 'maintain', 'gain']),
  weeklyRatePercent: z.number().min(-3).max(3),
  maintenanceAnchorKg: z.number().positive().optional(),
  macroPreference: z.enum(['balanced', 'high_protein', 'low_carb', 'low_fat']),
  customTdeeOverride: z.number().positive().optional(),
  bootstrapTdee: z.number().positive(),
  currentTargets: targets,
  checkInDay: z.union([z.literal(0), z.literal(1), z.literal(2), z.literal(3), z.literal(4), z.literal(5), z.literal(6)]),
  weightUnit: z.enum(['kg', 'lb']),
  remindersEnabled: z.boolean(),
  reminderTime: z.string().regex(/^\d{2}:\d{2}$/).optional(),
  onboardingCompleted: z.boolean(),
  createdAt: timestamp,
  updatedAt: timestamp,
});

const food = z.object({
  id,
  name: text.min(1),
  brand: text.optional(),
  normalizedName: text,
  searchTokens: z.array(text),
  barcode: text.optional(),
  source: z.enum(['taco', 'openfoodfacts', 'custom', 'recipe']),
  unitType: z.enum(['g', 'ml']),
  per100g: nutrients,
  servingSizes: z.array(
    z.object({ id, label: text, grams: z.number().positive(), isDefault: z.boolean().optional() }),
  ),
  isFavorite: z.boolean(),
  useCount: amount,
  lastUsedAt: timestamp.optional(),
  recipeIngredients: z
    .array(z.object({ foodId: id, foodName: text, grams: amount, nutrientsSnapshot: nutrients }))
    .optional(),
  recipeServingsCount: z.number().positive().optional(),
  recipeFinalWeightGrams: z.number().positive().optional(),
  createdAt: timestamp,
  updatedAt: timestamp,
});

const foodLog = z.object({
  id,
  date: dateKey,
  mealSlot: z.enum(['breakfast', 'lunch', 'snack', 'dinner', 'supper']),
  foodId: id.optional(),
  isQuickAdd: z.boolean(),
  foodName: text,
  brand: text.optional(),
  servingLabel: text,
  grams: amount,
  calories: amount,
  protein: amount,
  carbs: amount,
  fat: amount,
  fiber: amount,
  sodiumMg: amount,
  createdAt: timestamp,
});

const dayLog = z.object({
  date: dateKey,
  status: z.enum(['complete', 'incomplete', 'fasting']),
  waterMl: amount,
  note: text.optional(),
  updatedAt: timestamp,
});

const weightLog = z.object({
  date: dateKey,
  weightKg: z.number().positive().max(500),
  waistCm: z.number().positive().optional(),
  bodyFatPercent: z.number().min(0).max(100).optional(),
  note: text.optional(),
  createdAt: timestamp,
  updatedAt: timestamp,
});

const checkIn = z.object({
  id,
  date: dateKey,
  periodStart: dateKey,
  periodEnd: dateKey,
  previousTdee: z.number().finite(),
  newTdee: z.number().finite(),
  tdeeDelta: z.number().finite(),
  startTrendWeightKg: z.number().finite(),
  endTrendWeightKg: z.number().finite(),
  avgCaloriesLogged: amount,
  loggedDaysCount: amount,
  weighInsCount: amount,
  confidence,
  previousTargets: targets,
  proposedTargets: targets,
  appliedTargets: targets,
  userAccepted: z.boolean(),
  explanationPtBr: z.string().max(5000),
  createdAt: timestamp,
});

const envelopeSchema: z.ZodType<BackupEnvelopeV1> = z.object({
  app: z.literal('macropulse'),
  schemaVersion: z.literal(1),
  exportedAt: timestamp,
  data: z.object({
    profile: profile.nullable(),
    foods: z.array(food),
    foodLogs: z.array(foodLog),
    dayLogs: z.array(dayLog),
    weightLogs: z.array(weightLog),
    checkIns: z.array(checkIn),
  }),
});

export async function createBackup(): Promise<BackupEnvelopeV1> {
  const [profileRow, foods, foodLogs, dayLogs, weightLogs, checkIns] = await db.transaction('r', db.tables, () =>
    Promise.all([
      db.profile.get('default'),
      // O catálogo TACO intocado volta sozinho pelo seed; só vai no arquivo o que o usuário mudou.
      db.foods.filter((item) => item.source !== 'taco' || item.isFavorite || item.useCount > 0).toArray(),
      db.foodLogs.toArray(),
      db.dayLogs.toArray(),
      db.weightLogs.toArray(),
      db.checkIns.toArray(),
    ]),
  );
  return {
    app: 'macropulse',
    schemaVersion: 1,
    exportedAt: new Date().toISOString(),
    data: { profile: profileRow ?? null, foods, foodLogs, dayLogs, weightLogs, checkIns },
  };
}

export class InvalidBackupError extends Error {}

/** Valida o arquivo sem tocar no banco. */
export function parseBackup(rawText: string): BackupEnvelopeV1 {
  let json: unknown;
  try {
    json = JSON.parse(rawText);
  } catch {
    throw new InvalidBackupError('O arquivo não é um JSON válido. Ele pode estar incompleto ou corrompido.');
  }
  const result = envelopeSchema.safeParse(json);
  if (!result.success) {
    const issue = result.error.issues[0];
    const where = issue?.path.length ? ` (campo ${issue.path.join('.')})` : '';
    throw new InvalidBackupError(`O arquivo não é um backup válido do MacroPulse${where}.`);
  }
  return result.data;
}

export type ImportMode = 'replace' | 'merge';

/** Ao mesclar, vence a versão mais recente de cada registro. */
async function mergeRows<T extends { updatedAt?: string; createdAt?: string }, K>(
  table: Table<T, K>,
  rows: T[],
  keyOf: (row: T) => K,
): Promise<void> {
  const stamp = (row: T) => Date.parse(row.updatedAt ?? row.createdAt ?? '') || 0;
  const existing = await table.bulkGet(rows.map(keyOf));
  await table.bulkPut(
    rows.filter((row, index) => {
      const current = existing[index];
      return !current || stamp(row) > stamp(current);
    }),
  );
}

export async function importBackup({ data }: BackupEnvelopeV1, mode: ImportMode): Promise<void> {
  await db.transaction('rw', db.tables, async () => {
    if (mode === 'replace') await Promise.all(db.tables.map((table) => table.clear()));
    await mergeRows(db.profile, data.profile ? [data.profile] : [], (row) => row.id);
    await mergeRows(db.foods, data.foods, (row) => row.id);
    await mergeRows(db.foodLogs, data.foodLogs, (row) => row.id);
    await mergeRows(db.dayLogs, data.dayLogs, (row) => row.date);
    await mergeRows(db.weightLogs, data.weightLogs, (row) => row.date);
    await mergeRows(db.checkIns, data.checkIns, (row) => row.id);
  });
  if (mode === 'replace') await ensureTacoSeedLoaded();
}

export async function validateAndImportBackupJson(rawText: string, mode: ImportMode): Promise<void> {
  await importBackup(parseBackup(rawText), mode);
}

export type CsvKind = 'daily' | 'foods' | 'weights';

const MEAL_NAMES = { breakfast: 'Café da manhã', lunch: 'Almoço', snack: 'Lanche', dinner: 'Jantar', supper: 'Ceia' };
const STATUS_NAMES = { complete: 'Completo', incomplete: 'Incompleto', fasting: 'Jejum' };

export async function buildHistoryCsv(kind: CsvKind): Promise<string> {
  const [foodLogs, dayLogs, weightLogs] = await Promise.all([
    db.foodLogs.orderBy('date').toArray(),
    db.dayLogs.toArray(),
    db.weightLogs.orderBy('date').toArray(),
  ]);

  if (kind === 'weights') {
    return toCsv(
      ['Data', 'Peso (kg)', 'Cintura (cm)', 'Gordura corporal (%)', 'Nota'],
      weightLogs.map((log) => [log.date, log.weightKg, log.waistCm, log.bodyFatPercent, log.note]),
    );
  }
  if (kind === 'foods') {
    return toCsv(
      ['Data', 'Refeição', 'Alimento', 'Marca', 'Porção', 'Gramas', 'Calorias (kcal)', 'Proteínas (g)', 'Carboidratos (g)', 'Gorduras (g)', 'Fibras (g)', 'Sódio (mg)'],
      foodLogs.map((e) => [e.date, MEAL_NAMES[e.mealSlot], e.foodName, e.brand, e.servingLabel, e.grams, e.calories, e.protein, e.carbs, e.fat, e.fiber, e.sodiumMg]),
    );
  }

  const byDate = totalsByDate(foodLogs);
  const days = new Map(dayLogs.map((day) => [day.date, day]));
  const weights = new Map(weightLogs.map((log) => [log.date, log.weightKg]));
  const dates: DateKey[] = [...new Set([...byDate.keys(), ...days.keys(), ...weights.keys()])].sort();
  return toCsv(
    ['Data', 'Situação', 'Calorias (kcal)', 'Proteínas (g)', 'Carboidratos (g)', 'Gorduras (g)', 'Fibras (g)', 'Sódio (mg)', 'Água (ml)', 'Peso (kg)'],
    dates.map((date) => {
      const logged = byDate.get(date);
      const day = days.get(date);
      const status = logged || (day && day.status !== 'complete') ? STATUS_NAMES[day?.status ?? 'complete'] : 'Sem registro';
      const total = logged ?? ZERO_TOTALS;
      const values = [total.calories, total.protein, total.carbs, total.fat, total.fiber, total.sodiumMg];
      return [date, status, ...values.map((value) => roundTo(value, 1)), day?.waterMl ?? 0, weights.get(date)];
    }),
  );
}

function downloadFile(name: string, content: string, type: string): void {
  const url = URL.createObjectURL(new Blob([content], { type }));
  const link = Object.assign(document.createElement('a'), { href: url, download: name });
  link.click();
  // O Safari lê o blob depois do clique; revogar na hora cancelaria o download.
  setTimeout(() => URL.revokeObjectURL(url), 60_000);
}

export async function exportBackupJson(): Promise<void> {
  const backup = await createBackup();
  downloadFile(`macropulse-backup-${todayKey()}.json`, JSON.stringify(backup), 'application/json');
}

const CSV_FILES: Record<CsvKind, string> = { daily: 'resumo-diario', foods: 'alimentos', weights: 'pesagens' };

export async function exportHistoryCsv(kind: CsvKind): Promise<void> {
  downloadFile(`macropulse-${CSV_FILES[kind]}-${todayKey()}.csv`, await buildHistoryCsv(kind), 'text/csv;charset=utf-8');
}

export async function resetAllUserData(): Promise<void> {
  await db.transaction('rw', db.tables, () => Promise.all(db.tables.map((table) => table.clear())));
  await ensureTacoSeedLoaded();
}
