import { expect, it } from 'vitest';
import { enhancePixels } from '../imagePreprocess';

const WIDTH = 200;
const HEIGHT = 100;

/** Papel sob luz que cai da direita para a esquerda, com "letras" de 6x6 e uma linha de tabela no meio. */
function photo({ inverted = false } = {}) {
  const pixels = new Uint8ClampedArray(WIDTH * HEIGHT * 4);
  for (let y = 0; y < HEIGHT; y++) {
    for (let x = 0; x < WIDTH; x++) {
      const isInk = (x % 20 < 6 && y % 20 < 6) || y === 50;
      const light = 0.45 + (0.5 * x) / WIDTH;
      const level = 255 * light * (isInk === inverted ? 0.95 : 0.3);
      pixels.set([level, level, level, 128], (y * WIDTH + x) * 4);
    }
  }
  return pixels;
}
const at = (pixels: Uint8ClampedArray, x: number, y: number) => pixels[(y * WIDTH + x) * 4] ?? NaN;

it.each([false, true])('separa tinta e papel apesar da sombra (alto contraste: %s)', (highContrast) => {
  const pixels = photo();
  // Na foto crua, a tinta no lado claro e o papel no lado escuro quase se confundem.
  enhancePixels(pixels, WIDTH, highContrast);
  for (const x of [23, 103, 183]) {
    expect(at(pixels, x, 23)).toBeLessThan(60);
    expect(at(pixels, x + 10, 33)).toBeGreaterThan(200);
  }
  expect(pixels[3]).toBe(255);
});

it('apaga a linha da tabela e preserva as letras', () => {
  const pixels = photo();
  enhancePixels(pixels, WIDTH, false);
  expect(at(pixels, 112, 50)).toBe(255);
  expect(at(pixels, 103, 43)).toBeLessThan(60);
});

it('letra clara em fundo escuro sai como tinta escura em papel claro', () => {
  const pixels = photo({ inverted: true });
  enhancePixels(pixels, WIDTH, false);
  expect(at(pixels, 183, 23)).toBeLessThan(at(pixels, 193, 33) - 80);
});

it('imagem lisa não vira ruído nem NaN', () => {
  const pixels = new Uint8ClampedArray(WIDTH * HEIGHT * 4).fill(90);
  enhancePixels(pixels, WIDTH, false);
  expect(new Set(pixels.filter((_, i) => i % 4 !== 3)).size).toBe(1);
});
