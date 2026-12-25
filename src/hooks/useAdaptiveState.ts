import { useLiveQuery } from 'dexie-react-hooks';
import { useMemo } from 'react';
import { db } from '@/db/database';
import { computeAdaptiveState } from '@/engine';
import type { CheckInRecord, DateKey, UserProfile, WeightLog } from '@/types/domain';
import type { AdaptiveEngineOutput } from '@/types/engine';

export interface AdaptiveData {
  adaptive: AdaptiveEngineOutput;
  weightLogs: WeightLog[];
  checkIns: CheckInRecord[];
  /** Recalcula o histórico com outro perfil, para prever uma mudança antes de salvá-la. */
  simulate: (profile: UserProfile) => AdaptiveEngineOutput;
}

/** Liga o Dexie ao motor: qualquer registro novo ou editado recalcula a linha do tempo inteira. */
export function useAdaptiveState(profile: UserProfile, today: DateKey): AdaptiveData | undefined {
  // Consultas separadas: registrar água ou peso não relê todo o histórico alimentar.
  const foodLogs = useLiveQuery(() => db.foodLogs.toArray(), []);
  const dayLogs = useLiveQuery(() => db.dayLogs.toArray(), []);
  const weightLogs = useLiveQuery(() => db.weightLogs.orderBy('date').toArray(), []);
  const checkIns = useLiveQuery(() => db.checkIns.orderBy('createdAt').toArray(), []);

  return useMemo(() => {
    if (!foodLogs || !dayLogs || !weightLogs || !checkIns) return undefined;
    const simulate = (candidate: UserProfile) =>
      computeAdaptiveState({ profile: candidate, foodLogs, dayLogs, weightLogs, checkIns, today });
    return { adaptive: simulate(profile), weightLogs, checkIns, simulate };
  }, [profile, foodLogs, dayLogs, weightLogs, checkIns, today]);
}
