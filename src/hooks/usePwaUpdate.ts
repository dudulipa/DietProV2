import { useSyncExternalStore } from 'react';
import { useRegisterSW } from 'virtual:pwa-register/react';

function subscribeToNetwork(listener: () => void): () => void {
  window.addEventListener('online', listener);
  window.addEventListener('offline', listener);
  return () => {
    window.removeEventListener('online', listener);
    window.removeEventListener('offline', listener);
  };
}

export const useOnline = (): boolean => useSyncExternalStore(subscribeToNetwork, () => navigator.onLine);

const UPDATE_CHECK_MS = 60 * 60 * 1000;

export function usePwaUpdate(): { updateReady: boolean; applyUpdate: () => void } {
  const {
    needRefresh: [updateReady],
    updateServiceWorker,
  } = useRegisterSW({
    // Um PWA instalado pode ficar dias aberto sem navegar: procura versão nova de hora em hora.
    onRegisteredSW: (_url, registration) => {
      if (registration) setInterval(() => void registration.update().catch(() => undefined), UPDATE_CHECK_MS);
    },
  });
  return { updateReady, applyUpdate: () => void updateServiceWorker(true) };
}
