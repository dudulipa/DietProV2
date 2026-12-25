import { Upload } from 'lucide-react';
import { type ComponentProps, useRef, useState } from 'react';
import { Button } from '@/components/ui/Button';
import { Modal } from '@/components/ui/Modal';
import { RadioCards } from '@/components/ui/RadioCards';
import { exportBackupJson, importBackup, type ImportMode, InvalidBackupError, parseBackup } from '@/db/backupService';
import { showToast } from '@/hooks/useToast';
import type { BackupEnvelopeV1 } from '@/types/backup';
import { dateKeyFromIso, formatFullDate } from '@/utils/date';
import { formatNumber } from '@/utils/units';

interface RestoreBackupButtonProps extends Pick<ComponentProps<typeof Button>, 'variant' | 'className'> {
  label: string;
  /** Aparelho sem dados: não há o que mesclar nem o que perder. */
  isFirstUse?: boolean;
}

export function RestoreBackupButton({ label, isFirstUse, ...button }: RestoreBackupButtonProps) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [backup, setBackup] = useState<BackupEnvelopeV1 | null>(null);
  const [error, setError] = useState<string | null>(null);

  const read = async (file: File) => {
    setError(null);
    try {
      setBackup(parseBackup(await file.text()));
    } catch (cause) {
      setError(cause instanceof InvalidBackupError ? cause.message : 'Não foi possível ler o arquivo.');
    }
  };

  return (
    <>
      <Button icon={Upload} onClick={() => inputRef.current?.click()} {...button}>
        {label}
      </Button>
      <input
        ref={inputRef}
        type="file"
        accept="application/json,.json"
        hidden
        onChange={(event) => {
          const file = event.target.files?.[0];
          event.target.value = ''; // permite escolher o mesmo arquivo de novo
          if (file) void read(file);
        }}
      />
      {error && (
        <p role="alert" className="basis-full text-sm text-pretty text-status-warning">
          {error}
        </p>
      )}
      {backup && <RestoreBackupModal backup={backup} isFirstUse={isFirstUse} onClose={() => setBackup(null)} />}
    </>
  );
}

interface RestoreBackupModalProps {
  backup: BackupEnvelopeV1;
  isFirstUse?: boolean;
  onClose: () => void;
}

function RestoreBackupModal({ backup, isFirstUse, onClose }: RestoreBackupModalProps) {
  const [mode, setMode] = useState<ImportMode>(isFirstUse ? 'replace' : 'merge');
  const [state, setState] = useState<'idle' | 'saving' | 'failed'>('idle');
  const { data, exportedAt } = backup;
  const counts = [
    ['Perfil', data.profile ? data.profile.name || 'Incluído' : 'Não incluído'],
    ['Registros de alimentação', formatNumber(data.foodLogs.length)],
    ['Pesagens', formatNumber(data.weightLogs.length)],
    ['Check-ins', formatNumber(data.checkIns.length)],
    ['Alimentos e receitas', formatNumber(data.foods.length)],
    ['Dias com água ou situação', formatNumber(data.dayLogs.length)],
  ];

  const restore = async () => {
    setState('saving');
    try {
      await importBackup(backup, mode);
      showToast('Backup restaurado.');
      onClose();
    } catch {
      setState('failed');
    }
  };

  return (
    <Modal
      title="Restaurar backup"
      onClose={onClose}
      footer={
        <Button
          size="lg"
          variant={mode === 'replace' && !isFirstUse ? 'danger' : 'primary'}
          className="flex-1"
          disabled={state === 'saving'}
          onClick={() => void restore()}
        >
          {isFirstUse ? 'Restaurar' : mode === 'replace' ? 'Substituir tudo' : 'Mesclar'}
        </Button>
      }
    >
      <p className="text-text-secondary">Backup de {formatFullDate(dateKeyFromIso(exportedAt))}.</p>
      <dl className="mt-3 divide-y divide-border-subtle border-y border-border-subtle">
        {counts.map(([label, value]) => (
          <div key={label} className="flex min-h-11 items-center justify-between gap-3">
            <dt className="text-text-secondary">{label}</dt>
            <dd className="font-semibold">{value}</dd>
          </div>
        ))}
      </dl>
      {!isFirstUse && (
        <RadioCards<ImportMode>
          className="mt-5"
          label="Como restaurar"
          value={mode}
          options={[
            { value: 'merge', title: 'Mesclar', description: 'Junta com o que já está aqui. Se um registro existir nos dois, fica o mais recente.' },
            {
              value: 'replace',
              title: 'Substituir tudo',
              description: 'Apaga o que está neste aparelho e fica só com o arquivo.',
              extra: mode === 'replace' && (
                <Button variant="secondary" className="relative mt-3" onClick={() => void exportBackupJson()}>
                  Baixar backup do que está aqui
                </Button>
              ),
            },
          ]}
          onChange={setMode}
        />
      )}
      {state === 'failed' && (
        <p role="alert" className="mt-4 text-sm text-status-warning">
          Não foi possível gravar o backup. Nada foi alterado; verifique o espaço livre e tente de novo.
        </p>
      )}
    </Modal>
  );
}
