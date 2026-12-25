import { useState } from 'react';
import { Card } from '@/components/ui/Card';
import { Input } from '@/components/ui/Input';
import { Switch } from '@/components/ui/Switch';
import { updateProfile } from '@/db/repositories/profileRepo';
import { DEFAULT_REMINDER_TIME } from '@/hooks/useDailyReminder';
import type { UserProfile } from '@/types/domain';

type Permission = NotificationPermission | 'unsupported';

const EXPLANATION: Record<Permission, string> = {
  unsupported: 'Este navegador não envia notificações. O lembrete aparece na tela Hoje.',
  denied: 'As notificações estão bloqueadas neste navegador. O lembrete aparece na tela Hoje; para receber avisos, libere nas permissões do site.',
  default: 'Sem permissão para notificar, o lembrete aparece só na tela Hoje.',
  granted: 'O aviso chega com o app aberto ou em segundo plano. Se ele estiver fechado, o lembrete aparece na tela Hoje quando você abrir.',
};

const currentPermission = (): Permission => ('Notification' in window ? Notification.permission : 'unsupported');

export function ReminderSection({ profile }: { profile: UserProfile }) {
  const [permission, setPermission] = useState(currentPermission);

  const toggle = async (remindersEnabled: boolean) => {
    await updateProfile({ remindersEnabled });
    if (remindersEnabled && currentPermission() === 'default') setPermission(await Notification.requestPermission());
  };

  return (
    <Card title="Lembrete">
      <Switch
        label="Lembrar de registrar"
        description="Só nos dias em que nada foi registrado."
        checked={profile.remindersEnabled}
        onChange={(enabled) => void toggle(enabled)}
      />
      {profile.remindersEnabled && (
        <div className="mt-4 animate-fade-in border-t border-border-subtle pt-4">
          <Input
            label="Horário"
            type="time"
            className="max-w-40"
            value={profile.reminderTime ?? DEFAULT_REMINDER_TIME}
            onChange={(reminderTime) => reminderTime && void updateProfile({ reminderTime })}
          />
          <p className="mt-3 text-sm text-pretty text-text-secondary">{EXPLANATION[permission]}</p>
        </div>
      )}
    </Card>
  );
}
