import { z } from 'zod';
import type { FoodItem, ServingSize } from '@/types/domain';
import { normalizeText, tokenize } from '@/utils/text';
import { roundTo } from '@/utils/units';

const FIELDS = 'code,product_name,product_name_pt,brands,serving_size,serving_quantity,nutriments';
const TIMEOUT_MS = 12_000;

/** A base é colaborativa: números chegam como texto, vazios ou ausentes. */
const optionalAmount = z.preprocess(
  (value) => (typeof value === 'string' && value.trim() ? Number(value) : value),
  z.number().finite().nonnegative().optional().catch(undefined),
);
const optionalText = z.string().trim().optional().catch(undefined);

const productSchema = z.object({
  code: z.string().min(1),
  product_name: optionalText,
  product_name_pt: optionalText,
  brands: z.union([z.string().transform((list) => list.split(',')), z.array(z.string())]).optional().catch(undefined),
  serving_size: optionalText,
  serving_quantity: optionalAmount,
  nutriments: z
    .object({
      'energy-kcal_100g': optionalAmount,
      'energy-kj_100g': optionalAmount,
      energy_100g: optionalAmount,
      proteins_100g: optionalAmount,
      carbohydrates_100g: optionalAmount,
      fat_100g: optionalAmount,
      'saturated-fat_100g': optionalAmount,
      fiber_100g: optionalAmount,
      sodium_100g: optionalAmount,
    })
    .catch({}),
});

/** A busca devolve marcas como "xx:mae-terra"; a consulta por código, como "Nestlé, Moça". */
function brandName(brands: string[] | undefined): string | undefined {
  const brand = brands?.[0]?.replace(/^\w\w:/, '').trim();
  if (!brand || /\p{Lu}/u.test(brand)) return brand || undefined;
  return brand.replaceAll('-', ' ').replace(/(?<=^|\s)\p{L}/gu, (letter) => letter.toUpperCase());
}

/** Converte um produto em alimento, ou `null` se faltar nome, calorias ou se os números forem impossíveis. */
export function normalizeProduct(raw: unknown): FoodItem | null {
  const parsed = productSchema.safeParse(raw);
  if (!parsed.success) return null;
  const { code, nutriments: n, ...product } = parsed.data;

  const name = product.product_name_pt || product.product_name;
  const kilojoules = n['energy-kj_100g'] ?? n.energy_100g;
  const calories = n['energy-kcal_100g'] ?? (kilojoules === undefined ? undefined : kilojoules / 4.184);
  if (!name || calories === undefined || calories > 900) return null;

  const protein = n.proteins_100g ?? 0;
  const carbs = n.carbohydrates_100g ?? 0;
  const fat = n.fat_100g ?? 0;
  if (protein + carbs + fat > 105) return null;

  const unitType = /\d\s*(ml|cl|l)\b/i.test(product.serving_size ?? '') ? 'ml' : 'g';
  const quantity = product.serving_quantity ?? 0;
  const servingSizes: ServingSize[] = [{ id: '100', label: `100 ${unitType}`, grams: 100 }];
  if (quantity > 0 && quantity <= 2000) {
    servingSizes.unshift({ id: 'serving', label: '1 porção', grams: roundTo(quantity, 1), isDefault: true });
  }

  const brand = brandName(product.brands);
  const optional = (value: number | undefined, factor = 1) => (value === undefined ? undefined : roundTo(value * factor, 2));
  const now = new Date().toISOString();
  return {
    id: `off_${code}`,
    name,
    brand,
    normalizedName: normalizeText(name),
    searchTokens: tokenize(`${name} ${brand ?? ''}`),
    barcode: code,
    source: 'openfoodfacts',
    unitType,
    per100g: {
      calories: roundTo(calories, 1),
      protein: roundTo(protein, 2),
      carbs: roundTo(carbs, 2),
      fat: roundTo(fat, 2),
      saturatedFat: optional(n['saturated-fat_100g']),
      fiber: optional(n.fiber_100g),
      sodiumMg: optional(n.sodium_100g, 1000), // a API informa em gramas
    },
    servingSizes,
    isFavorite: false,
    useCount: 0,
    createdAt: now,
    updatedAt: now,
  };
}

/** `null` quando o recurso não existe (404); erro para qualquer outra falha. */
async function fetchJson(url: string, signal: AbortSignal): Promise<unknown> {
  const controller = new AbortController();
  const abort = () => controller.abort(signal.reason);
  if (signal.aborted) abort();
  signal.addEventListener('abort', abort);
  const timer = setTimeout(() => controller.abort(new Error('Tempo esgotado')), TIMEOUT_MS);
  try {
    const response = await fetch(url, { signal: controller.signal });
    if (response.status === 404) return null;
    if (!response.ok) throw new Error(`Open Food Facts respondeu ${response.status}`);
    return await response.json();
  } finally {
    clearTimeout(timer);
    signal.removeEventListener('abort', abort);
  }
}

/**
 * Busca por texto entre produtos vendidos no Brasil. Chamar só a pedido da pessoa: o Open Food Facts
 * limita a 10 buscas por minuto e bloqueia quem busca a cada tecla.
 */
export async function searchOpenFoodFacts(query: string, signal: AbortSignal): Promise<FoodItem[]> {
  // O campo aceita sintaxe Lucene: aspas, dois-pontos ou "AND" digitados virariam operadores.
  const words = query.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
  if (!words) return [];
  const params = new URLSearchParams({ q: `${words} countries:"en:brazil"`, langs: 'pt', page_size: '20', fields: FIELDS });
  const body = await fetchJson(`https://search.openfoodfacts.org/search?${params}`, signal);
  const foods = z.object({ hits: z.array(z.unknown()) }).parse(body).hits.map(normalizeProduct).filter((food) => food !== null);
  return [...new Map(foods.map((food) => [food.id, food])).values()];
}

/** Procura na base brasileira e depois na mundial. `null` = produto não cadastrado. */
export async function fetchProductByBarcode(barcode: string, signal: AbortSignal): Promise<FoodItem | null> {
  let failure: unknown;
  let answered = false;
  for (const host of ['br', 'world']) {
    try {
      const url = `https://${host}.openfoodfacts.org/api/v2/product/${encodeURIComponent(barcode)}.json?fields=${FIELDS}`;
      const body = z
        .object({ status: z.literal(1), product: z.record(z.unknown()) })
        .safeParse(await fetchJson(url, signal));
      answered = true;
      const food = body.success ? normalizeProduct({ code: barcode, ...body.data.product }) : null;
      if (food) return { ...food, id: `off_${barcode}`, barcode };
    } catch (cause) {
      if (signal.aborted) throw cause;
      failure = cause;
    }
  }
  if (!answered) throw failure;
  return null;
}
