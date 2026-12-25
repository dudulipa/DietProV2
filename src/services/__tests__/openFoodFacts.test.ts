import { afterEach, describe, expect, it, vi } from 'vitest';
import { fetchProductByBarcode, normalizeProduct, searchOpenFoodFacts } from '../openFoodFacts';

const product = {
  code: '7891000100103',
  product_name: 'Sweetened condensed milk',
  product_name_pt: 'Leite condensado Moça',
  brands: 'Nestlé, Moça',
  serving_size: '20 g (1 colher de sopa)',
  serving_quantity: '20',
  nutriments: {
    'energy-kcal_100g': 325,
    proteins_100g: 7,
    carbohydrates_100g: '55',
    fat_100g: 8.5,
    'saturated-fat_100g': 5.1,
    sodium_100g: 0.094,
  },
};

const signal = new AbortController().signal;
const respond = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status });

afterEach(() => vi.unstubAllGlobals());

describe('normalizeProduct', () => {
  it('converte nome em português, marca, sódio em mg e porção', () => {
    expect(normalizeProduct(product)).toMatchObject({
      id: 'off_7891000100103',
      name: 'Leite condensado Moça',
      brand: 'Nestlé',
      barcode: '7891000100103',
      source: 'openfoodfacts',
      unitType: 'g',
      per100g: { calories: 325, protein: 7, carbs: 55, fat: 8.5, saturatedFat: 5.1, sodiumMg: 94, fiber: undefined },
      servingSizes: [{ label: '1 porção', grams: 20, isDefault: true }, { label: '100 g', grams: 100 }],
    });
  });

  it('usa kJ quando não há kcal e zera macros ausentes', () => {
    const food = normalizeProduct({ code: '1', product_name: 'Suco', serving_size: '200 ml', nutriments: { energy_100g: 188 } });
    expect(food).toMatchObject({ unitType: 'ml', per100g: { calories: 44.9, protein: 0, carbs: 0, fat: 0 } });
    expect(food?.servingSizes).toHaveLength(1);
  });

  it('deixa legíveis as marcas no formato da busca', () => {
    const brandOf = (brands: unknown) => normalizeProduct({ ...product, brands })?.brand;
    expect(brandOf(['xx:mae-terra', 'xx:outra'])).toBe('Mae Terra');
    expect(brandOf(['xx:Nestlé Moça'])).toBe('Nestlé Moça');
    expect(brandOf([])).toBeUndefined();
    expect(brandOf('')).toBeUndefined();
  });

  it('descarta produtos sem nome, sem calorias ou com números impossíveis', () => {
    expect(normalizeProduct({ ...product, product_name: '', product_name_pt: undefined })).toBeNull();
    expect(normalizeProduct({ ...product, nutriments: { proteins_100g: 5 } })).toBeNull();
    expect(normalizeProduct({ ...product, nutriments: undefined })).toBeNull();
    expect(normalizeProduct({ ...product, nutriments: { ...product.nutriments, 'energy-kcal_100g': 3250 } })).toBeNull();
    expect(normalizeProduct({ ...product, nutriments: { ...product.nutriments, carbohydrates_100g: 550 } })).toBeNull();
    expect(normalizeProduct('lixo')).toBeNull();
  });

  it('ignora campos opcionais malformados em vez de perder o produto', () => {
    const food = normalizeProduct({ ...product, serving_quantity: 'uma colher', nutriments: { ...product.nutriments, fiber_100g: '' } });
    expect(food?.per100g.fiber).toBeUndefined();
    expect(food?.servingSizes).toHaveLength(1);
  });
});

describe('searchOpenFoodFacts', () => {
  it('filtra inválidos e repetidos', async () => {
    const fetchMock = vi.fn(async (_url: string) => respond({ hits: [product, product, { code: '2' }, null] }));
    vi.stubGlobal('fetch', fetchMock);
    expect(await searchOpenFoodFacts('leite moça', signal)).toHaveLength(1);
    const url = new URL(fetchMock.mock.calls[0]?.[0] ?? '');
    expect(url.searchParams.get('q')).toBe('leite moça countries:"en:brazil"');
  });

  it('não deixa o texto digitado virar operador de busca', async () => {
    const fetchMock = vi.fn(async (_url: string) => respond({ hits: [] }));
    vi.stubGlobal('fetch', fetchMock);
    await searchOpenFoodFacts('Pão "100%" AND brands:x -sal', signal);
    expect(new URL(fetchMock.mock.calls[0]?.[0] ?? '').searchParams.get('q')).toBe('pão 100 and brands x sal countries:"en:brazil"');
    expect(await searchOpenFoodFacts('"!?"', signal)).toEqual([]);
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it('propaga falha do servidor', async () => {
    vi.stubGlobal('fetch', async () => respond({}, 503));
    await expect(searchOpenFoodFacts('leite', signal)).rejects.toThrow('503');
  });
});

describe('fetchProductByBarcode', () => {
  it('cai para a base mundial quando a brasileira não tem o produto', async () => {
    const hosts: string[] = [];
    vi.stubGlobal('fetch', async (url: string) => {
      hosts.push(new URL(url).hostname);
      return url.includes('//br.') ? respond({ status: 0 }, 404) : respond({ status: 1, product });
    });
    expect(await fetchProductByBarcode('7891000100103', signal)).toMatchObject({ name: 'Leite condensado Moça' });
    expect(hosts).toEqual(['br.openfoodfacts.org', 'world.openfoodfacts.org']);
  });

  it('distingue "não cadastrado" de "sem conexão"', async () => {
    vi.stubGlobal('fetch', async () => respond({ status: 0 }));
    expect(await fetchProductByBarcode('123', signal)).toBeNull();
    vi.stubGlobal('fetch', async () => Promise.reject(new TypeError('Failed to fetch')));
    await expect(fetchProductByBarcode('123', signal)).rejects.toThrow('Failed to fetch');
  });
});
