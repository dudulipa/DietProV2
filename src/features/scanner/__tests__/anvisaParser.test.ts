import { describe, expect, it } from 'vitest';
import { consistencyWarning, draftFromForm } from '@/features/diary/nutritionForm';
import { formFromLabel, normalizeLabelText, parseAnvisaLabel } from '../anvisaParser';

const RDC_429 = `INFORMAÇÃO NUTRICIONAL
Porções por embalagem: 10
Porção: 30 g (3 colheres de sopa)
                         100 g   30 g   %VD*
Valor energético (kcal)  380     114    6
Carboidratos (g)         52      16     5
Açúcares totais (g)      12      3,6
Açúcares adicionados (g) 10      3      6
Proteínas (g)            12      3,6    7
Gorduras totais (g)      13,5    4,1    6
Gorduras saturadas (g)   2,5     0,8    4
Gorduras trans (g)       0       0      0
Fibras alimentares (g)   8       2,4    10
Sódio (mg)               140     42     2
*Percentual de valores diários fornecidos pela porção.`;

const RDC_360 = `INFORMAÇÃO NUTRICIONAL
Porção de 25g (2 colheres)
Quantidade por porção            %VD(*)
Valor energético  120 kcal = 504 kJ   6%
Carboidratos      15 g    5%
Proteínas         2,5 g   3%
Gorduras totais   5,6 g   10%
Gorduras saturadas 1,2 g  5%
Gorduras trans    0 g     **
Fibra alimentar   0,8 g   3%
Sódio             95 mg   4%`;

describe('parseAnvisaLabel', () => {
  it('RDC 429/2020: usa a coluna de 100 g e guarda a porção', () => {
    const label = parseAnvisaLabel(RDC_429);
    expect(label).toMatchObject({
      basis: '100',
      unitType: 'g',
      servingGrams: 30,
      servingLabel: '3 colheres de sopa',
      values: { calories: 380, carbs: 52, protein: 12, fat: 13.5, saturatedFat: 2.5, fiber: 8, sodiumMg: 140 },
      warnings: [],
    });
    expect(Object.values(label.confidenceByField)).toEqual(Array(7).fill('high'));
  });

  it('RDC 429/2020 com unidade em cada célula e kcal/kJ nas duas colunas', () => {
    const { values } = parseAnvisaLabel(
      `Porção 30 g\n100 g 30 g %VD\nValor energético 380 kcal = 1.590 kJ 114 kcal = 477 kJ 6%\nCarboidratos 52 g 15 g 5%\nProteínas 12 g 3,6 g 7%\nGorduras totais 13,5 g 4,1 g 6%\nSódio 1.200 mg 360 mg 18%`,
    );
    expect(values).toEqual({ calories: 380, carbs: 52, protein: 12, fat: 13.5, sodiumMg: 1200 });
    expect(parseAnvisaLabel('100 g 30 g\nValor energético (kcal/kJ) 380/1590 114/477 6').values.calories).toBe(380);
  });

  it('coluna da porção antes da coluna de 100 g', () => {
    const label = parseAnvisaLabel(
      'Porção 30 g\n30 g 100 g\nValor energético (kcal) 114 380\nCarboidratos (g) 15,6 52\nProteínas (g) 3,6 12\nGorduras totais (g) 4 13,5',
    );
    expect(label).toMatchObject({ basis: '100', values: { calories: 380, carbs: 52, protein: 12, fat: 13.5 } });
  });

  it('RDC 360/2003: valores por porção, normalizados para 100 g ao salvar', () => {
    const label = parseAnvisaLabel(RDC_360);
    expect(label).toMatchObject({
      basis: 'serving',
      servingGrams: 25,
      servingLabel: '2 colheres',
      values: { calories: 120, carbs: 15, protein: 2.5, fat: 5.6, saturatedFat: 1.2, fiber: 0.8, sodiumMg: 95 },
    });
    expect(draftFromForm(formFromLabel(label, { name: 'Biscoito' }))).toMatchObject({
      name: 'Biscoito',
      per100g: { calories: 480, carbs: 60, protein: 10, fat: 22.4, sodiumMg: 380 },
      servingSizes: [{ label: '2 colheres', grams: 25 }, { grams: 100 }],
    });
  });

  it('%VD sem o sinal de % não é confundido com a segunda coluna', () => {
    const label = parseAnvisaLabel('Porção de 25 g\nValor energético 120 kcal 6\nCarboidratos 15 g 5\nProteínas 2,5 g 3\nGorduras totais 5,6 g 10');
    expect(label).toMatchObject({ basis: 'serving', values: { calories: 120, carbs: 15, protein: 2.5, fat: 5.6 } });
  });

  it('converte kJ quando não há kcal e pede conferência', () => {
    const label = parseAnvisaLabel('Porção de 200 ml (1 copo)\nValor energético 504 kJ 6%\nCarboidratos 30 g 10%');
    expect(label).toMatchObject({ unitType: 'ml', servingGrams: 200, values: { calories: 120, carbs: 30 }, confidenceByField: { calories: 'low', carbs: 'high' } });
    expect(parseAnvisaLabel('Porção 30 g\nValor energético (kJ) 504').values.calories).toBe(120);
    expect(parseAnvisaLabel('Porção 30 g\nEnergia 504 kJ = 120 kcal').values.calories).toBe(120);
  });

  it('sobrevive a ruído de OCR e a linhas fora de ordem', () => {
    const label = parseAnvisaLabel(
      'Sodio .... 14O mq | 6%\r\nGORDURAS  TOTAIS: O g 0%\r\nProteinas l0 , 5 g 21%\r\nCarboidratos 2O g 7%\r\nPorcäo de 3O g (1 xicara)\r\nValor Energetico 1I8 kcaI 6%',
    );
    expect(label).toMatchObject({
      basis: 'serving',
      servingGrams: 30,
      servingLabel: '1 xicara',
      values: { calories: 118, carbs: 20, protein: 10.5, fat: 0, sodiumMg: 140 },
      warnings: [],
    });
  });

  it('leitura real do Tesseract sobre uma foto torta e com sombra', () => {
    const label = parseAnvisaLabel(`INFORMAÇÃO NUTRICIONAL
Porções por embalagem: 10 |.       —.—       —                                 |
Porção: 30 g (3 colheres de sopa)
”                  --                                       100g 30g —%VD'
“Valor energético (kcal)                                  380 1              6
Carboidratos (9)                                                  52           16                5
Açúcares totais (9)               12 36      |
Proteínas (9)                                                 12. 3,6               7
Gorduras totais (o)                                      13,5         4,1              6
Gorduras saturadas (9)                                  25         o,8               4
Gorduras trans (g).                                              o             o                o
Fibras alimentares (g)                                        o         o             10
Sódio (mg) |                                                     140           42                2`);
    expect(label).toMatchObject({
      basis: '100',
      values: { calories: 380, carbs: 52, protein: 12, fat: 13.5, saturatedFat: 2.5, fiber: 0, sodiumMg: 140 },
      confidenceByField: { calories: 'low', saturatedFat: 'low', carbs: 'high', protein: 'high', fat: 'high' },
    });
  });

  it('reconhece as duas colunas mesmo sem o cabeçalho "100 g"', () => {
    expect(parseAnvisaLabel(RDC_429.replace('100 g   30 g   %VD*', ''))).toMatchObject({ basis: '100', values: { calories: 380 } });
  });

  it('rótulo em texto corrido, "não contém" e "zero"', () => {
    const label = parseAnvisaLabel(
      'Porção de 200 ml: Valor energético 84 kcal = 353 kJ (4% VD); Carboidratos 21 g (7% VD); Proteínas não contém; Sódio 10 mg (0% VD). Não contém quantidade significativa de gorduras totais, gorduras saturadas e fibra alimentar.',
    );
    expect(label.values).toEqual({ calories: 84, carbs: 21, protein: 0, fat: 0, saturatedFat: 0, fiber: 0, sodiumMg: 10 });
  });

  it('unidades trocadas: sódio em g e fibra em mg', () => {
    expect(parseAnvisaLabel('Porção 30 g\nSódio 0,14 g\nFibra alimentar 500 mg').values).toEqual({ sodiumMg: 140, fiber: 0.5 });
  });

  it('avisa o que faltou ler, sem inventar valor', () => {
    const label = parseAnvisaLabel('Carboidratos 20 g\nProteínas 3 g');
    expect(label.values).toEqual({ carbs: 20, protein: 3 });
    expect(label.warnings).toEqual([
      'Não consegui ler: calorias, gorduras totais.',
      'Não encontrei o peso da porção. Informe-o para calcular os valores por 100 g.',
    ]);
    expect(parseAnvisaLabel('foto borrada').values).toEqual({});
  });

  it('só a coluna de 100 g', () => {
    expect(parseAnvisaLabel('Informação nutricional por 100 ml\nValor energético 42 kcal')).toMatchObject({
      basis: '100',
      unitType: 'ml',
      values: { calories: 42 },
    });
  });

  it('recupera a vírgula perdida nas duas colunas', () => {
    const label = parseAnvisaLabel(RDC_429.replace('13,5    4,1 ', '135     41  '));
    expect(label).toMatchObject({ values: { fat: 13.5 }, confidenceByField: { fat: 'low' } });
  });

  it('baixa confiança quando as colunas não batem com a porção', () => {
    const label = parseAnvisaLabel(RDC_429.replace('12      3,6    7', '12      36     7'));
    expect(label.confidenceByField).toMatchObject({ protein: 'low', carbs: 'high' });
  });

  it('a revisão alerta quando as calorias divergem dos macros', () => {
    expect(consistencyWarning(formFromLabel(parseAnvisaLabel(RDC_429)).values)).toBeNull();
    const misread = formFromLabel(parseAnvisaLabel(RDC_429.replace('380 ', '880 ')));
    expect(consistencyWarning(misread.values)).toContain('880 kcal');
  });
});

describe('normalizeLabelText', () => {
  it('não estraga palavras nem decimais', () => {
    expect(normalizeLabelText('Óleo de milho 0,125 g')).toBe('oleo de milho 0.125 g');
    expect(normalizeLabelText('1.590 kJ')).toBe('1590 kj');
  });
});
