import type { FoodItem } from '@/types/domain';
import { normalizeText, tokenize } from '@/utils/text';
import { db } from './database';

/**
 * Garante o catálogo brasileiro completo, inserindo só os itens que faltam.
 * Comparar por id (e não "já existe algum?") cobre a restauração de backup, que traz
 * apenas os itens TACO usados, e alimentos novos em versões futuras do app.
 */
export async function ensureTacoSeedLoaded(): Promise<void> {
  const { default: seed } = await import('@/data/tacoSeed.json');
  await db.transaction('rw', db.foods, async () => {
    const existing = new Set(await db.foods.where('source').equals('taco').primaryKeys());
    const missing = seed.filter((item) => !existing.has(item.id));
    if (missing.length === 0) return;
    const now = new Date().toISOString();
    await db.foods.bulkAdd(
      missing.map(
        (item): FoodItem => ({
          ...item,
          unitType: item.unitType === 'ml' ? 'ml' : 'g',
          normalizedName: normalizeText(item.name),
          searchTokens: tokenize(item.name),
          source: 'taco',
          isFavorite: false,
          useCount: 0,
          createdAt: now,
          updatedAt: now,
        }),
      ),
    );
  });
}
