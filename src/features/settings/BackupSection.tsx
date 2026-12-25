import { Download } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { type CsvKind, exportBackupJson, exportHistoryCsv } from '@/db/backupService';
import { showToast } from '@/hooks/useToast';
import { RestoreBackupButton } from './RestoreBackup';

const CSV_FILES: { kind: CsvKind; label: string }[] = [
  { kind: 'daily', label: 'Dias' },
  { kind: 'foods', label: 'Alimentos' },
  { kind: 'weights', label: 'Pesagens' },
];

const download = (task: Promise<void>) => void task.catch(() => showToast('Não foi possível gerar o arquivo.'));

export const BackupSection = () => (
  <Card title="Backup e portabilidade">
    <p className="text-sm text-pretty text-text-secondary">
      Seus dados ficam só neste aparelho. Limpar os dados do navegador apaga tudo, então guarde um backup de vez em quando.
    </p>
    <div className="mt-4 flex flex-wrap gap-2">
      <Button icon={Download} className="grow px-3 whitespace-nowrap" onClick={() => download(exportBackupJson())}>
        Baixar backup
      </Button>
      <RestoreBackupButton variant="secondary" label="Restaurar" className="grow px-3" />
    </div>
    <h3 className="mt-6 text-sm font-medium">Planilhas (CSV)</h3>
    <div className="mt-2 grid grid-cols-3 gap-2">
      {CSV_FILES.map(({ kind, label }) => (
        <Button key={kind} variant="secondary" className="px-2" onClick={() => download(exportHistoryCsv(kind))}>
          {label}
        </Button>
      ))}
    </div>
  </Card>
);
