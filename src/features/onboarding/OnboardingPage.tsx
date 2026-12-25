import { ArrowLeft } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Logo } from '@/components/layout/Logo';
import { Button } from '@/components/ui/Button';
import { MacroSplit } from '@/components/ui/MacroSplit';
import { createProfile } from '@/db/repositories/profileRepo';
import { AboutFields, CheckInDayField, CustomTdeeField, GoalFields, MacroFields } from '@/features/profile/ProfileFields';
import { EMPTY_DRAFT, type InitialPlan, planFromDraft, type ProfileDraft, validateDraft } from '@/features/profile/profileDraft';
import { RestoreBackupButton } from '@/features/settings/RestoreBackup';
import { useToday } from '@/hooks/useToday';
import { cx } from '@/utils/cx';
import { formatNumber } from '@/utils/units';
import { OnboardingStepSummary } from './OnboardingStepSummary';

const STEPS = [
  { title: 'Sobre você', description: 'O suficiente para uma primeira estimativa. Nada sai deste aparelho.' },
  { title: 'Seu objetivo', description: 'Dá para mudar quando quiser, sem perder o histórico.' },
  { title: 'Suas preferências', description: 'Como dividir as calorias e quando revisar a meta.' },
  { title: 'Seu plano inicial', description: 'Um ponto de partida que o app vai corrigir com os seus dados.' },
] as const;

async function saveInitialProfile(plan: InitialPlan, date: string): Promise<void> {
  const now = new Date().toISOString();
  await createProfile(
    {
      id: 'default',
      ...plan.fields,
      initialWeightKg: plan.weightKg,
      bootstrapTdee: plan.bootstrapTdee,
      currentTargets: plan.targets,
      remindersEnabled: false,
      onboardingCompleted: true,
      createdAt: now,
      updatedAt: now,
    },
    { date, weightKg: plan.weightKg, createdAt: now, updatedAt: now },
  );
}

export function OnboardingPage() {
  const navigate = useNavigate();
  const today = useToday();
  const [step, setStep] = useState(0);
  const [draft, setDraft] = useState<ProfileDraft>(EMPTY_DRAFT);
  const [showErrors, setShowErrors] = useState(false);
  const headingRef = useRef<HTMLHeadingElement>(null);

  const plan = planFromDraft(draft, today);
  const errors = validateDraft(draft, today);
  const stepIsValid = step === 0 ? !errors.sex && !errors.birthYear && !errors.height && !errors.weight : step !== 2 || !errors.customTdee;
  const change = (changes: Partial<ProfileDraft>) => setDraft((current) => ({ ...current, ...changes }));

  useEffect(() => {
    window.scrollTo(0, 0);
    headingRef.current?.focus();
  }, [step]);

  const next = async () => {
    setShowErrors(!stepIsValid);
    if (!stepIsValid) return;
    if (step < STEPS.length - 1) return setStep(step + 1);
    if (!plan) return;
    await saveInitialProfile(plan, today);
    navigate('/', { replace: true });
  };

  const { title, description } = STEPS[step] ?? STEPS[0];
  const isSummary = step === STEPS.length - 1;

  return (
    <main>
      <form
        noValidate
        className="mx-auto flex min-h-dvh max-w-5xl flex-col px-4 pt-[max(1rem,env(safe-area-inset-top))] md:px-8 md:pt-10"
        onSubmit={(event) => {
          event.preventDefault();
          void next();
        }}
      >
        <header className="flex items-center gap-2.5">
          <Logo />
          <span className="text-lg font-semibold tracking-tight">MacroPulse</span>
          <span className="ml-auto text-sm text-text-secondary">
            Passo {step + 1} de {STEPS.length}
          </span>
        </header>
        <div aria-hidden className="mt-4 grid grid-cols-4 gap-1.5">
          {STEPS.map(({ title: key }, index) => (
            <div key={key} className={cx('h-1 rounded-full transition-colors duration-300', index <= step ? 'bg-accent-primary' : 'bg-border-subtle')} />
          ))}
        </div>

        <div className={cx('mt-7 grid flex-1 content-start gap-8 pb-8 md:mt-10', !isSummary && 'md:grid-cols-[minmax(0,1fr)_20rem] md:gap-12')}>
          <div className="min-w-0">
            <h1 ref={headingRef} tabIndex={-1} className="text-2xl font-semibold tracking-tight outline-none sm:text-3xl">
              {step === 3 && draft.name.trim() ? `${draft.name.trim()}, este é o seu plano inicial` : title}
            </h1>
            <p className="mt-1.5 mb-6 text-pretty text-text-secondary">{description}</p>

            {step === 0 && <AboutFields draft={draft} today={today} errors={showErrors ? errors : {}} onChange={change} withWeight />}
            {step === 0 && (
              <div className="mt-6 flex flex-wrap items-center gap-x-2 text-sm text-text-secondary">
                Já usava o MacroPulse?
                <RestoreBackupButton variant="ghost" label="Restaurar um backup" className="px-2 text-text-primary!" isFirstUse />
              </div>
            )}
            {step === 1 && <GoalFields draft={draft} today={today} onChange={change} />}
            {step === 2 && (
              <div className="grid gap-6">
                <MacroFields draft={draft} today={today} onChange={change} />
                <CheckInDayField value={draft.checkInDay} onChange={(checkInDay) => change({ checkInDay })} />
                <CustomTdeeField draft={draft} errors={errors} onChange={change} />
              </div>
            )}
            {isSummary && plan && <OnboardingStepSummary plan={plan} />}
          </div>
          {!isSummary && <LivePreview plan={plan} />}
        </div>

        <footer className="sticky bottom-0 -mx-4 border-t border-border-subtle bg-bg-base px-4 pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] md:-mx-8 md:px-8 md:pb-6">
          {plan && !isSummary && (
            <p className="mb-3 flex justify-between text-sm text-text-secondary md:hidden">
              <span>
                Gasto <span className="font-semibold text-text-primary">{formatNumber(plan.bootstrapTdee)}</span>
              </span>
              <span>
                Meta <span className="font-semibold text-text-primary">{formatNumber(plan.targets.calories)} kcal</span>
              </span>
            </p>
          )}
          <div className="flex gap-2">
            {step > 0 && (
              <Button variant="secondary" size="lg" icon={ArrowLeft} onClick={() => setStep(step - 1)}>
                Voltar
              </Button>
            )}
            <Button type="submit" size="lg" className="flex-1 md:ml-auto md:max-w-60">
              {isSummary ? 'Começar' : 'Continuar'}
            </Button>
          </div>
        </footer>
      </form>
    </main>
  );
}

function LivePreview({ plan }: { plan: InitialPlan | null }) {
  return (
    <aside aria-label="Prévia do plano" className="hidden md:block">
      <div className="sticky top-10 rounded-2xl border border-border-subtle bg-bg-surface p-5">
        <h2 className="text-sm font-semibold tracking-wider text-text-secondary uppercase">Prévia</h2>
        {plan ? (
          <>
            <p className="mt-4 text-sm text-text-secondary">Gasto diário estimado</p>
            <p className="text-4xl font-bold tracking-tight">
              {formatNumber(plan.bootstrapTdee)}
              <span className="ml-1 text-base font-medium text-text-secondary">kcal</span>
            </p>
            <p className="mt-5 text-sm text-text-secondary">Meta para o seu objetivo</p>
            <p className="text-2xl font-semibold tracking-tight">
              {formatNumber(plan.targets.calories)}
              <span className="ml-1 text-sm font-medium text-text-secondary">kcal</span>
            </p>
            <MacroSplit targets={plan.targets} className="mt-5" />
          </>
        ) : (
          <p className="mt-3 text-sm text-pretty text-text-secondary">
            Preencha ano de nascimento, altura e peso para ver sua estimativa mudar em tempo real.
          </p>
        )}
      </div>
    </aside>
  );
}
