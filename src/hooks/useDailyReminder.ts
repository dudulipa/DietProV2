import { useEffect, useSyncExternalStore } from 'react';
import type { DateKey, UserProfile } from '@/types/domain';
import type { AdaptiveEngineOutput } from '@/types/engine';

export const DEFAULT_REMINDER_TIME = '20:00';
const LAST_SENT_KEY = 'macropulse:last-reminder';

function subscribe(listener: () => void): () => void {
  const timer = setInterval(listener, 30_000);
  document.addEventListener('visibilitychange', listener);
  return () => {
    clearInterval(timer);
    document.removeEventListener('visibilitychange', listener);
  };
}

const currentTime = () => {
  const now = new Date();
  return `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
};

async function notify(): Promise<void> {
  if (!('Notification' in window) || Notification.permission !== 'granted') return;
  const options = { body: 'Leva um minuto registrar o que você comeu hoje.', icon: 'pwa-192x192.png', tag: 'daily-reminder' };
  // No Android, notificações só podem sair pelo service worker.
  const registration = await navigator.serviceWorker?.getRegistration();
  if (registration) await registration.showNotification('Como foi seu dia?', options);
  else new Notification('Como foi seu dia?', options);
}

/**
 * Lembrete local, sem servidor: o aviso do sistema só sai enquanto o app está aberto ou em
 * segundo plano; o cartão na tela Hoje aparece sempre.
 */
export function useDailyReminder(profile: UserProfile, adaptive: AdaptiveEngineOutput | undefined, today: DateKey): boolean {
  const time = profile.reminderTime ?? DEFAULT_REMINDER_TIME;
  const isPast = useSyncExternalStore(subscribe, () => currentTime() >= time);
  const due = profile.remindersEnabled && isPast && adaptive?.timeline.at(-1)?.dayStatus === 'unlogged';

  useEffect(() => {
    if (!due || localStorage.getItem(LAST_SENT_KEY) === today) return;
    localStorage.setItem(LAST_SENT_KEY, today);
    notify().catch(() => undefined); // o cartão na tela já cumpre o papel
  }, [due, today]);

  return due;
}
