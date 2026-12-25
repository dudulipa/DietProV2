/** O módulo virtual do vite-plugin-pwa não existe fora do build. */
export const useRegisterSW = () => ({
  needRefresh: [false, () => undefined] as const,
  updateServiceWorker: async () => undefined,
});
