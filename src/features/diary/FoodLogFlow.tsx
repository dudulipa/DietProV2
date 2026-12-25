import { useLiveQuery } from 'dexie-react-hooks';
import { Zap } from 'lucide-react';
import { useState } from 'react';
import { Button } from '@/components/ui/Button';
import { db } from '@/db/database';
import { addFoodEntry, addQuickEntry } from '@/db/repositories/foodLogRepo';
import { cacheFood, toggleFavorite } from '@/db/repositories/foodRepo';
import { showToast } from '@/hooks/useToast';
import type { DateKey, FoodItem, MealSlot } from '@/types/domain';
import { MEAL_LABELS } from '@/utils/labels';
import { CustomFoodModal } from './CustomFoodModal';
import { FoodPortionModal, type PortionResult } from './FoodPortionModal';
import { FoodSearchModal } from './FoodSearchModal';
import { defaultPortion } from './portion';
import { QuickAddModal } from './QuickAddModal';
import { RecipeBuilderModal } from './RecipeBuilderModal';

export type FlowStep =
  | { type: 'search' }
  | { type: 'quickAdd' }
  | { type: 'recipe' }
  | { type: 'portion'; food: FoodItem }
  | { type: 'customFood'; name?: string; barcode?: string };

export interface FoodLogTarget {
  date: DateKey;
  mealSlot: MealSlot;
  start: FlowStep;
}

/** Orquestra o registro de um alimento: cada passo empilha um diálogo sobre o anterior. */
export function FoodLogFlow({ date, mealSlot, start, onClose }: FoodLogTarget & { onClose: () => void }) {
  const [stack, setStack] = useState<FlowStep[]>([start]);
  const [loggedCount, setLoggedCount] = useState(0);

  const push = (step: FlowStep) => setStack((current) => [...current, step]);
  /** Troca o passo atual: voltar da porção não reabre um cadastro já salvo. */
  const replaceTop = (step: FlowStep) => setStack((current) => [...current.slice(0, -1), step]);
  const pop = () => (stack.length > 1 ? setStack(stack.slice(0, -1)) : onClose());

  /** Quem veio da busca volta para ela, pronto para o próximo item da refeição. */
  const finishEntry = (name: string, slot: MealSlot) => {
    showToast(`${name} registrado em ${MEAL_LABELS[slot].toLowerCase()}.`);
    navigator.vibrate?.(20);
    if (stack[0]?.type !== 'search') return onClose();
    setLoggedCount((count) => count + 1);
    setStack([{ type: 'search' }]);
  };

  const renderStep = (step: FlowStep, index: number) => {
    switch (step.type) {
      case 'search':
        return (
          <FoodSearchModal
            // Novo a cada item registrado: a busca volta limpa e com o foco no campo.
            key={`search-${loggedCount}`}
            title={MEAL_LABELS[mealSlot]}
            shortcuts={[{ icon: Zap, label: 'Rápido', name: 'Lançamento rápido', onClick: () => push({ type: 'quickAdd' }) }]}
            onSelect={(food) => {
              void cacheFood(food);
              push({ type: 'portion', food });
            }}
            onCreateFood={(name) => push({ type: 'customFood', name })}
            onCreateRecipe={() => push({ type: 'recipe' })}
            onClose={pop}
            footer={
              loggedCount > 0 && (
                <Button size="lg" className="flex-1" onClick={onClose}>
                  Concluir com {loggedCount} {loggedCount === 1 ? 'item' : 'itens'}
                </Button>
              )
            }
          />
        );
      case 'portion':
        return (
          <NewPortion
            key={index}
            food={step.food}
            mealSlot={mealSlot}
            onClose={pop}
            onSubmit={async (result) => {
              await addFoodEntry({ date, food: step.food, ...result });
              finishEntry(step.food.name, result.mealSlot);
            }}
          />
        );
      case 'quickAdd':
        return (
          <QuickAddModal
            key={index}
            mealSlot={mealSlot}
            onClose={pop}
            onSubmit={async (values) => {
              await addQuickEntry({ date, ...values });
              finishEntry(values.foodName, values.mealSlot);
            }}
          />
        );
      case 'customFood':
        return (
          <CustomFoodModal
            key={index}
            initial={{ name: step.name ?? '', barcode: step.barcode ?? '' }}
            onSaved={(food) => replaceTop({ type: 'portion', food })}
            onClose={pop}
          />
        );
      case 'recipe':
        return <RecipeBuilderModal key={index} onSaved={(food) => replaceTop({ type: 'portion', food })} onClose={pop} />;
    }
  };

  return <>{stack.map(renderStep)}</>;
}

interface NewPortionProps {
  food: FoodItem;
  mealSlot: MealSlot;
  onSubmit: (result: PortionResult) => Promise<void>;
  onClose: () => void;
}

function NewPortion({ food, mealSlot, onSubmit, onClose }: NewPortionProps) {
  const current = useLiveQuery(() => db.foods.get(food.id), [food.id]) ?? food;
  return (
    <FoodPortionModal
      source={food}
      initial={defaultPortion(food)}
      mealSlot={mealSlot}
      submitLabel="Registrar"
      favorite={{ active: current.isFavorite, onToggle: () => void toggleFavorite(current) }}
      onSubmit={onSubmit}
      onClose={onClose}
    />
  );
}
