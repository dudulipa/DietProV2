import type { CheckInRecord, UserProfile } from '@/types/domain';
import { db } from '../database';

/** Grava o check-in no histórico e aplica as metas no perfil de forma atômica. */
export async function applyCheckIn(
  record: CheckInRecord,
  profileChanges: Partial<Pick<UserProfile, 'macroPreference'>> = {},
): Promise<void> {
  await db.transaction('rw', db.checkIns, db.profile, async () => {
    await db.checkIns.add(record);
    await db.profile.update('default', {
      ...profileChanges,
      currentTargets: record.appliedTargets,
      updatedAt: record.createdAt,
    });
  });
}
