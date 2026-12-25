import { useState } from 'react';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Modal } from '@/components/ui/Modal';
import { deleteWeight, restoreWeight, saveWeight } from '@/db/repositories/weightRepo';
import { showToast } from '@/hooks/useToast';
import type { DateKey, WeightLog, WeightUnit } from '@/types/domain';
import { formatRelativeDate } from '@/utils/date';
import { formatWeight, kgToUnit, parseDecimal, toInputValue, unitToKg } from '@/utils/units';
import { weightError } from './weightLimits';

interface LogWeightModalProps {
  date: DateKey;
  today: DateKey;
  unit: WeightUnit;
  logs: WeightLog[];
  onClose: () => void;
}

const optionalNumber = (text: string) => (text.trim() ? parseDecimal(text) : undefined);

export function LogWeightModal({ date: initialDate, today, unit, logs, onClose }: LogWeightModalProps) {
  const [date, setDate] = useState(initialDate);
  const existing = logs.find((log) => log.date === date);
  const last = logs.findLast((log) => log.date < date);

  const fieldsFor = (log: WeightLog | undefined) => ({
    weight: log ? toInputValue(kgToUnit(log.weightKg, unit)) : '',
    waist: toInputValue(log?.waistCm),
    bodyFat: toInputValue(log?.bodyFatPercent),
  });
  const [fields, setFields] = useState(() => fieldsFor(existing));
  const [submitted, setSubmitted] = useState(false);

  const waist = optionalNumber(fields.waist);
  const bodyFat = optionalNumber(fields.bodyFat);
  const errors = {
    weight: weightError(fields.weight, unit),
    waist: waist === null || (waist !== undefined && (waist < 30 || waist > 250)) ? 'Informe entre 30 e 250 cm.' : null,
    bodyFat: bodyFat === null || (bodyFat !== undefined && (bodyFat < 2 || bodyFat > 70)) ? 'Informe entre 2% e 70%.' : null,
  };

  const save = async () => {
    setSubmitted(true);
    const weight = parseDecimal(fields.weight);
    if (weight === null || errors.weight || errors.waist || errors.bodyFat) return;
    // O campo mostra o peso arredondado: sem edição, o valor em kg guardado não pode mudar.
    const untouched = existing && fields.weight === fieldsFor(existing).weight;
    await saveWeight({
      date,
      weightKg: untouched ? existing.weightKg : unitToKg(weight, unit),
      waistCm: waist ?? undefined,
      bodyFatPercent: bodyFat ?? undefined,
      note: existing?.note,
    });
    navigator.vibrate?.(35);
    showToast(`Peso de ${formatRelativeDate(date, today).toLowerCase()} salvo.`);
    onClose();
  };

  const remove = async () => {
    if (!existing) return;
    await deleteWeight(existing.date);
    showToast('Pesagem excluída.', { label: 'Desfazer', onClick: () => void restoreWeight(existing) });
    onClose();
  };

  return (
    <Modal
      title={existing ? 'Editar pesagem' : 'Registrar peso'}
      onClose={onClose}
      footer={
        <>
          {existing && (
            <Button variant="ghost" onClick={() => void remove()}>
              Excluir
            </Button>
          )}
          <Button type="submit" form="weight-form" size="lg" className="flex-1">
            Salvar
          </Button>
        </>
      }
    >
      <form
        id="weight-form"
        noValidate
        className="grid grid-cols-2 gap-4"
        onSubmit={(event) => {
          event.preventDefault();
          void save();
        }}
      >
        <Input
          label="Peso"
          data-autofocus
          inputMode="decimal"
          suffix={unit}
          placeholder={last ? formatWeight(last.weightKg, unit).split(' ')[0] : unit === 'kg' ? '72,4' : '159,6'}
          value={fields.weight}
          onChange={(weight) => setFields({ ...fields, weight })}
          error={submitted ? errors.weight : null}
        />
        <Input
          label="Data"
          type="date"
          max={today}
          value={date}
          onChange={(value) => {
            if (!value || value > today) return;
            setDate(value);
            setFields(fieldsFor(logs.find((log) => log.date === value)));
          }}
        />
        <Input
          label="Cintura (opcional)"
          inputMode="decimal"
          suffix="cm"
          value={fields.waist}
          onChange={(value) => setFields({ ...fields, waist: value })}
          error={submitted ? errors.waist : null}
        />
        <Input
          label="Gordura (opcional)"
          inputMode="decimal"
          suffix="%"
          value={fields.bodyFat}
          onChange={(value) => setFields({ ...fields, bodyFat: value })}
          error={submitted ? errors.bodyFat : null}
        />
        <p className="col-span-2 text-sm text-text-secondary">
          Pese-se de manhã, depois do banheiro e antes de comer. Variações de um dia para o outro são quase sempre água, por
          isso o app acompanha a tendência.
        </p>
      </form>
    </Modal>
  );
}
