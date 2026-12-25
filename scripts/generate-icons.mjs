// Gera os PNGs do PWA a partir de public/icon.svg. Uso: npm run icons
import { readFile } from 'node:fs/promises';
import sharp from 'sharp';

const dir = new URL('../public/', import.meta.url);
const rounded = await readFile(new URL('icon.svg', dir), 'utf8');
// Android (maskable) e iOS aplicam o próprio recorte: o fundo precisa sangrar até a borda.
const fullBleed = rounded.replace(/ rx="\d+"/, '');

const targets = [
  ['pwa-192x192.png', 192, rounded],
  ['pwa-512x512.png', 512, rounded],
  ['pwa-maskable-512x512.png', 512, fullBleed],
  ['apple-touch-icon.png', 180, fullBleed],
];

await Promise.all(
  targets.map(([name, size, svg]) =>
    sharp(Buffer.from(svg), { density: 192 })
      .resize(size, size)
      .png({ compressionLevel: 9 })
      .toFile(new URL(name, dir).pathname),
  ),
);
console.info(`${targets.length} ícones gerados em public/`);
