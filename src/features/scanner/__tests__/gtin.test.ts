import { expect, it } from 'vitest';
import { expandUpcE, isValidGtin } from '../gtin';

it('valida o dígito verificador', () => {
  for (const code of ['7891000100103', '7894900011517', '96385074', '036000291452']) expect(isValidGtin(code), code).toBe(true);
  for (const code of ['7891000100104', '7891000100130', '123', '', '78910001001O3']) expect(isValidGtin(code), code).toBe(false);
});

it('expande UPC-E para UPC-A em todas as formas', () => {
  const cases = { '01234505': '012000003455', '01234531': '012300000451', '01234543': '012340000053', '01234558': '012345000058' };
  for (const [short, long] of Object.entries(cases)) expect(expandUpcE(short), short).toBe(long);
});
