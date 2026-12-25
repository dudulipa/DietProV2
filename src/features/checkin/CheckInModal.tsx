import { ArrowRight } from 'lucide-react';
import { type ReactNode, useState } from 'react';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Select } from '@/components/ui/Input';
import { Modal } from '@/components/ui/Modal';
import { applyCheckIn } from '@/db/repositories/checkInRepo';
import { generateCheckInProposal, latestCheckIn } from '@/engine';
import type { AdaptiveData } from '@/hooks/useAdaptiveState';
import { showToast } from '@/hooks/useToast';
import type { MacroPreference, MacroTargets, UserProfile } from '@/types/domain';
import { cx } from '@/utils/cx';
import { formatShortDate } from '@/utils/date';
import { CONFIDENCE_LABELS, CONFIDENCE_TONE, MACRO_LABELS } from '@/utils/labels';
import { formatNumber, formatSigned, formatWeightDelta } from '@/utils/units';

const STEP_TITLES = ['Sua semana', 'Seu gasto', 'Sua meta'] as const;

const TARGET_ROWS: { key: keyof MacroTargets; label: string; unit: string; dot: string }[] = [
  { key: 'proteinGrams', label: 'Proteína', unit: 'g', dot: 'bg-macro-protein' },
  { key: 'carbsGrams', label: 'Carboidrato', unit: 'g', dot: 'bg-macro-carbs' },
  { key: 'fatGrams', label: 'Gordura', unit: 'g', dot: 'bg-macro-fat' },
  { key: 'fiberGrams', label: 'Fibras', unit: 'g', dot: 'bg-macro-fiber' },
];

const Stat = ({ label, value, note }: { label: string; value: string; note: string }) => (
  <div className="rounded-xl border border-border-subtle bg-bg-elevated p-3.5">
    <dt className="text-xs font-medium text-text-secondary">{label}</dt>
    <dd className="mt-1 text-xl font-semibold tracking-tight">
      {value}
      <span className="mt-0.5 block text-xs font-normal tracking-normal text-text-secondary">{note}</span>
    </dd>
  </div>
);

const Diff = ({ value, unit }: { value: number; unit: string }) => (
  <span className={cx('text-sm', value === 0 ? 'text-text-secondary' : 'font-medium text-text-primary')}>
    {value === 0 ? 'igual' : `${formatSigned(value)} ${unit}`}
  </span>
);

interface CheckInModalProps extends Pick<AdaptiveData, 'adaptive' | 'checkIns'> {
  profile: UserProfile;
  onClose: () => void;
}

export function CheckInModal({ profile, adaptive, checkIns, onClose }: CheckInModalProps) {
  const [step, setStep] = useState(0);
  const [preference, setPreference] = useState(profile.macroPreference);
  const [saving, setSaving] = useState(false);

  const { hitCalorieFloor, aggressiveDeficitWarning, ...proposal } = generateCheckInProposal(
    profile,
    adaptive,
    latestCheckIn(checkIns),
    preference,
  );
  const { previousTargets, proposedTargets, confidence } = proposal;
  const calibrated = confidence === 'medium' || confidence === 'high';
  const changes = (Object.keys(proposedTargets) as (keyof MacroTargets)[]).some((key) => proposedTargets[key] !== previousTargets[key]);
  const period = `${formatShortDate(proposal.periodStart)} a ${formatShortDate(proposal.periodEnd)}`;

  const finish = async (accepted: boolean) => {
    setSaving(true);
    const appliedTargets = accepted ? proposedTargets : previousTargets;
    await applyCheckIn(
      { ...proposal, id: crypto.randomUUID(), appliedTargets, userAccepted: accepted, createdAt: new Date().toISOString() },
      accepted ? { macroPreference: preference } : {},
    );
    showToast(accepted && changes ? `Nova meta: ${formatNumber(appliedTargets.calories)} kcal por dia.` : 'Check-in concluído. Meta mantida.');
    onClose();
  };

  let body: ReactNode;
  if (step === 0) {
    body = (
      <>
        <p className="mb-4 text-text-secondary">Registros de {period}</p>
        <dl className="grid grid-cols-2 gap-2">
          <Stat label="Alimentação" value={`${proposal.loggedDaysCount}`} note={proposal.loggedDaysCount === 1 ? 'dia completo' : 'dias completos'} />
          <Stat label="Pesagens" value={`${proposal.weighInsCount}`} note="no período" />
          <Stat
            label="Média diária"
            value={proposal.loggedDaysCount > 0 ? formatNumber(proposal.avgCaloriesLogged) : 'Sem dados'}
            note={`kcal, com meta de ${formatNumber(previousTargets.calories)}`}
          />
          <Stat
            label="Tendência de peso"
            value={formatWeightDelta(proposal.endTrendWeightKg - proposal.startTrendWeightKg, profile.weightUnit)}
            note="sem o ruído da balança"
          />
        </dl>
      </>
    );
  } else if (step === 1) {
    body = (
      <>
        <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
          {proposal.tdeeDelta !== 0 && (
            <>
              <span className="text-2xl font-semibold tracking-tight text-text-secondary">{formatNumber(proposal.previousTdee)}</span>
              <ArrowRight size={20} aria-label="para" className="self-center text-text-secondary" />
            </>
          )}
          <span className="text-4xl font-bold tracking-tight">{formatNumber(proposal.newTdee)}</span>
          <span className="text-text-secondary">kcal por dia</span>
        </div>
        <div className="mt-3">
          <Badge tone={CONFIDENCE_TONE[confidence]}>
            {confidence === 'bootstrapping' ? 'Aprendendo' : `Confiança ${CONFIDENCE_LABELS[confidence].title.toLowerCase()}`}
          </Badge>
        </div>
        <p className="mt-5 text-pretty">{proposal.explanationPtBr}</p>
        {calibrated && (
          <p className="mt-4 text-sm text-pretty text-text-secondary">
            A conta compara o que você comeu com o que a tendência de peso fez: cada quilo equivale a cerca de 7.700 kcal. O
            resultado muda aos poucos, para uma semana atípica não distorcer a meta.
          </p>
        )}
      </>
    );
  } else {
    body = (
      <>
        <div className="flex items-baseline justify-between gap-3">
          <p className="text-4xl font-bold tracking-tight">
            {formatNumber(proposedTargets.calories)}
            <span className="ml-1.5 text-base font-medium tracking-normal text-text-secondary">kcal por dia</span>
          </p>
          <Diff value={proposedTargets.calories - previousTargets.calories} unit="kcal" />
        </div>
        <dl className="mt-4 divide-y divide-border-subtle border-y border-border-subtle">
          {TARGET_ROWS.map(({ key, label, unit, dot }) => (
            <div key={key} className="flex min-h-12 items-center gap-2.5">
              <span aria-hidden className={cx('size-2 rounded-full', dot)} />
              <dt className="flex-1">{label}</dt>
              <dd className="flex items-baseline gap-3">
                <Diff value={proposedTargets[key] - previousTargets[key]} unit={unit} />
                <span className="w-16 text-right font-semibold">
                  {formatNumber(proposedTargets[key])} {unit}
                </span>
              </dd>
            </div>
          ))}
        </dl>
        {(hitCalorieFloor || aggressiveDeficitWarning) && (
          <p className="mt-4 rounded-xl border border-status-warning/40 bg-status-warning/8 px-3.5 py-3 text-sm">
            {hitCalorieFloor
              ? 'A meta parou no mínimo seguro. Um ritmo mais lento em Configurações costuma ser mais fácil de sustentar.'
              : 'É um déficit grande para o seu gasto. Considere um ritmo mais lento em Configurações.'}
          </p>
        )}
        <Select<MacroPreference>
          className="mt-5"
          label="Divisão dos macros"
          value={preference}
          options={(Object.keys(MACRO_LABELS) as MacroPreference[]).map((value) => ({ value, label: MACRO_LABELS[value].title }))}
          onChange={setPreference}
        />
      </>
    );
  }

  const isLast = step === STEP_TITLES.length - 1;
  return (
    <Modal
      title={STEP_TITLES[step] ?? STEP_TITLES[0]}
      onClose={onClose}
      footer={
        isLast ? (
          <>
            {changes && (
              <Button variant="secondary" size="lg" className="flex-1 px-3" disabled={saving} onClick={() => void finish(false)}>
                Manter atual
              </Button>
            )}
            <Button size="lg" className="flex-1 px-3" disabled={saving} onClick={() => void finish(true)}>
              {changes ? 'Usar nova meta' : 'Concluir'}
            </Button>
          </>
        ) : (
          <>
            {step > 0 && (
              <Button variant="ghost" size="lg" onClick={() => setStep(step - 1)}>
                Voltar
              </Button>
            )}
            <Button size="lg" className="flex-1" onClick={() => setStep(step + 1)}>
              Continuar
            </Button>
          </>
        )
      }
    >
      <div aria-hidden className="mb-5 grid grid-cols-3 gap-1.5">
        {STEP_TITLES.map((title, index) => (
          <div key={title} className={cx('h-1 rounded-full transition-colors duration-300', index <= step ? 'bg-accent-primary' : 'bg-border-subtle')} />
        ))}
      </div>
      <p className="sr-only" role="status">
        Passo {step + 1} de {STEP_TITLES.length}
      </p>
      {body}
    </Modal>
  );
}
