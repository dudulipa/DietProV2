import type { DateKey, DayOfWeek } from '@/types/domain';

/**
 * Datas de calendário são strings `YYYY-MM-DD` no fuso local. A aritmética usa UTC
 * só como contador de dias, o que a torna imune a fuso e a horário de verão.
 */
const DAY_MS = 86_400_000;

function toUtcMs(key: DateKey): number {
  const [year = 0, month = 1, day = 1] = key.split('-').map(Number);
  return Date.UTC(year, month - 1, day);
}

const fromUtcMs = (ms: number): DateKey => new Date(ms).toISOString().slice(0, 10);

export function toDateKey(date: Date): DateKey {
  const pad = (value: number) => String(value).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

export const todayKey = (): DateKey => toDateKey(new Date());

/** Dia local em que um timestamp ISO aconteceu. */
export const dateKeyFromIso = (iso: string): DateKey => toDateKey(new Date(iso));

export function isDateKey(value: string): boolean {
  return /^\d{4}-\d{2}-\d{2}$/.test(value) && fromUtcMs(toUtcMs(value)) === value;
}

export const addDays = (key: DateKey, days: number): DateKey => fromUtcMs(toUtcMs(key) + days * DAY_MS);

/** Dias de `from` até `to` (positivo se `to` for posterior). */
export const diffDays = (from: DateKey, to: DateKey): number => Math.round((toUtcMs(to) - toUtcMs(from)) / DAY_MS);

export const dayOfWeek = (key: DateKey): DayOfWeek => new Date(toUtcMs(key)).getUTCDay() as DayOfWeek;

export function enumerateDateRange(start: DateKey, end: DateKey): DateKey[] {
  return Array.from({ length: Math.max(0, diffDays(start, end) + 1) }, (_, i) => addDays(start, i));
}

export const yearOf = (key: DateKey): number => Number(key.slice(0, 4));

const formatWith = (options: Intl.DateTimeFormatOptions) => {
  const formatter = new Intl.DateTimeFormat('pt-BR', { ...options, timeZone: 'UTC' });
  return (key: DateKey) => formatter.format(toUtcMs(key));
};

/** 25/12 */
export const formatDayMonth = formatWith({ day: '2-digit', month: '2-digit' });
/** 25 de dez. */
export const formatNumericDate = formatWith({ day: '2-digit', month: '2-digit', year: 'numeric' });
export const formatShortDate = formatWith({ day: 'numeric', month: 'short' });
/** sexta-feira, 25 de dezembro */
export const formatLongDate = formatWith({ weekday: 'long', day: 'numeric', month: 'long' });
/** sex., 25 de dez. de 2026 */
export const formatMediumDate = formatWith({ day: 'numeric', month: 'short', year: 'numeric' });
export const formatFullDate = formatWith({ weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' });

export function formatRelativeDate(key: DateKey, today: DateKey): string {
  const delta = diffDays(today, key);
  if (delta === 0) return 'Hoje';
  if (delta === -1) return 'Ontem';
  if (delta === 1) return 'Amanhã';
  return formatShortDate(key);
}
