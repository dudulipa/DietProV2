import { fileURLToPath } from 'node:url';
import react from '@vitejs/plugin-react';
import { defineConfig } from 'vitest/config';

// Fuso do Brasil: expõe qualquer deslocamento de dia por interpretação em UTC.
process.env.TZ = 'America/Sao_Paulo';

export default defineConfig({
  plugins: [react()],
  resolve: {
    alias: {
      '@': fileURLToPath(new URL('./src', import.meta.url)),
      'virtual:pwa-register/react': fileURLToPath(new URL('./src/test/pwaRegisterStub.ts', import.meta.url)),
    },
  },
  test: { environment: 'jsdom', setupFiles: ['./src/test/setup.ts'] },
});
