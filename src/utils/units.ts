import type { WeightUnit } from '@/types/domain';

const LB_PER_KG = 2.2046226218;

export const roundTo = (value: number, decimals: number): number => {
  const factor = 10 ** decimals;
  return Math.round((value + Number.EPSILON) * factor) / factor;
};

export const clamp = (value: number, min: number, max: number): number => Math.min(max, Math.max(min, value));

export const kgToUnit = (kg: number, unit: WeightUnit): number => (unit === 'lb' ? kg * LB_PER_KG : kg);
export const unitToKg = (value: number, unit: WeightUnit): number =>
  roundTo(unit === 'lb' ? value / LB_PER_KG : value, 2);

export function formatNumber(value: number, decimals = 0): string {
  return roundTo(value, decimals).toLocaleString('pt-BR', {
    minimumFractionDigits: 0,
    maximumFractionDigits: decimals,
  });
}

/** Número com sinal explícito: +40, −120, 0. */
export function formatSigned(value: number, decimals = 0): string {
  const rounded = roundTo(value, decimals);
  if (rounded === 0) return '0';
  return `${rounded > 0 ? '+' : '−'}${formatNumber(Math.abs(rounded), decimals)}`;
}

const fixed = (value: number, decimals: number) =>
  value.toLocaleString('pt-BR', { minimumFractionDigits: decimals, maximumFractionDigits: decimals });

export const formatWeight = (kg: number, unit: WeightUnit): string => `${fixed(kgToUnit(kg, unit), 1)} ${unit}`;

export function formatWeightDelta(kg: number, unit: WeightUnit): string {
  const value = roundTo(kgToUnit(kg, unit), 2);
  const sign = value > 0 ? '+' : value < 0 ? '−' : '';
  return `${sign}${fixed(Math.abs(value), 2)} ${unit}`;
}

/** Valor para pré-preencher um campo editável, sem separador de milhar. */
export const toInputValue = (value: number | undefined, decimals = 1): string =>
  value === undefined ? '' : String(roundTo(value, decimals)).replace('.', ',');

/** Lê número digitado em PT-BR: aceita "72,4", "72.4", "1.200" e "1.200,5". */
export function parseDecimal(text: string): number | null {
  let normalized = text.trim();
  if (normalized.includes(',') || /^\d{1,3}(\.\d{3})+$/.test(normalized)) {
    normalized = normalized.replaceAll('.', '').replace(',', '.');
  }
  return /^\d+(\.\d*)?$|^\.\d+$/.test(normalized) ? Number(normalized) : null;
}
