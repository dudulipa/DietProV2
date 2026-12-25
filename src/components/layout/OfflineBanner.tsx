import { CloudOff, RefreshCw } from 'lucide-react';
import { useOnline, usePwaUpdate } from '@/hooks/usePwaUpdate';

export function OfflineBanner() {
  const online = useOnline();
  const { updateReady, applyUpdate } = usePwaUpdate();
  if (online && !updateReady) return null;

  return (
    <div role="status" className="border-b border-border-subtle bg-bg-surface pt-[env(safe-area-inset-top)] text-sm text-text-secondary">
      <div className="mx-auto flex min-h-11 max-w-5xl items-center gap-2.5 px-4 md:px-8">
        {updateReady ? (
          <>
            <RefreshCw size={16} aria-hidden className="shrink-0" />
            <span className="flex-1">Há uma versão nova do app.</span>
            <button type="button" onClick={applyUpdate} className="min-h-11 px-2 font-semibold text-accent-primary">
              Atualizar app
            </button>
          </>
        ) : (
          <>
            <CloudOff size={16} aria-hidden className="shrink-0" />
            <span>Sem internet. Seu diário continua funcionando; só a busca online fica indisponível.</span>
          </>
        )}
      </div>
    </div>
  );
}
