import { Minus, Plus, Star } from 'lucide-react';
import { useState } from 'react';
import { Button, IconButton } from '@/components/ui/Button';
import { Input, Select } from '@/components/ui/Input';
import { Modal } from '@/components/ui/Modal';
import type { MealSlot } from '@/types/domain';
import { cx } from '@/utils/cx';
import { MEAL_LABELS, MEAL_SLOTS } from '@/utils/labels';
import { scaleNutrients } from '@/utils/nutrition';
import { formatNumber, parseDecimal, toInputValue } from '@/utils/units';
import { describePortion, type PortionChoice, type PortionSource, practicalServings, RAW_UNIT, servingUnit } from './portion';

export interface PortionResult {
  grams: number;
  servingLabel: string;
  mealSlot: MealSlot;
}

interface FoodPortionModalProps {
  source: PortionSource;
  initial: PortionChoice;
  mealSlot: MealSlot;
  submitLabel: string;
  favorite?: { active: boolean; onToggle: () => void };
  onSubmit: (result: PortionResult) => Promise<void>;
  onDelete?: () => void;
  onClose: () => void;
}

const MACROS = [
  { key: 'protein', label: 'Proteína', color: 'bg-macro-protein' },
  { key: 'carbs', label: 'Carboidrato', color: 'bg-macro-carbs' },
  { key: 'fat', label: 'Gordura', color: 'bg-macro-fat' },
  { key: 'fiber', label: 'Fibras', color: 'bg-macro-fiber' },
] as const;

export function FoodPortionModal({
  source,
  initial,
  mealSlot: initialSlot,
  submitLabel,
  favorite,
  onSubmit,
  onDelete,
  onClose,
}: FoodPortionModalProps) {
  const [mealSlot, setMealSlot] = useState(initialSlot);
  const [servingId, setServingId] = useState(initial.servingId);
  const [quantityText, setQuantityText] = useState(toInputValue(initial.quantity, 2));

  const servings = practicalServings(source);
  const serving = servings.find((size) => size.id === servingId);
  const quantity = parseDecimal(quantityText) ?? 0;
  const grams = serving ? serving.grams * quantity : quantity;
  const isValid = grams > 0 && grams <= 10_000;
  const nutrients = scaleNutrients(source.per100g, isValid ? grams : 0);
  const step = serving ? 0.5 : 10;

  const selectServing = (id: string) => {
    if (id === servingId) return;
    // Ao trocar para gramas, mantém o peso já escolhido; ao voltar, recomeça de uma unidade.
    setQuantityText(id === RAW_UNIT ? toInputValue(isValid ? grams : 100, 0) : '1');
    setServingId(id);
  };

  return (
    <Modal
      title={source.name}
      onClose={onClose}
      footer={
        <>
          {onDelete && (
            <Button variant="ghost" onClick={onDelete}>
              Excluir
            </Button>
          )}
          <Button type="submit" form="portion" size="lg" className="flex-1" disabled={!isValid}>
            {submitLabel}
          </Button>
        </>
      }
    >
      <form
        id="portion"
        onSubmit={(event) => {
          event.preventDefault();
          if (isValid) void onSubmit({ grams, mealSlot, servingLabel: describePortion(serving, quantity, source.unitType) });
        }}
      >
        <div className="flex items-start justify-between gap-3">
          <div>
            <p className="text-4xl font-bold tracking-tight">
              {formatNumber(nutrients.calories)}
              <span className="ml-1.5 text-base font-medium tracking-normal text-text-secondary">kcal</span>
            </p>
            <p className="mt-1 text-sm text-text-secondary">
              {isValid ? `${formatNumber(grams, 1)} ${source.unitType}` : 'Informe a quantidade'}
              {source.brand && ` · ${source.brand}`}
            </p>
          </div>
          {favorite && (
            <IconButton
              icon={Star}
              label={favorite.active ? 'Remover dos favoritos' : 'Adicionar aos favoritos'}
              aria-pressed={favorite.active}
              onClick={favorite.onToggle}
              className={cx('-mr-2', favorite.active && '[&>svg]:fill-current')}
            />
          )}
        </div>

        <dl className="mt-4 grid grid-cols-4 gap-2 border-y border-border-subtle py-3 text-xs text-text-secondary">
          {MACROS.map(({ key, label, color }) => (
            <div key={key} className="min-w-0">
              <dt className="flex items-center gap-1.5">
                <span aria-hidden className={cx('size-1.5 shrink-0 rounded-full', color)} />
                <span className="truncate">{label}</span>
              </dt>
              <dd className="mt-0.5 text-sm font-semibold text-text-primary">{formatNumber(nutrients[key], 1)} g</dd>
            </div>
          ))}
        </dl>

        <div className="mt-5 flex items-end gap-2">
          <Button
            variant="secondary"
            size="lg"
            aria-label="Diminuir quantidade"
            disabled={quantity <= step}
            onClick={() => setQuantityText(toInputValue(quantity - step, 2))}
          >
            <Minus size={20} aria-hidden />
          </Button>
          <Input
            className="flex-1"
            label="Quantidade"
            inputMode="decimal"
            value={quantityText}
            onChange={setQuantityText}
            onFocus={(event) => event.target.select()}
          />
          <Button
            variant="secondary"
            size="lg"
            aria-label="Aumentar quantidade"
            onClick={() => setQuantityText(toInputValue(quantity + step, 2))}
          >
            <Plus size={20} aria-hidden />
          </Button>
        </div>

        <div role="radiogroup" aria-label="Medida" className="mt-3 flex flex-wrap gap-2">
          {[...servings.map((size) => ({ id: size.id, label: servingUnit(size), grams: size.grams })), { id: RAW_UNIT, label: source.unitType === 'ml' ? 'mililitros' : 'gramas', grams: null }].map(
            (option) => (
              <label
                key={option.id}
                className={cx(
                  'relative flex min-h-11 cursor-pointer items-center gap-1.5 rounded-xl border px-3 text-sm transition-colors duration-150',
                  'has-focus-visible:outline-2 has-focus-visible:outline-accent-primary',
                  option.id === servingId
                    ? 'border-accent-primary bg-accent-primary/8 font-medium'
                    : 'border-border-subtle bg-bg-elevated hover:border-border-strong',
                )}
              >
                <input
                  type="radio"
                  name="serving"
                  checked={option.id === servingId}
                  onChange={() => selectServing(option.id)}
                  className="absolute inset-0 cursor-pointer opacity-0"
                />
                {option.label}
                {option.grams !== null && !option.label.includes('(') && (
                  <span className="text-text-secondary">
                    {formatNumber(option.grams, 1)} {source.unitType}
                  </span>
                )}
              </label>
            ),
          )}
        </div>

        <Select
          className="mt-5"
          label="Refeição"
          value={mealSlot}
          options={MEAL_SLOTS.map((value) => ({ value, label: MEAL_LABELS[value] }))}
          onChange={setMealSlot}
        />
      </form>
    </Modal>
  );
}
