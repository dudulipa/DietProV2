const TARGET_WIDTH = 1400;
/** Ampliar mais que isso só engorda o ruído. */
const MAX_UPSCALE = 2;

function histogramOf(gray: Uint8ClampedArray): Uint32Array {
  const histogram = new Uint32Array(256);
  for (const level of gray) histogram[level] = (histogram[level] ?? 0) + 1;
  return histogram;
}

/** Menor nível de cinza com ao menos `fraction` dos pixels abaixo dele. */
function percentile(histogram: Uint32Array, total: number, fraction: number): number {
  let seen = 0;
  for (let level = 0; level < 256; level++) {
    seen += histogram[level] ?? 0;
    if (seen >= total * fraction) return level;
  }
  return 255;
}

/** Limiar de Otsu: o corte que melhor separa tinta e papel. */
function otsuThreshold(histogram: Uint32Array, total: number): number {
  let sum = 0;
  for (let level = 0; level < 256; level++) sum += level * (histogram[level] ?? 0);
  let below = 0;
  let sumBelow = 0;
  let best = { variance: -1, level: 127 };
  for (let level = 0; level < 255; level++) {
    below += histogram[level] ?? 0;
    sumBelow += level * (histogram[level] ?? 0);
    if (below === 0 || below === total) continue;
    const difference = sumBelow / below - (sum - sumBelow) / (total - below);
    const variance = below * (total - below) * difference ** 2;
    if (variance > best.variance) best = { variance, level };
  }
  return best.level;
}

/**
 * Divide cada pixel pela média da vizinhança: sombra e embalagem curva viram papel uniforme.
 * A imagem integral dá a média de qualquer janela com quatro leituras.
 */
function flattenLighting(gray: Uint8ClampedArray, width: number): void {
  const height = gray.length / width;
  const stride = width + 1;
  const integral = new Float64Array(stride * (height + 1));
  for (let y = 0; y < height; y++) {
    let row = 0;
    for (let x = 0; x < width; x++) {
      row += gray[y * width + x] ?? 0;
      integral[(y + 1) * stride + x + 1] = (integral[y * stride + x + 1] ?? 0) + row;
    }
  }
  const radius = Math.max(8, Math.round(width / 20));
  for (let y = 0; y < height; y++) {
    const top = Math.max(0, y - radius) * stride;
    const bottom = Math.min(height, y + radius + 1) * stride;
    for (let x = 0; x < width; x++) {
      const left = Math.max(0, x - radius);
      const right = Math.min(width, x + radius + 1);
      const sum =
        (integral[bottom + right] ?? 0) - (integral[top + right] ?? 0) - (integral[bottom + left] ?? 0) + (integral[top + left] ?? 0);
      const mean = (sum * stride) / ((bottom - top) * (right - left));
      gray[y * width + x] = ((gray[y * width + x] ?? 0) / Math.max(1, mean)) * 220;
    }
  }
}

/** Apaga traços mais longos que qualquer letra: com as linhas da tabela, o Tesseract descarta as células. */
function eraseRules(gray: Uint8ClampedArray, width: number): void {
  const height = gray.length / width;
  const minimum = Math.max(24, Math.round(width / 20));
  const dark = gray.map((level) => (level < 128 ? 1 : 0));
  // `step` anda ao longo do traço; `side` cobre a borda suavizada dos dois lados.
  const erase = (lines: number, length: number, side: number, step: number) => {
    for (let line = 0; line < lines; line++) {
      let run = 0;
      for (let i = 0; i <= length; i++) {
        const index = line * side + i * step;
        if (i < length && dark[index]) {
          run++;
          continue;
        }
        if (run >= minimum) {
          for (let back = 1; back <= run; back++) {
            for (const offset of [-side, 0, side]) gray[index - back * step + offset] = 255;
          }
        }
        run = 0;
      }
    }
  };
  erase(height, width, width, 1);
  erase(width, height, 1, width);
}

/**
 * Cinza, luz nivelada e contraste esticado entre os percentis 2 e 98; em alto contraste,
 * preto e branco puro. Altera `pixels` (RGBA).
 */
export function enhancePixels(pixels: Uint8ClampedArray, width: number, highContrast: boolean): void {
  const total = pixels.length / 4;
  const gray = new Uint8ClampedArray(total);
  for (let i = 0; i < total; i++) {
    gray[i] = 0.299 * (pixels[i * 4] ?? 0) + 0.587 * (pixels[i * 4 + 1] ?? 0) + 0.114 * (pixels[i * 4 + 2] ?? 0);
  }

  let histogram = histogramOf(gray);
  const [low, middle, high] = [0.02, 0.5, 0.98].map((fraction) => percentile(histogram, total, fraction)) as [number, number, number];
  // Letra clara em embalagem escura: o fundo é a maioria dos pixels.
  if (middle - low < high - middle) for (let i = 0; i < total; i++) gray[i] = 255 - (gray[i] ?? 0);
  flattenLighting(gray, width);

  histogram = histogramOf(gray);
  const black = percentile(histogram, total, 0.02);
  const range = Math.max(1, percentile(histogram, total, 0.98) - black);
  const threshold = otsuThreshold(histogram, total);
  for (let i = 0; i < total; i++) {
    const level = gray[i] ?? 0;
    gray[i] = highContrast ? (level > threshold ? 255 : 0) : ((level - black) / range) * 255;
  }
  eraseRules(gray, width);

  for (let i = 0; i < total; i++) {
    pixels.fill(gray[i] ?? 0, i * 4, i * 4 + 3);
    pixels[i * 4 + 3] = 255;
  }
}

/** Prepara a foto para o OCR, sem tocar no original (que pode ser relido em alto contraste). */
export function preprocessImage(source: HTMLCanvasElement | ImageBitmap, highContrast: boolean): HTMLCanvasElement {
  const scale = Math.min(TARGET_WIDTH / source.width, MAX_UPSCALE);
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(source.width * scale);
  canvas.height = Math.round(source.height * scale);
  const context = canvas.getContext('2d', { willReadFrequently: true });
  if (!context) throw new Error('Canvas indisponível');
  context.imageSmoothingQuality = 'high';
  context.drawImage(source, 0, 0, canvas.width, canvas.height);
  const image = context.getImageData(0, 0, canvas.width, canvas.height);
  enhancePixels(image.data, canvas.width, highContrast);
  context.putImageData(image, 0, 0);
  return canvas;
}
