import { useLiveQuery } from 'dexie-react-hooks';
import { ScanBarcode, ScanText, Zap } from 'lucide-react';
import { lazy, Suspense, useState } from 'react';
import { Button } from '@/components/ui/Button';
import { Modal } from '@/components/ui/Modal';
import { Skeleton } from '@/components/ui/Skeleton';
import { db } from '@/db/database';
import { addFoodEntry, addQuickEntry } from '@/db/repositories/foodLogRepo';
import { cacheFood, toggleFavorite } from '@/db/repositories/foodRepo';
import { showToast } from '@/hooks/useToast';
import type { DateKey, FoodItem, MealSlot } from '@/types/domain';
import { MEAL_LABELS } from '@/utils/labels';
import { CustomFoodModal } from './CustomFoodModal';
import { FoodPortionModal, type PortionResult } from './FoodPortionModal';
import { FoodSearchModal } from './FoodSearchModal';
import type { NutritionForm } from './nutritionForm';
import { defaultPortion } from './portion';
import { QuickAddModal } from './QuickAddModal';
import { RecipeBuilderModal } from './RecipeBuilderModal';

const BarcodeScannerModal = lazy(async () => ({
  default: (await import('@/features/scanner/BarcodeScannerModal')).BarcodeScannerModal,
}));
const LabelOcrModal = lazy(async () => ({ default: (await import('@/features/scanner/LabelOcrModal')).LabelOcrModal }));

const NOT_FOUND_NOTICE = {
  missing: 'Este código ainda não está no Open Food Facts. Fotografe a tabela nutricional ou preencha os valores.',
  offline: 'Não deu para consultar o Open Food Facts agora. Fotografe a tabela nutricional ou preencha os valores.',
};

export type FlowStep =
  | { type: 'search' }
  | { type: 'quickAdd' }
  | { type: 'recipe' }
  | { type: 'portion'; food: FoodItem }
  | { type: 'barcode' }
  | { type: 'label'; initial?: Partial<NutritionForm> }
  | { type: 'customFood'; initial: Partial<NutritionForm>; notice?: string };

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
  /** Descarta scanner e cadastro: voltar da porção não reabre o que já foi concluído. */
  const continueWith = (step: FlowStep) => setStack((current) => [...current.filter(({ type }) => type === 'search'), step]);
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
            shortcuts={[
              { icon: Zap, label: 'Rápido', name: 'Lançamento rápido', onClick: () => push({ type: 'quickAdd' }) },
              { icon: ScanBarcode, label: 'Código', name: 'Ler código de barras', onClick: () => push({ type: 'barcode' }) },
              { icon: ScanText, label: 'Rótulo', name: 'Ler tabela nutricional', onClick: () => push({ type: 'label' }) },
            ]}
            onSelect={(food) => {
              void cacheFood(food);
              push({ type: 'portion', food });
            }}
            onCreateFood={(name) => push({ type: 'customFood', initial: { name } })}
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
            initial={step.initial}
            notice={step.notice}
            onScanLabel={({ name, brand, barcode }) => push({ type: 'label', initial: { name, brand, barcode } })}
            onSaved={(food) => continueWith({ type: 'portion', food })}
            onClose={pop}
          />
        );
      case 'barcode':
        return (
          <Suspense key={index} fallback={<LoadingCamera onClose={pop} />}>
            <BarcodeScannerModal
              onFound={(food) => continueWith({ type: 'portion', food })}
              onNotFound={(barcode, reason) =>
                continueWith({ type: 'customFood', initial: { barcode }, notice: NOT_FOUND_NOTICE[reason] })
              }
              onClose={pop}
            />
          </Suspense>
        );
      case 'label':
        return (
          <Suspense key={index} fallback={<LoadingCamera onClose={pop} />}>
            <LabelOcrModal initial={step.initial} onSaved={(food) => continueWith({ type: 'portion', food })} onClose={pop} />
          </Suspense>
        );
      case 'recipe':
        return <RecipeBuilderModal key={index} onSaved={(food) => continueWith({ type: 'portion', food })} onClose={pop} />;
    }
  };

  return <>{stack.map(renderStep)}</>;
}

const LoadingCamera = ({ onClose }: { onClose: () => void }) => (
  <Modal title="Abrindo a câmera" onClose={onClose}>
    <Skeleton className="aspect-4/3 bg-bg-elevated" />
  </Modal>
);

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
