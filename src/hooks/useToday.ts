import { useSyncExternalStore } from 'react';
import type { DateKey } from '@/types/domain';
import { todayKey } from '@/utils/date';

function subscribe(listener: () => void): () => void {
  const timer = setInterval(listener, 30_000);
  document.addEventListener('visibilitychange', listener);
  return () => {
    clearInterval(timer);
    document.removeEventListener('visibilitychange', listener);
  };
}

/** Data local de hoje; vira sozinha à meia-noite com o app aberto. */
export const useToday = (): DateKey => useSyncExternalStore(subscribe, todayKey);
