import { beforeEach, describe, expect, it } from 'vitest';
import tacoSeed from '@/data/tacoSeed.json';
import type { FoodItem } from '@/types/domain';
import { db } from '../database';
import { addFoodEntry, addWater, copyMeal, getDayEntries, setDayStatus } from '../repositories/foodLogRepo';
import { deleteFood, saveCustomFood, saveRecipe, searchFoods, toggleFavorite } from '../repositories/foodRepo';
import { ensureTacoSeedLoaded } from '../seed';

const names = async (query: string) => (await searchFoods(query)).map((food) => food.name);

async function getFood(id: string): Promise<FoodItem> {
  const food = await db.foods.get(id);
  if (!food) throw new Error(`alimento ausente: ${id}`);
  return food;
}

beforeEach(async () => {
  await Promise.all(db.tables.map((table) => table.clear()));
  await ensureTacoSeedLoaded();
});

describe('catálogo TACO', () => {
  it('tem pelo menos 120 alimentos com ids únicos e números válidos', () => {
    expect(tacoSeed.length).toBeGreaterThanOrEqual(120);
    expect(new Set(tacoSeed.map((food) => food.id)).size).toBe(tacoSeed.length);
    for (const food of tacoSeed) {
      for (const value of Object.values(food.per100g)) {
        expect(Number.isFinite(value) && value >= 0, food.name).toBe(true);
      }
      const { protein, carbs, fat } = food.per100g;
      expect(protein + carbs + fat, food.name).toBeLessThanOrEqual(103);
      expect(food.servingSizes.every((serving) => serving.grams > 0), food.name).toBe(true);
      expect(food.servingSizes.filter((s) => 'isDefault' in s && s.isDefault), food.name).toHaveLength(1);
    }
  });

  it('é idempotente e não desfaz favoritos', async () => {
    await toggleFavorite(await getFood('taco_abacate'));
    await Promise.all([ensureTacoSeedLoaded(), ensureTacoSeedLoaded()]);
    expect(await db.foods.count()).toBe(tacoSeed.length);
    expect((await getFood('taco_abacate')).isFavorite).toBe(true);
  });
});

describe('busca', () => {
  it('ignora acentos e maiúsculas', async () => {
    expect(await names('feijao')).toContain('Feijão carioca cozido');
    expect((await names('PAO FRANCES'))[0]).toBe('Pão francês');
  });

  it('tolera um erro de digitação', async () => {
    expect(await names('banna')).toContain('Banana-prata');
    expect(await names('brocolus')).toContain('Brócolis cozido');
    expect(await names('frngo grelhado')).toContain('Peito de frango grelhado');
  });

  it('não devolve nada para termo inexistente', async () => {
    expect(await names('xyzwk')).toEqual([]);
  });

  it('ordena favorito, depois recente, depois personalizado, depois TACO', async () => {
    await saveCustomFood({ name: 'Arroz da vó', unitType: 'g', per100g: { calories: 150, protein: 3, carbs: 30, fat: 2 }, servingSizes: [] });
    await addFoodEntry({ date: '2026-01-01', mealSlot: 'lunch', food: await getFood('taco_arroz_integral_cozido'), grams: 100, servingLabel: '100 g' });
    await toggleFavorite(await getFood('taco_arroz_carreteiro'));
    expect((await names('arroz')).slice(0, 4)).toEqual([
      'Arroz carreteiro',
      'Arroz integral cozido',
      'Arroz da vó',
      'Arroz branco cozido',
    ]);
  });

  it('põe o casamento exato acima de um favorito só parecido', async () => {
    await toggleFavorite(await getFood('taco_castanha_do_para'));
    expect((await names('pera'))[0]).toBe('Pera Williams');
  });
});

describe('receitas', () => {
  it('concentra os nutrientes quando o prato perde água na cocção', async () => {
    const rice = await getFood('taco_arroz_branco_cozido');
    const ingredient = { foodId: rice.id, foodName: rice.name, grams: 1000, nutrientsSnapshot: rice.per100g };
    const raw = await saveRecipe({ name: 'Sem perda', ingredients: [ingredient], servingsCount: 4 });
    const reduced = await saveRecipe({ name: 'Reduzida', ingredients: [ingredient], servingsCount: 4, finalWeightGrams: 800 });

    expect(raw.per100g.calories).toBe(128);
    expect(raw.servingSizes[0]?.grams).toBe(250);
    expect(reduced.per100g.calories).toBe(160);
    expect(reduced.servingSizes[0]).toMatchObject({ label: '1 porção (200 g)', grams: 200 });
    // As calorias da porção não mudam: só a água saiu.
    expect((reduced.per100g.calories * 200) / 100).toBe((raw.per100g.calories * 250) / 100);
  });
});

describe('diário', () => {
  it('mantém o histórico intacto quando o alimento é editado ou excluído', async () => {
    const draft = { name: 'Bolo', unitType: 'g' as const, per100g: { calories: 300, protein: 5, carbs: 50, fat: 9 }, servingSizes: [] };
    const cake = await saveCustomFood(draft);
    await addFoodEntry({ date: '2026-01-01', mealSlot: 'snack', food: cake, grams: 50, servingLabel: '50 g' });
    await saveCustomFood({ ...draft, per100g: { ...draft.per100g, calories: 999 } }, cake);
    await deleteFood(cake.id);
    expect(await getDayEntries('2026-01-01')).toMatchObject([{ foodName: 'Bolo', calories: 150, protein: 2.5 }]);
  });

  it('copia só a refeição pedida, com ids novos', async () => {
    const rice = await getFood('taco_arroz_branco_cozido');
    const base = { date: '2026-01-01', food: rice, grams: 100, servingLabel: '100 g' };
    await addFoodEntry({ ...base, mealSlot: 'lunch' });
    await addFoodEntry({ ...base, mealSlot: 'dinner' });
    const ids = await copyMeal('2026-01-01', '2026-01-02', 'lunch');
    const copied = await getDayEntries('2026-01-02');
    expect(copied.map((entry) => entry.id)).toEqual(ids);
    expect(copied).toMatchObject([{ mealSlot: 'lunch', calories: 128 }]);
    expect(await db.foodLogs.count()).toBe(3);
  });

  it('água não fica negativa nem apaga a situação do dia', async () => {
    await setDayStatus('2026-01-01', 'fasting');
    await addWater('2026-01-01', 250);
    await addWater('2026-01-01', -500);
    expect(await db.dayLogs.get('2026-01-01')).toMatchObject({ status: 'fasting', waterMl: 0 });
  });
});
