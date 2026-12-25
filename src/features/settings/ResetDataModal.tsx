import { Download } from 'lucide-react';
import { useState } from 'react';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Modal } from '@/components/ui/Modal';
import { exportBackupJson, resetAllUserData } from '@/db/backupService';
import { showToast } from '@/hooks/useToast';
import { normalizeText } from '@/utils/text';

const CONFIRMATION = 'APAGAR';

/** Buscas e produtos consultados ficam no cache do service worker; preferências locais, no localStorage. */
async function eraseEverything(): Promise<void> {
  await resetAllUserData();
  Object.keys(localStorage)
    .filter((key) => key.startsWith('macropulse:'))
    .forEach((key) => localStorage.removeItem(key));
  if ('caches' in window) await caches.delete('open-food-facts');
}

export function ResetDataModal({ onClose }: { onClose: () => void }) {
  const [confirming, setConfirming] = useState(false);
  const [typed, setTyped] = useState('');
  const matches = normalizeText(typed) === normalizeText(CONFIRMATION);

  const erase = async () => {
    try {
      await eraseEverything();
      showToast('Todos os dados foram apagados.');
    } catch {
      showToast('Não foi possível apagar os dados. Tente de novo.');
    }
  };

  return (
    <Modal
      title="Apagar todos os dados"
      onClose={onClose}
      footer={
        <>
          <Button variant="secondary" size="lg" className="flex-1" onClick={onClose}>
            Cancelar
          </Button>
          {confirming ? (
            <Button type="submit" form="reset-form" variant="danger" size="lg" className="flex-1" disabled={!matches}>
              Apagar tudo
            </Button>
          ) : (
            <Button variant="danger" size="lg" className="flex-1" onClick={() => setConfirming(true)}>
              Continuar
            </Button>
          )}
        </>
      }
    >
      {confirming ? (
        <form
          id="reset-form"
          onSubmit={(event) => {
            event.preventDefault();
            if (matches) void erase();
          }}
        >
          <Input
            key="confirmation"
            autoFocus
            label={`Digite ${CONFIRMATION} para confirmar`}
            autoCapitalize="characters"
            value={typed}
            onChange={setTyped}
          />
        </form>
      ) : (
        <>
          <p className="text-pretty">
            Perfil, diário, pesagens, check-ins, alimentos e receitas serão apagados deste aparelho. Não há cópia em nenhum servidor, então
            não dá para desfazer.
          </p>
          <Button variant="secondary" icon={Download} className="mt-5 w-full" onClick={() => void exportBackupJson()}>
            Baixar backup antes
          </Button>
        </>
      )}
    </Modal>
  );
}
