import { CalendarDays, ChevronLeft, ChevronRight } from 'lucide-react';
import { Button, IconButton } from '@/components/ui/Button';
import type { DateKey } from '@/types/domain';
import { cx } from '@/utils/cx';
import { addDays, diffDays, formatFullDate, formatRelativeDate, formatShortDate, isDateKey } from '@/utils/date';

interface DateNavigatorProps {
  date: DateKey;
  today: DateKey;
  onChange: (date: DateKey) => void;
}

export function DateNavigator({ date, today, onChange }: DateNavigatorProps) {
  const isNear = Math.abs(diffDays(today, date)) <= 1;
  return (
    <nav aria-label="Dia do diário" className="flex items-center gap-1">
      <IconButton icon={ChevronLeft} label="Dia anterior" className="-ml-2.5" onClick={() => onChange(addDays(date, -1))} />
      <div className="relative flex min-h-11 min-w-0 flex-1 items-center justify-center gap-2 rounded-xl px-2 transition-colors duration-150 hover:bg-bg-elevated has-focus-visible:outline-2 has-focus-visible:outline-accent-primary md:flex-none md:px-4">
        <CalendarDays size={18} aria-hidden className={cx('shrink-0 text-text-secondary', date !== today && 'max-md:hidden')} />
        <span aria-live="polite" className="truncate">
          {isNear ? (
            <>
              <span className="font-semibold">{formatRelativeDate(date, today)}</span>
              <span className="text-text-secondary">, {formatShortDate(date)}</span>
            </>
          ) : (
            <span className="text-sm font-semibold md:text-base">{formatFullDate(date)}</span>
          )}
        </span>
        <input
          type="date"
          aria-label="Escolher data"
          value={date}
          onClick={(event) => event.currentTarget.showPicker?.()}
          onChange={(event) => isDateKey(event.target.value) && onChange(event.target.value)}
          className="absolute inset-0 cursor-pointer opacity-0"
        />
      </div>
      <IconButton icon={ChevronRight} label="Próximo dia" onClick={() => onChange(addDays(date, 1))} />
      {date !== today && (
        <Button variant="ghost" className="px-3" onClick={() => onChange(today)}>
          Hoje
        </Button>
      )}
    </nav>
  );
}
