export const normalizeText = (text: string): string =>
  text
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();

export const tokenize = (text: string): string[] => [...new Set(normalizeText(text).split(' ').filter(Boolean))];

/** Verdadeiro se `a` e `b` diferem por no máximo uma inserção, remoção ou troca. */
export function withinOneEdit(a: string, b: string): boolean {
  if (Math.abs(a.length - b.length) > 1) return false;
  let i = 0;
  while (i < a.length && a[i] === b[i]) i++;
  if (a.length === b.length) return a.slice(i + 1) === b.slice(i + 1);
  return a.length > b.length ? a.slice(i + 1) === b.slice(i) : a.slice(i) === b.slice(i + 1);
}

/** Quão bem um token da busca casa com um token do alimento (0 = não casa). */
function tokenScore(query: string, target: string): number {
  if (target === query) return 4;
  if (target.startsWith(query)) return 3;
  if (query.length >= 3 && target.includes(query)) return 1.5;
  if (query.length >= 4 && target.length >= 4) {
    // Compara também com o prefixo, para tolerar erro enquanto a palavra ainda está sendo digitada.
    if (withinOneEdit(query, target) || withinOneEdit(query, target.slice(0, query.length))) return 1;
  }
  return 0;
}

/** Todos os termos da busca precisam casar; 0 significa sem resultado. */
export function fuzzyScore(queryTokens: string[], targetTokens: string[]): number {
  let total = 0;
  for (const query of queryTokens) {
    let best = 0;
    targetTokens.forEach((target, index) => {
      const score = tokenScore(query, target);
      // As primeiras palavras do nome pesam mais: "arroz" traz "Arroz branco" antes de "Bolinho de arroz".
      if (score > 0) best = Math.max(best, score + Math.max(0, 1 - index * 0.4));
    });
    if (best === 0) return 0;
    total += best;
  }
  return total / queryTokens.length;
}
