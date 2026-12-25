import { useOutletContext } from 'react-router-dom';
import type { FoodLogTarget } from '@/features/diary/FoodLogFlow';
import type { CheckInRecord, DateKey, UserProfile, WeightLog } from '@/types/domain';
import type { AdaptiveEngineOutput } from '@/types/engine';

/** Dados que o AppShell carrega uma vez e entrega a todas as páginas. */
export interface AppData {
  profile: UserProfile;
  today: DateKey;
  adaptive: AdaptiveEngineOutput;
  weightLogs: WeightLog[];
  checkIns: CheckInRecord[];
  openWeightLog: () => void;
  openFoodLog: (target: FoodLogTarget) => void;
}

export const useAppData = () => useOutletContext<AppData>();
