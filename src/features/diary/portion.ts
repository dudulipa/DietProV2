import type { FoodItem, FoodLogEntry, ServingSize } from '@/types/domain';
import { formatNumber, roundTo } from '@/utils/units';

/** O que a tela de porção precisa saber, venha de um alimento ou de um registro já feito. */
export type PortionSource = Pick<FoodItem, 'name' | 'brand' | 'unitType' | 'per100g' | 'servingSizes'>;

export const RAW_UNIT = 'raw';

/** "1 colher de sopa" -> "colher de sopa", para compor "2 × colher de sopa". */
export const servingUnit = (serving: ServingSize): string => serving.label.replace(/^1 /, '');

export const practicalServings = (source: PortionSource): ServingSize[] => source.servingSizes.filter((size) => size.id !== '100');

export function describePortion(serving: ServingSize | undefined, quantity: number, unitType: string): string {
  if (!serving) return `${formatNumber(quantity, 1)} ${unitType}`;
  const grams = `${formatNumber(serving.grams * quantity, 1)} ${unitType}`;
  const label = quantity === 1 ? serving.label : `${formatNumber(quantity, 2)} × ${servingUnit(serving)}`;
  // Porções de receita já trazem o peso no nome.
  return quantity === 1 && label.includes('(') ? label : `${label} (${grams})`;
}

export interface PortionChoice {
  servingId: string;
  quantity: number;
}

export function defaultPortion(source: PortionSource): PortionChoice {
  const servings = practicalServings(source);
  const serving = servings.find((size) => size.isDefault) ?? servings[0];
  return serving ? { servingId: serving.id, quantity: 1 } : { servingId: RAW_UNIT, quantity: 100 };
}

/** Recupera a porção de um registro antigo; se ela não existir mais, cai para o peso em gramas. */
export function portionFromEntry(entry: FoodLogEntry, source: PortionSource): PortionChoice {
  // O rótulo mais longo vence: "copo grande" não pode ser lido como "copo".
  const serving = practicalServings(source)
    .filter((size) => entry.servingLabel.includes(servingUnit(size)))
    .sort((a, b) => b.label.length - a.label.length)[0];
  return serving
    ? { servingId: serving.id, quantity: roundTo(entry.grams / serving.grams, 2) }
    : { servingId: RAW_UNIT, quantity: entry.grams };
}

/** Editar a quantidade reescala o snapshot do registro, não o alimento (que pode ter mudado ou sumido). */
export function sourceFromEntry(entry: FoodLogEntry, food: FoodItem | undefined): PortionSource {
  const per100 = (value: number) => (entry.grams > 0 ? (value / entry.grams) * 100 : 0);
  return {
    name: entry.foodName,
    brand: entry.brand,
    unitType: food?.unitType ?? (/ml\)?$/.test(entry.servingLabel) ? 'ml' : 'g'),
    servingSizes: food?.servingSizes ?? [],
    per100g: {
      calories: per100(entry.calories),
      protein: per100(entry.protein),
      carbs: per100(entry.carbs),
      fat: per100(entry.fat),
      fiber: per100(entry.fiber),
      sodiumMg: per100(entry.sodiumMg),
    },
  };
}
