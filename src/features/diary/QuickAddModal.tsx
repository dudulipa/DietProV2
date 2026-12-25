import { useState } from 'react';
import { Button } from '@/components/ui/Button';
import { Input, Select } from '@/components/ui/Input';
import { Modal } from '@/components/ui/Modal';
import type { FoodLogEntry, MealSlot } from '@/types/domain';
import { focusFirstError } from '@/utils/focusFirstError';
import { MEAL_LABELS, MEAL_SLOTS } from '@/utils/labels';
import { macroCalories, type NutrientTotals, ZERO_TOTALS } from '@/utils/nutrition';
import { formatNumber, parseDecimal, toInputValue } from '@/utils/units';

export interface QuickAddValues extends NutrientTotals {
  mealSlot: MealSlot;
  foodName: string;
}

interface QuickAddModalProps {
  mealSlot: MealSlot;
  entry?: FoodLogEntry;
  onSubmit: (values: QuickAddValues) => Promise<void>;
  onDelete?: () => void;
  onClose: () => void;
}

const MACROS = [
  { key: 'protein', label: 'Proteína' },
  { key: 'carbs', label: 'Carboidrato' },
  { key: 'fat', label: 'Gordura' },
] as const;

const DEFAULT_NAME = 'Lançamento rápido';

export function QuickAddModal({ mealSlot: initialSlot, entry, onSubmit, onDelete, onClose }: QuickAddModalProps) {
  const [mealSlot, setMealSlot] = useState(initialSlot);
  const [name, setName] = useState(entry && entry.foodName !== DEFAULT_NAME ? entry.foodName : '');
  const [calories, setCalories] = useState(toInputValue(entry?.calories));
  const [macros, setMacros] = useState({
    protein: toInputValue(entry?.protein),
    carbs: toInputValue(entry?.carbs),
    fat: toInputValue(entry?.fat),
  });
  const [submitted, setSubmitted] = useState(false);

  const grams = {
    protein: parseDecimal(macros.protein) ?? 0,
    carbs: parseDecimal(macros.carbs) ?? 0,
    fat: parseDecimal(macros.fat) ?? 0,
  };
  const fromMacros = Math.round(macroCalories(grams));
  // Sem calorias digitadas, valem as dos macros.
  const total = calories.trim() ? parseDecimal(calories) : fromMacros;
  const invalidMacro = MACROS.find(({ key }) => macros[key].trim() && parseDecimal(macros[key]) === null);
  const caloriesError = !total ? 'Informe as calorias ou os macros.' : total > 20_000 ? 'Confira o valor.' : null;

  const save = async () => {
    setSubmitted(true);
    if (!total || caloriesError || invalidMacro) return focusFirstError();
    await onSubmit({
      ...ZERO_TOTALS,
      ...grams,
      fiber: entry?.fiber ?? 0,
      sodiumMg: entry?.sodiumMg ?? 0,
      calories: total,
      mealSlot,
      foodName: name.trim() || DEFAULT_NAME,
    });
  };

  return (
    <Modal
      title={entry ? 'Editar lançamento' : 'Lançamento rápido'}
      onClose={onClose}
      footer={
        <>
          {onDelete && (
            <Button variant="ghost" onClick={onDelete}>
              Excluir
            </Button>
          )}
          <Button type="submit" form="quick-add" size="lg" className="flex-1">
            {entry ? 'Salvar' : 'Registrar'}
          </Button>
        </>
      }
    >
      <form
        id="quick-add"
        noValidate
        className="grid grid-cols-3 items-start gap-4"
        onSubmit={(event) => {
          event.preventDefault();
          void save();
        }}
      >
        <Input
          className="col-span-3"
          label="Calorias"
          data-autofocus
          inputMode="decimal"
          suffix="kcal"
          placeholder={fromMacros > 0 ? formatNumber(fromMacros) : undefined}
          hint={fromMacros > 0 ? `Pelos macros: ${formatNumber(fromMacros)} kcal` : undefined}
          value={calories}
          error={submitted ? caloriesError : null}
          onChange={setCalories}
        />
        {MACROS.map(({ key, label }) => (
          <Input
            key={key}
            label={label}
            inputMode="decimal"
            suffix="g"
            value={macros[key]}
            error={submitted && invalidMacro?.key === key ? 'Número inválido.' : null}
            onChange={(value) => setMacros({ ...macros, [key]: value })}
          />
        ))}
        <Input className="col-span-3" label="Descrição (opcional)" maxLength={120} placeholder="Almoço no restaurante" value={name} onChange={setName} />
        <Select
          className="col-span-3"
          label="Refeição"
          value={mealSlot}
          options={MEAL_SLOTS.map((value) => ({ value, label: MEAL_LABELS[value] }))}
          onChange={setMealSlot}
        />
      </form>
    </Modal>
  );
}
