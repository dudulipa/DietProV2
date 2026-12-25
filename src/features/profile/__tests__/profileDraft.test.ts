import { describe, expect, it } from 'vitest';
import { makeProfile } from '@/test/factories';
import { draftFromProfile, planFromDraft, type ProfileDraft, reviseProfile } from '../profileDraft';

const TODAY = '2026-06-01';

function edit(changes: Partial<ProfileDraft>, profile = makeProfile()) {
  const plan = planFromDraft({ ...draftFromProfile(profile, 70), ...changes }, TODAY);
  if (!plan) throw new Error('formulário inválido');
  return { profile, ...reviseProfile(profile, plan.fields, TODAY) };
}

describe('edição do perfil', () => {
  it('não mexe em estimativa nem em metas quando só o nome muda', () => {
    const { profile, revised, affectsTargets } = edit({ name: 'Bia' });
    expect(affectsTargets).toBe(false);
    expect(revised).toEqual({ ...profile, name: 'Bia', maintenanceAnchorKg: undefined, customTdeeOverride: undefined });
  });

  it('refaz a estimativa sobre o peso inicial, não sobre o atual', () => {
    const profile = makeProfile();
    const lighter = planFromDraft({ ...draftFromProfile(profile, 60), activityLevel: 'athlete' }, TODAY);
    const heavier = planFromDraft({ ...draftFromProfile(profile, 90), activityLevel: 'athlete' }, TODAY);
    if (!lighter || !heavier) throw new Error('formulário inválido');
    const a = reviseProfile(profile, lighter.fields, TODAY);
    const b = reviseProfile(profile, heavier.fields, TODAY);
    expect(a.affectsTargets).toBe(true);
    expect(a.revised.bootstrapTdee).toBe(b.revised.bootstrapTdee);
    expect(a.revised.bootstrapTdee).not.toBe(profile.bootstrapTdee);
  });

  it('fixa o peso a manter ao trocar de objetivo e o preserva nas edições seguintes', () => {
    const { revised } = edit({ goalType: 'maintain' });
    expect(revised).toMatchObject({ maintenanceAnchorKg: 70, weeklyRatePercent: 0 });
    const later = planFromDraft(draftFromProfile(revised, 73), TODAY);
    expect(later?.fields.maintenanceAnchorKg).toBe(70);
  });

  it('calcula a meta sobre o gasto aprendido quando ele é informado', () => {
    const draft = { ...draftFromProfile(makeProfile(), 70), goalType: 'maintain' as const };
    expect(planFromDraft(draft, TODAY, 2480)?.targets.calories).toBe(2480);
  });
});
