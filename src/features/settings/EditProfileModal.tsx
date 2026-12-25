import { useState } from 'react';
import { Button } from '@/components/ui/Button';
import { Modal } from '@/components/ui/Modal';
import { updateProfile } from '@/db/repositories/profileRepo';
import { AboutFields, CustomTdeeField, GoalFields, MacroFields } from '@/features/profile/ProfileFields';
import { draftFromProfile, planFromDraft, type ProfileDraft, reviseProfile, validateDraft } from '@/features/profile/profileDraft';
import type { AdaptiveData } from '@/hooks/useAdaptiveState';
import { showToast } from '@/hooks/useToast';
import type { DateKey, UserProfile } from '@/types/domain';
import { focusFirstError } from '@/utils/focusFirstError';
import { formatNumber } from '@/utils/units';

export type ProfileSection = 'about' | 'goal' | 'macros';

const TITLES: Record<ProfileSection, string> = { about: 'Sobre você', goal: 'Objetivo e ritmo', macros: 'Divisão dos macros' };

interface EditProfileModalProps extends Pick<AdaptiveData, 'adaptive' | 'simulate'> {
  section: ProfileSection;
  profile: UserProfile;
  today: DateKey;
  onClose: () => void;
}

export function EditProfileModal({ section, profile, adaptive, simulate, today, onClose }: EditProfileModalProps) {
  const [draft, setDraft] = useState<ProfileDraft>(() => draftFromProfile(profile, adaptive.currentTrendWeightKg));
  const [submitted, setSubmitted] = useState(false);
  const change = (changes: Partial<ProfileDraft>) => setDraft((current) => ({ ...current, ...changes }));

  const fields = planFromDraft(draft, today)?.fields;
  const revision = fields && reviseProfile(profile, fields, today);
  const tdee = revision ? simulate(revision.revised).currentTdee : adaptive.currentTdee;
  const targets = revision?.affectsTargets ? planFromDraft(draft, today, tdee)?.targets : undefined;
  const from = profile.currentTargets.calories;
  const to = targets?.calories ?? from;
  const errors = submitted ? validateDraft(draft, today) : {};

  const save = async () => {
    setSubmitted(true);
    if (!revision) return focusFirstError();
    await updateProfile({ ...revision.revised, currentTargets: targets ?? profile.currentTargets });
    showToast(to === from ? 'Alterações salvas.' : `Nova meta: ${formatNumber(to)} kcal por dia.`);
    onClose();
  };

  return (
    <Modal
      title={TITLES[section]}
      onClose={onClose}
      wide
      footer={
        <div className="flex w-full items-center justify-between gap-4">
          <p role="status" className="text-sm text-text-secondary">
            {to === from ? 'Meta diária' : `De ${formatNumber(from)} para`}
            <span className="block text-lg leading-tight font-semibold tracking-tight text-text-primary">{formatNumber(to)} kcal</span>
          </p>
          <Button size="lg" className="px-8" onClick={() => void save()}>
            Salvar
          </Button>
        </div>
      }
    >
      {section === 'about' && (
        <div className="grid gap-5">
          <AboutFields draft={draft} today={today} errors={errors} onChange={change} />
          <CustomTdeeField draft={draft} errors={errors} onChange={change} />
        </div>
      )}
      {section === 'goal' && <GoalFields draft={draft} today={today} tdee={tdee} onChange={change} />}
      {section === 'macros' && <MacroFields draft={draft} today={today} tdee={tdee} onChange={change} />}
    </Modal>
  );
}
