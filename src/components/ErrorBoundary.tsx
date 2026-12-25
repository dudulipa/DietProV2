import { Download, RotateCw } from 'lucide-react';
import { Component, type ReactNode } from 'react';
import { exportBackupJson } from '@/db/backupService';
import { Button } from './ui/Button';

/** Se algo quebrar, os dados continuam no aparelho: a tela de erro sempre oferece o backup. */
export class ErrorBoundary extends Component<{ children: ReactNode }, { error: Error | null; backupFailed: boolean }> {
  state = { error: null as Error | null, backupFailed: false };

  static getDerivedStateFromError(error: Error) {
    return { error };
  }

  render() {
    const { error, backupFailed } = this.state;
    if (!error) return this.props.children;
    return (
      <main className="mx-auto grid min-h-dvh max-w-md content-center gap-4 px-6">
        <h1 className="text-2xl font-semibold tracking-tight">O app encontrou um erro</h1>
        <p className="text-pretty text-text-secondary">
          Seus registros continuam salvos neste aparelho. Recarregue para tentar de novo; se quiser, baixe um backup antes.
        </p>
        <div className="flex flex-wrap gap-2">
          <Button icon={RotateCw} onClick={() => window.location.reload()}>
            Recarregar
          </Button>
          <Button
            variant="secondary"
            icon={Download}
            onClick={() => exportBackupJson().catch(() => this.setState({ backupFailed: true }))}
          >
            Baixar backup
          </Button>
        </div>
        {backupFailed && (
          <p role="alert" className="text-sm text-status-warning">
            Não foi possível ler o banco local. Verifique se o navegador não está em modo privado ou sem espaço.
          </p>
        )}
        <p className="text-xs break-words text-text-secondary">Detalhe técnico: {error.message}</p>
      </main>
    );
  }
}
