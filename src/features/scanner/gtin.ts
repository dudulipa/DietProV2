/** Dígito verificador GS1 (EAN-8, UPC-A, EAN-13 e GTIN-14): barra leituras borradas antes de ir à rede. */
export function isValidGtin(code: string): boolean {
  if (!/^(\d{8}|\d{12,14})$/.test(code)) return false;
  const digits = [...code].map(Number);
  const check = digits.pop();
  const sum = digits.reverse().reduce((total, digit, index) => total + digit * (index % 2 === 0 ? 3 : 1), 0);
  return (10 - (sum % 10)) % 10 === check;
}

/** UPC-E é um UPC-A com os zeros comprimidos; as bases de produtos só conhecem a forma longa. */
export function expandUpcE(code: string): string {
  const [system, a, b, c, d, e, last, check] = code;
  if (check === undefined || last === undefined) return code;
  if ('012'.includes(last)) return `${system}${a}${b}${last}0000${c}${d}${e}${check}`;
  if (last === '3') return `${system}${a}${b}${c}00000${d}${e}${check}`;
  if (last === '4') return `${system}${a}${b}${c}${d}00000${e}${check}`;
  return `${system}${a}${b}${c}${d}${e}0000${last}${check}`;
}
