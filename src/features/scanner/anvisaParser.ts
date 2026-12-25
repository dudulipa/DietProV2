import { emptyForm, NUTRIENT_FIELDS, type NutrientKey, type NutritionForm } from '@/features/diary/nutritionForm';
import { roundTo, toInputValue } from '@/utils/units';

const KCAL_PER_KJ = 1 / 4.184;

/** Sem acentos: o OCR erra acento com frequência, então ele é removido antes de comparar. */
const LABELS: Record<NutrientKey, RegExp> = {
  calories: /valor\s+energetico|energia|calorias/,
  carbs: /carboidratos?(?:\s+totais)?/,
  protein: /proteinas?/,
  fat: /gorduras?\s+totais/,
  saturatedFat: /gorduras?\s+saturadas?/,
  fiber: /fibras?(?:\s+alimentar(?:es)?)?/,
  sodiumMg: /sodio/,
};

export type FieldConfidence = 'high' | 'low';

export interface ParsedLabel {
  /** Base dos números em `values`, como estão impressos. */
  basis: '100' | 'serving';
  unitType: 'g' | 'ml';
  servingGrams?: number;
  servingLabel?: string;
  values: Partial<Record<NutrientKey, number>>;
  confidenceByField: Partial<Record<NutrientKey, FieldConfidence>>;
  warnings: string[];
}

/** Corrige os tropeços típicos do OCR em rótulos brasileiros. */
export function normalizeLabelText(raw: string): string {
  return raw
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .toLowerCase()
    .replace(/\r\n?/g, '\n')
    .replace(/[^\S\n]+/g, ' ')
    .replace(/\bkca[li1|]/g, 'kcal')
    .replace(/(\d ?)mq\b/g, '$1mg')
    // "O g" sozinho é zero; "1O,5" e "l5" são números com letras no meio.
    .replace(/\bo(?= ?(?:g|mg|kcal)\b)/g, '0')
    .replace(/(?<![a-z\d])(?=[\doli.,]*\d)[\doli][\doli.,]*/g, (token) => token.replace(/o/g, '0').replace(/[li]/g, '1'))
    // 1.590 kJ -> 1590 (milhar), mas 0.125 continua decimal.
    .replace(/\b([1-9]\d{0,2})\.(\d{3})\b/g, '$1$2')
    .replace(/(\d) ?, ?(\d)/g, '$1.$2');
}

const NUMBER = String.raw`\d+(?:\.\d+)?`;

interface Amount {
  value: number;
  unit?: string;
}

/** Trecho da linha com os números de um nutriente, até o próximo nome (rótulos em texto corrido) ou a quebra. */
function valuesAfter(text: string, label: RegExp): string | undefined {
  for (const match of text.matchAll(new RegExp(`(?:${label.source})([^\\n]*)`, 'g'))) {
    const rest = ((match[1] ?? '').split(/(?!kcal)[a-z]{4,}/)[0] ?? '')
      // A unidade do nome sai antes dos números: "(g)" costuma ser lido como "(9)" ou "(o)".
      .replace(/^[^\w(]*\((?!k)[a-z\d]{1,2}\)/, '')
      // Zero sozinho na célula vira a letra "o".
      .replace(/(?<![a-z\d])o(?![a-z\d])/g, '0');
    if (/\d/.test(rest)) return rest;
    if (/^\W*(?:nao contem|zero)\b/.test(match[1] ?? '')) return '0';
  }
  // "Não contém quantidade significativa de gorduras totais e fibra alimentar."
  const absent = text.match(/nao contem quantidades? significativas? de ([^.;]*)/)?.[1];
  return absent && label.test(absent) ? '0' : undefined;
}

const amountsIn = (segment: string): Amount[] =>
  [...segment.matchAll(new RegExp(`(${NUMBER}) ?(kcal|k[jil]\\b|mg\\b|g\\b|%)?`, 'g'))]
    .map((match) => ({ value: Number(match[1]), unit: match[2]?.replace(/^k[il]$/, 'kj') }))
    .filter(({ unit }) => unit !== '%');

function energyAmounts(segment: string): { values: number[]; converted: boolean } {
  // "380/1596" e "120 kcal = 504 kJ": o segundo número é o mesmo valor em kJ.
  const single = segment.replace(new RegExp(`(\\d) ?(?:kcal)? ?[/=] ?${NUMBER} ?(?:kj)?(?![\\d.]| ?kcal)`, 'g'), '$1 kcal ');
  const amounts = amountsIn(single);
  const kcal = amounts.filter(({ unit }) => unit !== 'kj');
  const onlyKj = kcal.length === 0 || (/\(kj\)/.test(segment) && !segment.includes('kcal'));
  return {
    values: onlyKj ? amounts.map(({ value }) => Math.round(value * KCAL_PER_KJ)) : kcal.map(({ value }) => value),
    converted: onlyKj,
  };
}

const massAmounts = (segment: string, key: NutrientKey): number[] =>
  amountsIn(segment)
    .filter(({ unit }) => unit !== 'kcal' && unit !== 'kj')
    .map(({ value, unit }) => {
      if (key === 'sodiumMg') return unit === 'g' ? value * 1000 : value;
      return unit === 'mg' ? value / 1000 : value;
    });

function findServing(text: string): { grams: number; unit: 'g' | 'ml'; label?: string } | undefined {
  const match =
    text.match(new RegExp(`porc[a-z]{2}(?: de)? ?:? ?(${NUMBER}) ?(g|ml)\\b(?: ?\\(([^)\\n]+)\\))?`)) ??
    text.match(new RegExp(`(${NUMBER}) ?(g|ml) ?\\(([^)\\n]+)\\)`)) ??
    // Cabeçalho das duas colunas: "100 g 30 g %VD".
    text.match(new RegExp(`\\b100 ?(?:g|ml)\\W+(${NUMBER}) ?(g|ml)\\b`));
  const grams = Number(match?.[1]);
  if (!match || !(grams > 0)) return undefined;
  return { grams, unit: match[2] === 'ml' ? 'ml' : 'g', label: match[3]?.trim() };
}

/**
 * Lê o texto de uma tabela nutricional ANVISA: RDC 429/2020 (colunas 100 g e porção),
 * RDC 360/2003 (só porção) e rótulos em texto corrido.
 */
export function parseAnvisaLabel(raw: string): ParsedLabel {
  const text = normalizeLabelText(raw);
  const serving = findServing(text);
  const header100 = text.match(/\b100 ?(g|ml)\b/);

  const rows = NUTRIENT_FIELDS.flatMap(({ key }) => {
    const segment = valuesAfter(text, LABELS[key]);
    if (segment === undefined) return [];
    const { values, converted } =
      key === 'calories' ? energyAmounts(segment) : { values: massAmounts(segment, key), converted: false };
    return values.length > 0 ? [{ key, values, converted }] : [];
  });

  // As duas colunas dizem a mesma coisa em escalas diferentes: uma confere a outra, dentro do arredondamento do rótulo.
  const rounding = (value: number) => (value < 10 ? 0.1 : 0.6);
  const ratio = serving && serving.grams / 100;
  const fits = (per100 = NaN, perServing = NaN) =>
    ratio === undefined ||
    Math.abs(per100 * ratio - perServing) <= rounding(perServing) + rounding(per100) * ratio + perServing * 0.03;
  const pairs = rows.filter(({ values }) => values.length >= 2);
  const inOrder = pairs.filter(({ values: [a, b] }) => fits(a, b)).length;
  const reversed = pairs.filter(({ values: [a, b] }) => fits(b, a)).length;
  // O cabeçalho "100 g" pode sumir na foto; três linhas na proporção certa valem por ele.
  const twoColumns = pairs.length > 0 && (header100 !== null || (serving !== undefined && Math.max(inOrder, reversed) >= 3));
  // Alguns rótulos importados trazem a porção antes dos 100 g.
  const servingFirst = reversed > inOrder;

  const values: ParsedLabel['values'] = {};
  const confidenceByField: ParsedLabel['confidenceByField'] = {};
  for (const row of rows) {
    const [first = 0, second] = row.values;
    const [per100, perServing] = servingFirst ? [second, first] : [first, second];
    const agrees = !twoColumns || fits(per100, perServing);
    const value = twoColumns ? (per100 ?? first) : first;
    // "2,5" lido como "25": a vírgula perdida aparece ao comparar com a porção, ou quando 100 g teriam mais de 100 g de algo.
    const isMass = row.key !== 'calories' && row.key !== 'sodiumMg';
    const lostComma = (twoColumns && isMass && value > 100) || (!agrees && fits(value / 10, perServing));
    values[row.key] = roundTo(lostComma ? value / 10 : value, 2);
    confidenceByField[row.key] = agrees && !lostComma && !row.converted ? 'high' : 'low';
  }

  const basis = twoColumns || (header100 && !serving) ? '100' : 'serving';
  const missing = NUTRIENT_FIELDS.filter(({ key, required }) => required && values[key] === undefined);
  const warnings: string[] = [];
  if (missing.length > 0) warnings.push(`Não consegui ler: ${missing.map(({ label }) => label.toLowerCase()).join(', ')}.`);
  if (basis === 'serving' && !serving) warnings.push('Não encontrei o peso da porção. Informe-o para calcular os valores por 100 g.');

  return {
    basis,
    unitType: serving?.unit ?? (header100?.[1] === 'ml' ? 'ml' : 'g'),
    servingGrams: serving?.grams,
    servingLabel: serving?.label,
    values,
    confidenceByField,
    warnings,
  };
}

/** Leva a leitura para o formulário de revisão, onde a conta 4-4-9 é conferida a cada edição. */
export function formFromLabel(label: ParsedLabel, base: Partial<NutritionForm> = {}): NutritionForm {
  const form = emptyForm(base);
  const values = { ...form.values };
  for (const { key } of NUTRIENT_FIELDS) values[key] = toInputValue(label.values[key], 2);
  return {
    ...form,
    basis: label.basis,
    unitType: label.unitType,
    servingGrams: toInputValue(label.servingGrams, 1),
    servingLabel: label.servingLabel ?? form.servingLabel,
    values,
  };
}
