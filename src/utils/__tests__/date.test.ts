import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  addDays,
  dateKeyFromIso,
  dayOfWeek,
  diffDays,
  enumerateDateRange,
  formatDayMonth,
  formatRelativeDate,
  isDateKey,
  toDateKey,
  todayKey,
} from '../date';

afterEach(() => vi.useRealTimers());

describe('date (fuso America/Sao_Paulo)', () => {
  it('roda no fuso UTC-3, onde os bugs de data aparecem', () => {
    expect(new Date(2026, 0, 15).getTimezoneOffset()).toBe(180);
  });

  it('usa o dia local, não o dia UTC, tarde da noite', () => {
    vi.useFakeTimers({ now: new Date('2026-03-11T01:30:00Z') }); // 22:30 do dia 10 em São Paulo
    expect(todayKey()).toBe('2026-03-10');
    expect(dateKeyFromIso('2026-03-11T02:59:00Z')).toBe('2026-03-10');
    expect(dateKeyFromIso('2026-03-11T03:00:00Z')).toBe('2026-03-11');
  });

  it('formata a chave sem deslocar o dia', () => {
    expect(formatDayMonth('2026-03-10')).toBe('10/03');
    expect(toDateKey(new Date(2026, 2, 10, 0, 0))).toBe('2026-03-10');
    expect(toDateKey(new Date(2026, 2, 10, 23, 59))).toBe('2026-03-10');
  });

  it('soma dias através de mês, ano e ano bissexto', () => {
    expect(addDays('2026-12-31', 1)).toBe('2027-01-01');
    expect(addDays('2028-02-28', 1)).toBe('2028-02-29');
    expect(addDays('2026-03-01', -1)).toBe('2026-02-28');
  });

  it('atravessa a antiga virada do horário de verão sem pular nem repetir dia', () => {
    // Em 04/11/2018 a meia-noite não existiu em São Paulo.
    expect(enumerateDateRange('2018-11-02', '2018-11-06')).toEqual([
      '2018-11-02',
      '2018-11-03',
      '2018-11-04',
      '2018-11-05',
      '2018-11-06',
    ]);
    expect(diffDays('2018-11-02', '2018-11-06')).toBe(4);
  });

  it('calcula dia da semana e intervalos vazios', () => {
    expect(dayOfWeek('2026-12-25')).toBe(5);
    expect(enumerateDateRange('2026-01-02', '2026-01-01')).toEqual([]);
  });

  it('rejeita chaves inválidas', () => {
    expect(isDateKey('2026-02-29')).toBe(false);
    expect(isDateKey('2026-2-9')).toBe(false);
    expect(isDateKey('2028-02-29')).toBe(true);
  });

  it('nomeia datas próximas', () => {
    expect(formatRelativeDate('2026-03-10', '2026-03-10')).toBe('Hoje');
    expect(formatRelativeDate('2026-03-09', '2026-03-10')).toBe('Ontem');
  });
});
