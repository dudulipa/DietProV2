import type { DateKey, WeightLog } from '@/types/domain';
import { db } from '../database';

type WeightInput = Omit<WeightLog, 'createdAt' | 'updatedAt'>;

/** Uma pesagem por dia: salvar de novo na mesma data substitui a anterior. */
export function saveWeight(input: WeightInput): Promise<void> {
  return db.transaction('rw', db.weightLogs, async () => {
    const now = new Date().toISOString();
    const existing = await db.weightLogs.get(input.date);
    await db.weightLogs.put({ ...input, createdAt: existing?.createdAt ?? now, updatedAt: now });
  });
}

export const deleteWeight = (date: DateKey): Promise<void> => db.weightLogs.delete(date);
export const restoreWeight = (log: WeightLog): Promise<DateKey> => db.weightLogs.put(log);
