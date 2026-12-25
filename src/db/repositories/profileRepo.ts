import type { UserProfile, WeightLog } from '@/types/domain';
import { db } from '../database';

export const getProfile = (): Promise<UserProfile | undefined> => db.profile.get('default');

/** Conclui o onboarding: perfil e primeira pesagem entram juntos ou não entram. */
export async function createProfile(profile: UserProfile, firstWeight: WeightLog): Promise<void> {
  await db.transaction('rw', db.profile, db.weightLogs, async () => {
    await db.profile.put(profile);
    await db.weightLogs.put(firstWeight);
  });
}

export async function updateProfile(changes: Partial<Omit<UserProfile, 'id' | 'createdAt'>>): Promise<void> {
  await db.profile.update('default', { ...changes, updatedAt: new Date().toISOString() });
}
