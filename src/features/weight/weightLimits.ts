import type { WeightUnit } from '@/types/domain';
import { formatNumber, kgToUnit, parseDecimal, unitToKg } from '@/utils/units';

export const WEIGHT_RANGE_KG = { min: 30, max: 350 };

export function weightError(text: string, unit: WeightUnit): string | null {
  const value = parseDecimal(text);
  const kg = value === null ? 0 : unitToKg(value, unit);
  if (kg >= WEIGHT_RANGE_KG.min && kg <= WEIGHT_RANGE_KG.max) return null;
  const limit = (kilos: number) => formatNumber(kgToUnit(kilos, unit));
  return `Informe entre ${limit(WEIGHT_RANGE_KG.min)} e ${limit(WEIGHT_RANGE_KG.max)} ${unit}.`;
}
