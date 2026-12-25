import { describe, expect, it } from 'vitest';
import { consistencyWarning, draftFromForm, emptyForm, switchBasis, validateForm } from '../nutritionForm';

const label = emptyForm({
  name: 'Biscoito',
  basis: 'serving',
  servingGrams: '30',
  values: { calories: '144', carbs: '21', protein: '2,1', fat: '5,7', saturatedFat: '', fiber: '0,6', sodiumMg: '96' },
});

describe('formulário nutricional', () => {
  it('normaliza valores por porção para 100 g', () => {
    expect(validateForm(label)).toEqual({});
    expect(draftFromForm(label)).toMatchObject({
      per100g: { calories: 480, carbs: 70, protein: 7, fat: 19, fiber: 2, sodiumMg: 320, saturatedFat: undefined },
      servingSizes: [{ grams: 30, isDefault: true }, { grams: 100 }],
    });
  });

  it('troca de base ida e volta sem alterar os números', () => {
    const per100 = switchBasis(label, '100');
    expect(per100.values).toMatchObject({ calories: '480', protein: '7', sodiumMg: '320', saturatedFat: '' });
    expect(switchBasis(per100, 'serving').values).toEqual(label.values);
    expect(draftFromForm(per100)).toEqual(draftFromForm(label));
  });

  it('exige porção quando os valores são por porção', () => {
    expect(validateForm({ ...label, servingGrams: '' }).servingGrams).toBeDefined();
    expect(validateForm({ ...label, servingGrams: '0' }).servingGrams).toBeDefined();
    expect(validateForm({ ...label, basis: '100', servingGrams: '' }).servingGrams).toBeUndefined();
  });

  it('barra valores impossíveis e campos obrigatórios vazios', () => {
    const errors = validateForm(emptyForm({ values: { ...label.values, calories: '1200', carbs: '', protein: 'abc' } }));
    expect(Object.keys(errors).sort()).toEqual(['calories', 'carbs', 'name', 'protein']);
  });

  it('avisa quando calorias e macros divergem mais de 25%', () => {
    expect(consistencyWarning(label.values)).toBeNull();
    expect(consistencyWarning({ ...label.values, calories: '440' })).toContain('~144 kcal');
  });
});
