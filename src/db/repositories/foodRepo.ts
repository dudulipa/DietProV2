import type { FoodItem, FoodSource, NutrientsPer100g, RecipeIngredient, ServingSize } from '@/types/domain';
import { fuzzyScore, normalizeText, tokenize } from '@/utils/text';
import { roundTo } from '@/utils/units';
import { db } from '../database';

export type FoodFilter = 'all' | 'recent' | 'favorites' | 'mine' | 'recipes';

const matchesFilter: Record<FoodFilter, (food: FoodItem) => boolean> = {
  all: () => true,
  recent: (food) => food.lastUsedAt !== undefined,
  favorites: (food) => food.isFavorite,
  mine: (food) => food.source === 'custom',
  recipes: (food) => food.source === 'recipe',
};

const SOURCE_TIER: Record<FoodSource, number> = { custom: 2, recipe: 2, taco: 1, openfoodfacts: 0 };

const tierOf = (food: FoodItem) => (food.isFavorite ? 4 : food.lastUsedAt ? 3 : SOURCE_TIER[food.source]);

/**
 * Busca em memória sobre o catálogo local.
 * Ordem: casamento exato/prefixo antes de aproximado; depois
 * favoritos > recentes > meus/receitas > TACO > cache Open Food Facts.
 */
export function rankFoods(foods: FoodItem[], query: string, filter: FoodFilter = 'all', limit = 60): FoodItem[] {
  const queryTokens = tokenize(query);
  return foods
    .filter(matchesFilter[filter])
    .map((food) => ({ food, score: queryTokens.length ? fuzzyScore(queryTokens, food.searchTokens) : 3 }))
    .filter(({ score }) => score > 0)
    .sort(
      (a, b) =>
        Number(b.score >= 3) - Number(a.score >= 3) ||
        tierOf(b.food) - tierOf(a.food) ||
        b.score - a.score ||
        (b.food.lastUsedAt ?? '').localeCompare(a.food.lastUsedAt ?? '') ||
        a.food.name.localeCompare(b.food.name, 'pt-BR'),
    )
    .slice(0, limit)
    .map(({ food }) => food);
}

export const searchFoods = async (query: string, filter?: FoodFilter): Promise<FoodItem[]> =>
  rankFoods(await db.foods.toArray(), query, filter);

export const findFoodByBarcode = (barcode: string): Promise<FoodItem | undefined> =>
  db.foods.where('barcode').equals(barcode).first();

export type FoodDraft = Pick<FoodItem, 'name' | 'brand' | 'barcode' | 'unitType' | 'per100g' | 'servingSizes'>;

/** Preenche campos de busca e metadados; com `existing`, preserva favorito e histórico de uso. */
export function buildFood(draft: FoodDraft, source: FoodSource, existing?: FoodItem): FoodItem {
  const now = new Date().toISOString();
  return {
    isFavorite: false,
    useCount: 0,
    createdAt: now,
    ...existing,
    ...draft,
    id: existing?.id ?? crypto.randomUUID(),
    source,
    normalizedName: normalizeText(draft.name),
    searchTokens: tokenize(`${draft.name} ${draft.brand ?? ''}`),
    updatedAt: now,
  };
}

export async function saveCustomFood(draft: FoodDraft, existing?: FoodItem): Promise<FoodItem> {
  const food = buildFood(draft, 'custom', existing);
  await db.foods.put(food);
  return food;
}

export interface RecipeDraft {
  name: string;
  ingredients: RecipeIngredient[];
  servingsCount: number;
  finalWeightGrams?: number;
}

/** Nutrientes por 100 g do prato pronto; o peso final reflete a água perdida (ou ganha) na cocção. */
export function computeRecipe({ ingredients, servingsCount, finalWeightGrams }: Omit<RecipeDraft, 'name'>): {
  per100g: NutrientsPer100g;
  totalGrams: number;
  servingGrams: number;
} {
  const rawGrams = ingredients.reduce((sum, item) => sum + item.grams, 0);
  const totalGrams = finalWeightGrams || rawGrams;
  const per100 = (key: keyof NutrientsPer100g) => {
    const total = ingredients.reduce((sum, item) => sum + ((item.nutrientsSnapshot[key] ?? 0) * item.grams) / 100, 0);
    return totalGrams > 0 ? roundTo((total / totalGrams) * 100, 2) : 0;
  };
  return {
    totalGrams,
    servingGrams: roundTo(totalGrams / Math.max(1, servingsCount), 1),
    per100g: {
      calories: per100('calories'),
      protein: per100('protein'),
      carbs: per100('carbs'),
      fat: per100('fat'),
      saturatedFat: per100('saturatedFat'),
      fiber: per100('fiber'),
      sodiumMg: per100('sodiumMg'),
    },
  };
}

export async function saveRecipe(draft: RecipeDraft, existing?: FoodItem): Promise<FoodItem> {
  const { per100g, servingGrams } = computeRecipe(draft);
  const servingSizes: ServingSize[] = [
    { id: 'serving', label: `1 porção (${servingGrams.toLocaleString('pt-BR')} g)`, grams: servingGrams, isDefault: true },
    { id: '100', label: '100 g', grams: 100 },
  ];
  const food: FoodItem = {
    ...buildFood({ name: draft.name, unitType: 'g', per100g, servingSizes }, 'recipe', existing),
    recipeIngredients: draft.ingredients,
    recipeServingsCount: draft.servingsCount,
    recipeFinalWeightGrams: draft.finalWeightGrams,
  };
  await db.foods.put(food);
  return food;
}

export async function toggleFavorite(food: FoodItem): Promise<void> {
  // put: um resultado online ainda não salvo passa a existir offline ao ser favoritado.
  await db.foods.put({ ...food, isFavorite: !food.isFavorite, updatedAt: new Date().toISOString() });
}

/** Guarda um resultado online para uso offline, sem tocar no que já existe aqui. */
export const cacheFood = (food: FoodItem): Promise<void> =>
  db.transaction('rw', db.foods, async () => {
    if (!(await db.foods.get(food.id))) await db.foods.add(food);
  });
/** Alimentos personalizados e receitas do usuário. */
export const listOwnFoods = (): Promise<FoodItem[]> => db.foods.where('source').anyOf('custom', 'recipe').toArray();

export const deleteFood = (id: string): Promise<void> => db.foods.delete(id);
