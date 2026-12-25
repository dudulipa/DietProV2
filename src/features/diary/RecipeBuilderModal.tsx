import { CookingPot, Plus, Trash2 } from 'lucide-react';
import { useState } from 'react';
import { Button, IconButton } from '@/components/ui/Button';
import { EmptyState } from '@/components/ui/EmptyState';
import { Input } from '@/components/ui/Input';
import { Modal } from '@/components/ui/Modal';
import { computeRecipe, saveRecipe } from '@/db/repositories/foodRepo';
import type { FoodItem, RecipeIngredient } from '@/types/domain';
import { focusFirstError } from '@/utils/focusFirstError';
import { scaleNutrients } from '@/utils/nutrition';
import { formatNumber, parseDecimal, toInputValue } from '@/utils/units';
import { CustomFoodModal } from './CustomFoodModal';
import { FoodSearchModal } from './FoodSearchModal';
import { defaultPortion, practicalServings } from './portion';

interface IngredientRow extends Omit<RecipeIngredient, 'grams'> {
  key: string;
  grams: string;
}

interface RecipeBuilderModalProps {
  recipe?: FoodItem;
  onSaved: (food: FoodItem) => void;
  onClose: () => void;
}

const toRow = (item: RecipeIngredient): IngredientRow => ({ ...item, key: crypto.randomUUID(), grams: toInputValue(item.grams) });

function rowFromFood(food: FoodItem): IngredientRow {
  const { servingId, quantity } = defaultPortion(food);
  const grams = practicalServings(food).find((size) => size.id === servingId)?.grams ?? quantity;
  return toRow({ foodId: food.id, foodName: food.name, grams, nutrientsSnapshot: food.per100g });
}

export function RecipeBuilderModal({ recipe, onSaved, onClose }: RecipeBuilderModalProps) {
  const [name, setName] = useState(recipe?.name ?? '');
  const [rows, setRows] = useState(() => (recipe?.recipeIngredients ?? []).map(toRow));
  const [servings, setServings] = useState(toInputValue(recipe?.recipeServingsCount ?? 4));
  const [finalWeight, setFinalWeight] = useState(toInputValue(recipe?.recipeFinalWeightGrams));
  const [picking, setPicking] = useState<'search' | { newFood: string } | null>(null);
  const [submitted, setSubmitted] = useState(false);

  const ingredients = rows.map(({ key: _key, grams, ...item }) => ({ ...item, grams: parseDecimal(grams) ?? 0 }));
  const servingsCount = parseDecimal(servings) ?? 0;
  const finalWeightGrams = finalWeight.trim() ? (parseDecimal(finalWeight) ?? 0) : undefined;
  const errors = {
    name: name.trim() ? null : 'Dê um nome à receita.',
    servings: servingsCount > 0 && servingsCount <= 200 ? null : 'Informe o número de porções.',
    finalWeight: finalWeightGrams === undefined || finalWeightGrams > 0 ? null : 'Peso inválido.',
    ingredients: rows.length === 0 ? 'Adicione ao menos um ingrediente.' : ingredients.some((i) => i.grams <= 0) ? 'Há ingrediente sem peso.' : null,
  };
  const isValid = Object.values(errors).every((error) => error === null);

  const { per100g, totalGrams, servingGrams } = computeRecipe({ ingredients, servingsCount, finalWeightGrams });
  const summary = [
    { label: 'Receita toda', grams: totalGrams },
    { label: 'Por porção', grams: servingGrams },
    { label: 'Por 100 g', grams: 100 },
  ];

  const add = (food: FoodItem) => {
    setRows((current) => [...current, rowFromFood(food)]);
    setPicking(null);
  };

  const save = async () => {
    setSubmitted(true);
    if (!isValid) return focusFirstError();
    onSaved(await saveRecipe({ name: name.trim(), ingredients, servingsCount, finalWeightGrams }, recipe));
  };

  return (
    <Modal
      title={recipe ? 'Editar receita' : 'Criar receita'}
      onClose={onClose}
      tall
      wide
      footer={
        <Button size="lg" className="flex-1" onClick={() => void save()}>
          Salvar receita
        </Button>
      }
    >
      <Input
        label="Nome da receita"
        maxLength={120}
        placeholder="Frango xadrez da semana"
        value={name}
        error={submitted ? errors.name : null}
        onChange={setName}
      />

      <h3 className="mt-6 text-sm font-medium text-text-secondary">Ingredientes (peso cru ou como entram na panela)</h3>
      {rows.length === 0 ? (
        <EmptyState icon={CookingPot} title="Nenhum ingrediente ainda" />
      ) : (
        <ul className="mt-1 divide-y divide-border-subtle">
          {rows.map((row, index) => (
            <li key={row.key} className="flex items-center gap-2 py-2">
              <div className="min-w-0 flex-1">
                <p className="line-clamp-2 text-sm font-medium">{row.foodName}</p>
                <p className="text-xs text-text-secondary">
                  {formatNumber(scaleNutrients(row.nutrientsSnapshot, ingredients[index]?.grams ?? 0).calories)} kcal
                </p>
              </div>
              <Input
                className="w-28"
                label={`Peso de ${row.foodName}`}
                hideLabel
                inputMode="decimal"
                suffix="g"
                value={row.grams}
                onChange={(grams) => setRows(rows.map((item) => (item.key === row.key ? { ...item, grams } : item)))}
              />
              <IconButton
                icon={Trash2}
                label={`Remover ${row.foodName}`}
                onClick={() => setRows(rows.filter((item) => item.key !== row.key))}
              />
            </li>
          ))}
        </ul>
      )}
      <Button variant="secondary" icon={Plus} className="mt-2 w-full" onClick={() => setPicking('search')}>
        Adicionar ingrediente
      </Button>
      {submitted && errors.ingredients && <p className="mt-2 text-xs text-status-warning">{errors.ingredients}</p>}

      <div className="mt-6 grid grid-cols-2 items-start gap-4">
        <Input label="Rende quantas porções" inputMode="decimal" value={servings} error={submitted ? errors.servings : null} onChange={setServings} />
        <Input
          label="Peso pronto (opcional)"
          inputMode="decimal"
          suffix="g"
          placeholder={formatNumber(ingredients.reduce((sum, item) => sum + item.grams, 0))}
          hint="Pese a panela pronta: cozinhar muda o peso, não as calorias."
          value={finalWeight}
          error={submitted ? errors.finalWeight : null}
          onChange={setFinalWeight}
        />
      </div>

      {rows.length > 0 && (
        <table className="mt-6 w-full text-right text-sm">
          <caption className="sr-only">Nutrientes da receita</caption>
          <thead className="text-xs text-text-secondary">
            <tr>
              <th className="py-2 text-left font-medium">Total</th>
              {['kcal', 'P', 'C', 'G'].map((head) => (
                <th key={head} className="py-2 font-medium">
                  {head}
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-border-subtle border-t border-border-subtle">
            {summary.map(({ label, grams }) => {
              const total = scaleNutrients(per100g, grams);
              return (
                <tr key={label}>
                  <th className="py-2.5 text-left font-normal">
                    {label} <span className="text-text-secondary">{label !== 'Por 100 g' && `${formatNumber(grams)} g`}</span>
                  </th>
                  <td className="font-semibold">{formatNumber(total.calories)}</td>
                  <td>{formatNumber(total.protein, 1)}</td>
                  <td>{formatNumber(total.carbs, 1)}</td>
                  <td>{formatNumber(total.fat, 1)}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      )}

      {picking && (
        <FoodSearchModal
          title="Adicionar ingrediente"
          onSelect={add}
          onCreateFood={(newFood) => setPicking({ newFood })}
          onClose={() => setPicking(null)}
        />
      )}
      {picking && picking !== 'search' && (
        <CustomFoodModal initial={{ name: picking.newFood }} onSaved={add} onClose={() => setPicking('search')} />
      )}
    </Modal>
  );
}
