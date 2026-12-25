import { describe, expect, it } from 'vitest';
import { formatNumber, formatSigned, kgToUnit, parseDecimal, unitToKg } from '../units';

describe('units', () => {
  it('lê decimais digitados em PT-BR e em teclado com ponto', () => {
    expect(parseDecimal('72,4')).toBe(72.4);
    expect(parseDecimal('72.4')).toBe(72.4);
    expect(parseDecimal('1.200')).toBe(1200);
    expect(parseDecimal('1.200,5')).toBe(1200.5);
    expect(parseDecimal(' 80 ')).toBe(80);
  });

  it('recusa texto que não é número positivo', () => {
    for (const text of ['', 'abc', '-3', '1,2,3', '7k']) expect(parseDecimal(text)).toBeNull();
  });

  it('converte kg <-> lb sem perder precisão visível', () => {
    expect(unitToKg(kgToUnit(72.4, 'lb'), 'lb')).toBe(72.4);
    expect(unitToKg(180, 'lb')).toBe(81.65);
  });

  it('formata em PT-BR', () => {
    expect(formatNumber(2480)).toBe('2.480');
    expect(formatSigned(-120)).toBe('−120');
    expect(formatSigned(0.2)).toBe('0');
  });
});
