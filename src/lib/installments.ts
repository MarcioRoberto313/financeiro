// Utilitário puro (servidor e navegador): regras das compras parceladas.

export const MAX_INSTALLMENTS = 120;

/**
 * Valor de cada parcela, em centavos (sempre positivo).
 * "TOTAL": divide o total; os centavos que sobram vão para a 1ª parcela.
 * "PARCELA": o valor informado já é o de cada parcela.
 */
export function installmentAmounts(cents: number, count: number, mode: "TOTAL" | "PARCELA"): number[] {
  const value = Math.abs(cents);
  if (mode === "PARCELA") return Array.from({ length: count }, () => value);
  const base = Math.floor(value / count);
  const rest = value - base * count;
  return Array.from({ length: count }, (_, i) => (i === 0 ? base + rest : base));
}

/** Soma `months` meses a uma data "aaaa-mm-dd", mantendo o dia (31/01 + 1 mês = 28 ou 29/02). */
export function addMonthsISO(iso: string, months: number): string {
  const [y, m, d] = iso.slice(0, 10).split("-").map(Number);
  const target = new Date(Date.UTC(y, m - 1 + months, 1));
  const lastDay = new Date(Date.UTC(target.getUTCFullYear(), target.getUTCMonth() + 1, 0)).getUTCDate();
  target.setUTCDate(Math.min(d, lastDay));
  return target.toISOString().slice(0, 10);
}

export function installmentDescription(description: string, index: number, count: number) {
  return `${description.trim()} (${index + 1}/${count})`;
}
