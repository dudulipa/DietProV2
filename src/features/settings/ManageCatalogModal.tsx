import { CookingPot, Plus, Trash2, Utensils } from 'lucide-react';
import { useState } from 'react';
import { Button, IconButton } from '@/components/ui/Button';
import { EmptyState } from '@/components/ui/EmptyState';
import { Modal } from '@/components/ui/Modal';
import { SegmentedControl } from '@/components/ui/SegmentedControl';
import { cacheFood, deleteFood } from '@/db/repositories/foodRepo';
import { CustomFoodModal } from '@/features/diary/CustomFoodModal';
import { RecipeBuilderModal } from '@/features/diary/RecipeBuilderModal';
import { showToast } from '@/hooks/useToast';
import type { FoodItem } from '@/types/domain';
import { formatNumber } from '@/utils/units';

type Tab = 'custom' | 'recipe';

interface ManageCatalogModalProps {
  /** Alimentos e receitas do usuário. */
  foods: FoodItem[];
  onClose: () => void;
}

export function ManageCatalogModal({ foods, onClose }: ManageCatalogModalProps) {
  const [tab, setTab] = useState<Tab>('custom');
  const [editing, setEditing] = useState<{ food?: FoodItem } | null>(null);
  const visible = foods.filter((food) => food.source === tab).sort((a, b) => a.name.localeCompare(b.name, 'pt-BR'));
  const createLabel = tab === 'custom' ? 'Criar alimento' : 'Criar receita';

  const remove = async (food: FoodItem) => {
    await deleteFood(food.id);
    showToast(`${food.name} excluído do catálogo.`, { label: 'Desfazer', onClick: () => void cacheFood(food) });
  };
  const finish = () => setEditing(null);

  return (
    <Modal
      title="Meus alimentos e receitas"
      onClose={onClose}
      tall
      wide
      footer={
        <Button size="lg" icon={Plus} className="flex-1" onClick={() => setEditing({})}>
          {createLabel}
        </Button>
      }
    >
      <SegmentedControl<Tab>
        label="Tipo"
        value={tab}
        options={[
          { value: 'custom', label: 'Alimentos' },
          { value: 'recipe', label: 'Receitas' },
        ]}
        onChange={setTab}
      />
      {visible.length === 0 ? (
        <EmptyState
          icon={tab === 'custom' ? Utensils : CookingPot}
          title={tab === 'custom' ? 'Nenhum alimento seu ainda' : 'Nenhuma receita ainda'}
          description={
            tab === 'custom'
              ? 'Cadastre o que não está na tabela, com os valores do rótulo.'
              : 'Monte um prato com vários ingredientes e registre por porção.'
          }
        />
      ) : (
        <ul className="mt-3 divide-y divide-border-subtle">
          {visible.map((food) => (
            <li key={food.id} className="flex items-center gap-1">
              <button
                type="button"
                aria-label={`Editar ${food.name}`}
                onClick={() => setEditing({ food })}
                className="min-h-15 min-w-0 flex-1 rounded-xl py-2 text-left hover:text-accent-primary"
              >
                <span className="block truncate font-medium">{food.name}</span>
                <span className="block truncate text-sm text-text-secondary">
                  {food.brand && `${food.brand}, `}
                  {formatNumber(food.per100g.calories)} kcal por 100 {food.unitType}
                </span>
              </button>
              <IconButton icon={Trash2} label={`Excluir ${food.name}`} onClick={() => void remove(food)} />
            </li>
          ))}
        </ul>
      )}
      {visible.length > 0 && <p className="mt-4 text-sm text-text-secondary">Editar ou excluir aqui não muda o que já está no diário.</p>}
      {editing && tab === 'custom' && <CustomFoodModal food={editing.food} onSaved={finish} onClose={finish} />}
      {editing && tab === 'recipe' && <RecipeBuilderModal recipe={editing.food} onSaved={finish} onClose={finish} />}
    </Modal>
  );
}
