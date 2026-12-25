/**
 * CSV para o Excel em português: ponto e vírgula, BOM e CRLF. Texto que começa
 * como fórmula ganha apóstrofo, para a planilha não executar o que alguém digitou.
 */
export type Celula = string | number | boolean | null | undefined;
export function celula(v: Celula): string {
  if (v === null || v === undefined) return '';
  if (typeof v === 'number') return String(v).replace('.', ',');
  if (typeof v === 'boolean') return v ? 'Sim' : 'Não';
  const t = /^[=+\-@\t\r\n]/.test(v) ? `'${v}` : v;
  return /[;"\r\n]/.test(t) ? `"${t.replaceAll('"', '""')}"` : t;
}
export const linhaCsv = (c: readonly Celula[]) => `${c.map(celula).join(';')}\r\n`;
export const BOM = '\uFEFF';
