import { Input } from '@/components/ui/Input';
import { SegmentedControl } from '@/components/ui/SegmentedControl';
import { consistencyWarning, NUTRIENT_FIELDS, type NutritionErrors, type NutritionForm, switchBasis } from './nutritionForm';

interface NutritionFieldsProps {
  form: NutritionForm;
  errors: NutritionErrors;
  onChange: (form: NutritionForm) => void;
}

/** Campos comuns ao cadastro manual e à revisão do rótulo lido pela câmera. */
export function NutritionFields({ form, errors, onChange }: NutritionFieldsProps) {
  const set = (changes: Partial<NutritionForm>) => onChange({ ...form, ...changes });
  const warning = consistencyWarning(form.values);
  return (
    <div className="grid gap-4">
      <Input
        label="Nome"
        data-autofocus
        maxLength={120}
        placeholder="Granola tradicional"
        value={form.name}
        error={errors.name}
        onChange={(name) => set({ name })}
      />
      <div className="grid grid-cols-2 items-start gap-4">
        <Input label="Marca (opcional)" maxLength={80} value={form.brand} onChange={(brand) => set({ brand })} />
        <Input
          label="Código de barras"
          inputMode="numeric"
          maxLength={14}
          placeholder="Opcional"
          value={form.barcode}
          error={errors.barcode}
          onChange={(barcode) => set({ barcode })}
        />
        <Input label="Nome da porção" maxLength={60} value={form.servingLabel} onChange={(servingLabel) => set({ servingLabel })} />
        <Input
          label="Peso da porção"
          inputMode="decimal"
          suffix={form.unitType}
          placeholder="30"
          value={form.servingGrams}
          error={errors.servingGrams}
          onChange={(servingGrams) => set({ servingGrams })}
        />
      </div>
      <div className="grid grid-cols-[1fr_auto] items-end gap-3">
        <SegmentedControl
          label="Os valores abaixo são"
          value={form.basis}
          options={[
            { value: '100', label: `Por 100 ${form.unitType}` },
            { value: 'serving', label: 'Por porção' },
          ]}
          onChange={(basis) => onChange(switchBasis(form, basis))}
        />
        <SegmentedControl
          label="Unidade"
          value={form.unitType}
          options={[
            { value: 'g', label: 'g' },
            { value: 'ml', label: 'ml' },
          ]}
          onChange={(unitType) => set({ unitType })}
        />
      </div>
      <div className="grid grid-cols-2 items-start gap-4">
        {NUTRIENT_FIELDS.map(({ key, label, unit, required }) => (
          <Input
            key={key}
            className={key === 'calories' ? 'col-span-2' : undefined}
            label={label}
            inputMode="decimal"
            suffix={unit}
            placeholder={required ? undefined : 'Opcional'}
            value={form.values[key]}
            error={errors[key]}
            onChange={(value) => set({ values: { ...form.values, [key]: value } })}
          />
        ))}
      </div>
      {warning && (
        <p role="status" className="rounded-xl border border-status-warning/40 bg-status-warning/8 px-3.5 py-3 text-sm">
          {warning}
        </p>
      )}
    </div>
  );
}
