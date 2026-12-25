import { calculateBootstrapTdee, calculateTargets, type TargetResult } from '@/engine';
import type {
  ActivityLevel,
  BiologicalSex,
  DateKey,
  DayOfWeek,
  GoalType,
  MacroPreference,
  UserProfile,
  WeightUnit,
} from '@/types/domain';
import { yearOf } from '@/utils/date';
import { kgToUnit, parseDecimal, toInputValue, unitToKg } from '@/utils/units';
import { weightError } from '../weight/weightLimits';

/** Estado do formulário: campos digitados ficam como texto até serem validados. */
export interface ProfileDraft {
  name: string;
  /** Sem padrão: muda o cálculo em mais de 100 kcal, então a escolha precisa ser consciente. */
  sex: BiologicalSex | null;
  birthYear: string;
  height: string;
  weight: string;
  weightUnit: WeightUnit;
  activityLevel: ActivityLevel;
  goalType: GoalType;
  /** Magnitude em % do peso por semana, sempre positiva; o sinal vem do objetivo. */
  ratePercent: number;
  macroPreference: MacroPreference;
  checkInDay: DayOfWeek;
  customTdee: string;
  /** Peso a manter já definido no perfil; sem ele, vale o peso atual. */
  maintenanceAnchorKg?: number;
}

export const EMPTY_DRAFT: ProfileDraft = {
  name: '',
  sex: null,
  birthYear: '',
  height: '',
  weight: '',
  weightUnit: 'kg',
  activityLevel: 'light',
  goalType: 'lose',
  ratePercent: 0.6,
  macroPreference: 'balanced',
  checkInDay: 1,
  customTdee: '',
};

export const RATE_RANGES = {
  lose: { min: 0.1, max: 1.5, recommended: [0.5, 1], initial: 0.6 },
  gain: { min: 0.1, max: 1, recommended: [0.25, 0.5], initial: 0.3 },
} as const;

export function draftFromProfile(profile: UserProfile, trendWeightKg: number): ProfileDraft {
  const { goalType } = profile;
  return {
    name: profile.name,
    sex: profile.sex,
    birthYear: String(profile.birthYear),
    height: toInputValue(profile.heightCm),
    weight: toInputValue(kgToUnit(trendWeightKg, profile.weightUnit)),
    weightUnit: profile.weightUnit,
    activityLevel: profile.activityLevel,
    goalType,
    ratePercent: goalType === 'maintain' ? RATE_RANGES.lose.initial : Math.abs(profile.weeklyRatePercent),
    macroPreference: profile.macroPreference,
    checkInDay: profile.checkInDay,
    customTdee: toInputValue(profile.customTdeeOverride, 0),
    maintenanceAnchorKg: profile.maintenanceAnchorKg,
  };
}

export type DraftErrors = Partial<Record<'sex' | 'birthYear' | 'height' | 'weight' | 'customTdee', string>>;

export function validateDraft(draft: ProfileDraft, today: DateKey): DraftErrors {
  const errors: DraftErrors = {};
  if (!draft.sex) errors.sex = 'Escolha uma opção para calcular a estimativa.';
  const year = Number(draft.birthYear);
  const [minYear, maxYear] = [yearOf(today) - 100, yearOf(today) - 15];
  if (!/^\d{4}$/.test(draft.birthYear.trim()) || year < minYear || year > maxYear) {
    errors.birthYear = `Use um ano entre ${minYear} e ${maxYear}.`;
  }
  const height = parseDecimal(draft.height);
  if (height === null || height < 100 || height > 250) {
    // 1,72 é o jeito natural de digitar altura no Brasil.
    errors.height = height !== null && height > 1 && height < 2.5 ? 'Use centímetros, por exemplo 172.' : 'Informe entre 100 e 250 cm.';
  }
  const weight = weightError(draft.weight, draft.weightUnit);
  if (weight) errors.weight = weight;
  if (draft.customTdee.trim()) {
    const tdee = parseDecimal(draft.customTdee);
    if (tdee === null || tdee < 900 || tdee > 6500) errors.customTdee = 'Informe entre 900 e 6.500 kcal, ou deixe em branco.';
  }
  return errors;
}

export interface InitialPlan extends TargetResult {
  weightKg: number;
  bootstrapTdee: number;
  /** Campos do perfil já convertidos para as unidades canônicas. */
  fields: Pick<
    UserProfile,
    | 'name'
    | 'sex'
    | 'birthYear'
    | 'heightCm'
    | 'activityLevel'
    | 'goalType'
    | 'weeklyRatePercent'
    | 'maintenanceAnchorKg'
    | 'macroPreference'
    | 'customTdeeOverride'
    | 'checkInDay'
    | 'weightUnit'
  >;
}

/**
 * Plano ao vivo a partir do formulário, ou `null` enquanto faltar algum dado.
 * `tdee` é o gasto já aprendido; sem ele, vale a estimativa por fórmula.
 */
export function planFromDraft(draft: ProfileDraft, today: DateKey, tdee?: number): InitialPlan | null {
  const errors = validateDraft(draft, today);
  if (Object.keys(errors).length > 0 || !draft.sex) return null;

  const weightKg = unitToKg(parseDecimal(draft.weight) ?? 0, draft.weightUnit);
  const sign = { lose: -1, maintain: 0, gain: 1 }[draft.goalType];
  const fields: InitialPlan['fields'] = {
    name: draft.name.trim(),
    sex: draft.sex,
    birthYear: Number(draft.birthYear),
    heightCm: parseDecimal(draft.height) ?? 0,
    activityLevel: draft.activityLevel,
    goalType: draft.goalType,
    weeklyRatePercent: sign * draft.ratePercent || 0,
    maintenanceAnchorKg: draft.goalType === 'maintain' ? (draft.maintenanceAnchorKg ?? weightKg) : undefined,
    macroPreference: draft.macroPreference,
    customTdeeOverride: parseDecimal(draft.customTdee) ?? undefined,
    checkInDay: draft.checkInDay,
    weightUnit: draft.weightUnit,
  };
  const bootstrapTdee = calculateBootstrapTdee({ ...fields, initialWeightKg: weightKg }, yearOf(today));
  return { weightKg, bootstrapTdee, fields, ...calculateTargets(fields, tdee ?? bootstrapTdee, weightKg) };
}

const BODY_FIELDS = ['sex', 'birthYear', 'heightCm', 'activityLevel', 'customTdeeOverride'] as const;
const GOAL_FIELDS = ['goalType', 'weeklyRatePercent', 'macroPreference'] as const;

/**
 * Perfil com as edições aplicadas, ainda com as metas antigas. A estimativa inicial só é refeita
 * quando muda algo que entra na fórmula, e sempre sobre o peso do primeiro dia.
 */
export function reviseProfile(profile: UserProfile, fields: InitialPlan['fields'], today: DateKey) {
  const bodyChanged = BODY_FIELDS.some((key) => fields[key] !== profile[key]);
  const revised: UserProfile = {
    ...profile,
    ...fields,
    bootstrapTdee: bodyChanged
      ? calculateBootstrapTdee({ ...fields, initialWeightKg: profile.initialWeightKg }, yearOf(today))
      : profile.bootstrapTdee,
  };
  return { revised, affectsTargets: bodyChanged || GOAL_FIELDS.some((key) => fields[key] !== profile[key]) };
}
