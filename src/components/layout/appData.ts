import { useOutletContext } from 'react-router-dom';
import type { FoodLogTarget } from '@/features/diary/FoodLogFlow';
import type { AdaptiveData } from '@/hooks/useAdaptiveState';
import type { DateKey, UserProfile } from '@/types/domain';

/** Dados que o AppShell carrega uma vez e entrega a todas as páginas. */
export interface AppData extends AdaptiveData {
  profile: UserProfile;
  today: DateKey;
  /** Passou da hora do lembrete e nada foi registrado hoje. */
  reminderDue: boolean;
  openWeightLog: (date: DateKey) => void;
  openFoodLog: (target: FoodLogTarget) => void;
  openCheckIn: () => void;
}

export const useAppData = () => useOutletContext<AppData>();
