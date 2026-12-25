import type { FoodDraft } from '@/db/repositories/foodRepo';
import type { FoodItem, NutrientsPer100g, ServingSize } from '@/types/domain';
import { macroCalories } from '@/utils/nutrition';
import { formatNumber, parseDecimal, roundTo, toInputValue } from '@/utils/units';

export type NutrientKey = keyof NutrientsPer100g;

/** Ordem do rótulo brasileiro (RDC 429/2020). */
export const NUTRIENT_FIELDS: { key: NutrientKey; label: string; unit: string; required?: boolean }[] = [
  { key: 'calories', label: 'Calorias', unit: 'kcal', required: true },
  { key: 'carbs', label: 'Carboidratos', unit: 'g', required: true },
  { key: 'protein', label: 'Proteínas', unit: 'g', required: true },
  { key: 'fat', label: 'Gorduras totais', unit: 'g', required: true },
  { key: 'saturatedFat', label: 'Gorduras saturadas', unit: 'g' },
  { key: 'fiber', label: 'Fibras', unit: 'g' },
  { key: 'sodiumMg', label: 'Sódio', unit: 'mg' },
];

export interface NutritionForm {
  name: string;
  brand: string;
  barcode: string;
  unitType: FoodItem['unitType'];
  /** O que os números digitados representam. */
  basis: '100' | 'serving';
  servingLabel: string;
  servingGrams: string;
  values: Record<NutrientKey, string>;
}

const EMPTY_VALUES: NutritionForm['values'] = {
  calories: '',
  protein: '',
  carbs: '',
  fat: '',
  saturatedFat: '',
  fiber: '',
  sodiumMg: '',
};

export const emptyForm = (changes: Partial<NutritionForm> = {}): NutritionForm => ({
  name: '',
  brand: '',
  barcode: '',
  unitType: 'g',
  basis: '100',
  servingLabel: '1 porção',
  servingGrams: '',
  values: EMPTY_VALUES,
  ...changes,
});

const toValues = (nutrients: Partial<NutrientsPer100g>): NutritionForm['values'] => {
  const values = { ...EMPTY_VALUES };
  for (const { key } of NUTRIENT_FIELDS) values[key] = toInputValue(nutrients[key], 2);
  return values;
};

export function formFromFood(food: FoodItem): NutritionForm {
  const serving = food.servingSizes.find((size) => size.id !== '100');
  return emptyForm({
    name: food.name,
    brand: food.brand ?? '',
    barcode: food.barcode ?? '',
    unitType: food.unitType,
    servingLabel: serving?.label ?? '1 porção',
    servingGrams: toInputValue(serving?.grams, 1),
    values: toValues(food.per100g),
  });
}

/** Troca a base 100 g <-> porção recalculando o que já foi digitado. */
export function switchBasis(form: NutritionForm, basis: NutritionForm['basis']): NutritionForm {
  const grams = parseDecimal(form.servingGrams);
  if (basis === form.basis || !grams) return { ...form, basis };
  const factor = basis === 'serving' ? grams / 100 : 100 / grams;
  const values = { ...form.values };
  for (const { key } of NUTRIENT_FIELDS) {
    const value = parseDecimal(values[key]);
    if (value !== null) values[key] = toInputValue(value * factor, 2);
  }
  return { ...form, basis, values };
}

export type NutritionErrors = Partial<Record<NutrientKey | 'name' | 'servingGrams' | 'barcode', string>>;

export function validateForm(form: NutritionForm): NutritionErrors {
  const errors: NutritionErrors = {};
  if (!form.name.trim()) errors.name = 'Dê um nome para encontrar depois.';
  if (form.barcode.trim() && !/^\d{8,14}$/.test(form.barcode.trim())) errors.barcode = 'Use de 8 a 14 números.';

  const serving = parseDecimal(form.servingGrams);
  if (form.servingGrams.trim() ? !serving || serving > 5000 : form.basis === 'serving') {
    errors.servingGrams = `Informe quanto pesa a porção, em ${form.unitType}.`;
  }

  const factor = form.basis === 'serving' && serving ? 100 / serving : 1;
  for (const { key, required, unit } of NUTRIENT_FIELDS) {
    const text = form.values[key].trim();
    const value = parseDecimal(text);
    if (text ? value === null : required) {
      errors[key] = text ? 'Número inválido.' : 'Preencha, mesmo que seja 0.';
    } else if (value !== null) {
      const per100 = value * factor;
      const limit = key === 'calories' ? 900 : key === 'sodiumMg' ? 40_000 : 100;
      // Folga de 2% para o arredondamento dos rótulos.
      if (per100 > limit * 1.02) errors[key] = `Passa de ${formatNumber(limit)} ${unit} por 100 ${form.unitType}.`;
    }
  }
  return errors;
}

/** Aviso (nunca bloqueio) quando as calorias não batem com a soma 4-4-9 dos macros. */
export function consistencyWarning(values: NutritionForm['values']): string | null {
  const read = (key: NutrientKey) => parseDecimal(values[key]);
  const [calories, protein, carbs, fat] = [read('calories'), read('protein'), read('carbs'), read('fat')];
  if (!calories || protein === null || carbs === null || fat === null) return null;
  const expected = macroCalories({ protein, carbs, fat });
  if (Math.abs(expected - calories) / calories <= 0.25) return null;
  return `As calorias (${formatNumber(calories)} kcal) diferem da soma dos macros (~${formatNumber(expected)} kcal). Confira os números com o rótulo.`;
}

/** Pressupõe um formulário já validado por `validateForm`. */
export function draftFromForm(form: NutritionForm): FoodDraft {
  const servingGrams = parseDecimal(form.servingGrams);
  const factor = form.basis === 'serving' && servingGrams ? 100 / servingGrams : 1;
  const per100 = (key: NutrientKey) => {
    const value = parseDecimal(form.values[key]);
    return value === null ? undefined : roundTo(value * factor, 2);
  };
  const servingSizes: ServingSize[] = [{ id: '100', label: `100 ${form.unitType}`, grams: 100 }];
  if (servingGrams) {
    servingSizes.unshift({ id: 'serving', label: form.servingLabel.trim() || '1 porção', grams: servingGrams, isDefault: true });
  }
  return {
    name: form.name.trim(),
    brand: form.brand.trim() || undefined,
    barcode: form.barcode.trim() || undefined,
    unitType: form.unitType,
    per100g: {
      calories: per100('calories') ?? 0,
      protein: per100('protein') ?? 0,
      carbs: per100('carbs') ?? 0,
      fat: per100('fat') ?? 0,
      saturatedFat: per100('saturatedFat'),
      fiber: per100('fiber'),
      sodiumMg: per100('sodiumMg'),
    },
    servingSizes,
  };
}
