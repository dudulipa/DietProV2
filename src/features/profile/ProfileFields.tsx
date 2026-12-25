import type { CSSProperties } from 'react';
import { Input, Select } from '@/components/ui/Input';
import { MacroSplit } from '@/components/ui/MacroSplit';
import { RadioCards } from '@/components/ui/RadioCards';
import { SegmentedControl } from '@/components/ui/SegmentedControl';
import type { ActivityLevel, DateKey, DayOfWeek, GoalType, MacroPreference } from '@/types/domain';
import { cx } from '@/utils/cx';
import { ACTIVITY_LABELS, GOAL_LABELS, MACRO_LABELS, SEX_LABELS, WEEKDAY_LABELS } from '@/utils/labels';
import { formatNumber, formatSigned, kgToUnit, parseDecimal, toInputValue, unitToKg } from '@/utils/units';
import { type DraftErrors, planFromDraft, type ProfileDraft, RATE_RANGES } from './profileDraft';

export interface FieldsProps {
  draft: ProfileDraft;
  today: DateKey;
  /** Gasto já aprendido, para as prévias fora do onboarding. */
  tdee?: number;
  onChange: (changes: Partial<ProfileDraft>) => void;
}

const optionsFrom = <T extends string>(labels: Record<T, { title: string; description: string }>) =>
  (Object.keys(labels) as T[]).map((value) => ({ value, ...labels[value] }));

interface AboutFieldsProps extends FieldsProps {
  errors: DraftErrors;
  /** Fora do onboarding o peso é registrado na tela Peso, não aqui. */
  withWeight?: boolean;
}

export function AboutFields({ draft, errors, onChange, withWeight }: AboutFieldsProps) {
  return (
    <div className="grid gap-5">
      <Input
        label="Como podemos te chamar? (opcional)"
        autoComplete="given-name"
        maxLength={40}
        value={draft.name}
        onChange={(name) => onChange({ name })}
      />
      <fieldset>
        <legend className="mb-1.5 text-sm font-medium text-text-secondary">Sexo biológico</legend>
        <SegmentedControl
          label="Sexo biológico"
          value={draft.sex}
          options={(['female', 'male', 'other'] as const).map((value) => ({ value, label: SEX_LABELS[value] }))}
          onChange={(sex) => onChange({ sex })}
        />
        <p className={cx('mt-1.5 text-xs', errors.sex ? 'text-status-warning' : 'text-text-secondary')}>
          {errors.sex ?? 'Entra na fórmula do metabolismo basal. “Outro” usa a média das duas.'}
        </p>
      </fieldset>
      <div className="grid grid-cols-2 items-start gap-4">
        <Input
          label="Ano de nascimento"
          inputMode="numeric"
          maxLength={4}
          placeholder="1994"
          value={draft.birthYear}
          error={errors.birthYear}
          onChange={(birthYear) => onChange({ birthYear })}
        />
        <Input
          label="Altura"
          inputMode="decimal"
          suffix="cm"
          placeholder="170"
          value={draft.height}
          error={errors.height}
          onChange={(height) => onChange({ height })}
        />
        {withWeight && (
          <>
            <Input
              label="Peso atual"
              inputMode="decimal"
              suffix={draft.weightUnit}
              placeholder={draft.weightUnit === 'kg' ? '72,4' : '159,6'}
              value={draft.weight}
              error={errors.weight}
              onChange={(weight) => onChange({ weight })}
            />
            <div>
              <span className="mb-1.5 block text-sm font-medium text-text-secondary">Unidade</span>
              <SegmentedControl
                label="Unidade de peso"
                value={draft.weightUnit}
                options={[
                  { value: 'kg', label: 'kg' },
                  { value: 'lb', label: 'lb' },
                ]}
                onChange={(weightUnit) => {
                  const typed = parseDecimal(draft.weight);
                  const weight =
                    typed === null ? draft.weight : toInputValue(kgToUnit(unitToKg(typed, draft.weightUnit), weightUnit));
                  onChange({ weightUnit, weight });
                }}
              />
            </div>
          </>
        )}
      </div>
      <fieldset>
        <legend className="mb-1.5 text-sm font-medium text-text-secondary">Rotina de atividade</legend>
        <RadioCards<ActivityLevel>
          label="Rotina de atividade"
          value={draft.activityLevel}
          options={optionsFrom(ACTIVITY_LABELS)}
          onChange={(activityLevel) => onChange({ activityLevel })}
        />
      </fieldset>
    </div>
  );
}

export function GoalFields({ draft, today, tdee, onChange }: FieldsProps) {
  const plan = planFromDraft(draft, today, tdee);
  return (
    <div className="grid gap-6">
      <RadioCards<GoalType>
        label="Objetivo"
        value={draft.goalType}
        options={optionsFrom(GOAL_LABELS)}
        onChange={(goalType) =>
          onChange(goalType === 'maintain' ? { goalType } : { goalType, ratePercent: RATE_RANGES[goalType].initial })
        }
      />
      {draft.goalType !== 'maintain' && <RateSlider draft={draft} goalType={draft.goalType} onChange={onChange} />}
      {plan?.hitCalorieFloor && (
        <p className="rounded-xl border border-status-warning/40 bg-status-warning/8 px-3.5 py-3 text-sm">
          Nesse ritmo a meta ficaria abaixo do mínimo seguro, então ela para em {formatNumber(plan.targets.calories)} kcal. O
          emagrecimento real será mais lento do que o escolhido.
        </p>
      )}
      {plan?.aggressiveDeficitWarning && !plan.hitCalorieFloor && (
        <p className="rounded-xl border border-status-warning/40 bg-status-warning/8 px-3.5 py-3 text-sm">
          É um déficit grande para o seu gasto. Um ritmo menor costuma preservar mais músculo e ser mais fácil de sustentar.
        </p>
      )}
    </div>
  );
}

function RateSlider({
  draft,
  goalType,
  onChange,
}: {
  draft: ProfileDraft;
  goalType: 'lose' | 'gain';
  onChange: FieldsProps['onChange'];
}) {
  const { min, max, recommended } = RATE_RANGES[goalType];
  const position = (value: number) => ((value - min) / (max - min)) * 100;
  const weight = parseDecimal(draft.weight) ?? 0;
  const weeklyChange = ((goalType === 'lose' ? -1 : 1) * weight * draft.ratePercent) / 100;
  const isRecommended = draft.ratePercent >= recommended[0] && draft.ratePercent <= recommended[1];
  const pace = isRecommended ? 'Dentro da faixa recomendada' : draft.ratePercent < recommended[0] ? 'Mais lento que o recomendado' : 'Mais rápido que o recomendado';

  return (
    <div>
      <div className="flex items-end justify-between gap-3">
        <div>
          <label htmlFor="rate" className="text-sm font-medium text-text-secondary">
            Ritmo por semana
          </label>
          <p className="mt-0.5 text-3xl font-bold tracking-tight">
            {formatSigned(weeklyChange, 2)}
            <span className="ml-1 text-base font-medium text-text-secondary">{draft.weightUnit}</span>
          </p>
        </div>
        <p className="pb-1 text-right text-sm text-text-secondary">
          {formatNumber(draft.ratePercent, 2)}% do peso
          <br />
          {pace}
        </p>
      </div>
      <input
        id="rate"
        type="range"
        min={min}
        max={max}
        step={0.05}
        value={draft.ratePercent}
        aria-valuetext={`${formatNumber(draft.ratePercent, 2)}% do peso por semana. ${pace}.`}
        onChange={(event) => onChange({ ratePercent: Number(event.target.value) })}
        // O centro do botão (24px) percorre a largura menos uma largura de botão.
        style={{ '--fill': `calc(12px + ${position(draft.ratePercent) / 100} * (100% - 24px))` } as CSSProperties}
        className="range mt-1 w-full"
      />
      <div aria-hidden className="relative mx-3 h-6 text-xs text-text-secondary">
        <div
          className="absolute top-0 border-t-2 border-text-secondary/60 pt-1 text-center"
          style={{ left: `${position(recommended[0])}%`, width: `${position(recommended[1]) - position(recommended[0])}%` }}
        >
          Recomendado
        </div>
      </div>
    </div>
  );
}

export function MacroFields({ draft, today, tdee, onChange }: FieldsProps) {
  return (
    <RadioCards<MacroPreference>
      label="Preferência de macros"
      value={draft.macroPreference}
      options={optionsFrom(MACRO_LABELS).map((option) => {
        const plan = planFromDraft({ ...draft, macroPreference: option.value }, today, tdee);
        return { ...option, extra: plan && <MacroSplit targets={plan.targets} className="mt-3" /> };
      })}
      onChange={(macroPreference) => onChange({ macroPreference })}
    />
  );
}

export const CustomTdeeField = ({ draft, errors, onChange }: Pick<AboutFieldsProps, 'draft' | 'errors' | 'onChange'>) => (
  <Input
    label="Já conheço meu gasto diário (opcional)"
    hint="Se você já acompanhou seu TDEE em outro app, comece por ele."
    inputMode="numeric"
    suffix="kcal"
    value={draft.customTdee}
    error={errors.customTdee}
    onChange={(customTdee) => onChange({ customTdee })}
  />
);

interface CheckInDayFieldProps {
  value: DayOfWeek;
  onChange: (day: DayOfWeek) => void;
}

export function CheckInDayField({ value, onChange }: CheckInDayFieldProps) {
  return (
    <Select
      label="Dia do check-in semanal"
      hint="Uma vez por semana o app mostra o que aprendeu e propõe a nova meta."
      value={String(value)}
      // Semana começando na segunda, como no calendário brasileiro de rotina.
      options={([1, 2, 3, 4, 5, 6, 0] as const).map((day) => ({ value: String(day), label: WEEKDAY_LABELS[day] }))}
      onChange={(day) => onChange(Number(day) as DayOfWeek)}
    />
  );
}
