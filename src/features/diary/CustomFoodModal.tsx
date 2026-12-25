import { ScanText } from 'lucide-react';
import { useState } from 'react';
import { Button } from '@/components/ui/Button';
import { Modal } from '@/components/ui/Modal';
import { saveCustomFood } from '@/db/repositories/foodRepo';
import type { FoodItem } from '@/types/domain';
import { focusFirstError } from '@/utils/focusFirstError';
import { NutritionFields } from './NutritionFields';
import { draftFromForm, emptyForm, formFromFood, type NutritionForm, validateForm } from './nutritionForm';

interface CustomFoodModalProps {
  /** Alimento em edição; ausente ao criar. */
  food?: FoodItem;
  initial?: Partial<NutritionForm>;
  /** Mostrado quando o usuário chegou aqui por um código não encontrado. */
  notice?: string;
  /** Recebe o que já foi digitado, para a leitura não apagar nome e código. */
  onScanLabel?: (form: NutritionForm) => void;
  onSaved: (food: FoodItem) => void;
  onClose: () => void;
}

export function CustomFoodModal({ food, initial, notice, onScanLabel, onSaved, onClose }: CustomFoodModalProps) {
  const [form, setForm] = useState(() => (food ? formFromFood(food) : emptyForm(initial)));
  const [submitted, setSubmitted] = useState(false);
  const errors = validateForm(form);

  const save = async () => {
    setSubmitted(true);
    if (Object.keys(errors).length > 0) return focusFirstError();
    onSaved(await saveCustomFood(draftFromForm(form), food));
  };

  return (
    <Modal
      title={food ? 'Editar alimento' : 'Criar alimento'}
      onClose={onClose}
      footer={
        <Button size="lg" className="flex-1" onClick={() => void save()}>
          Salvar alimento
        </Button>
      }
    >
      {notice && <p className="mb-4 text-sm text-pretty text-text-secondary">{notice}</p>}
      {onScanLabel && (
        <Button variant={notice ? 'primary' : 'secondary'} icon={ScanText} className="mb-5 w-full" onClick={() => onScanLabel(form)}>
          Escanear tabela nutricional
        </Button>
      )}
      <NutritionFields form={form} errors={submitted ? errors : {}} onChange={setForm} />
    </Modal>
  );
}
