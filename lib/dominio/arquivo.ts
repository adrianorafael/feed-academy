/** Tipo pelo conteúdo, nunca pelo nome nem pelo que o navegador diz. */
export function tipoPelosBytes(b: Uint8Array): string | null {
  const comeca = (...x: number[]) => x.every((v, i) => b[i] === v);
  if (comeca(0xff, 0xd8, 0xff)) return 'image/jpeg';
  if (comeca(0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a)) return 'image/png';
  if (comeca(0x52, 0x49, 0x46, 0x46) && b[8] === 0x57 && b[9] === 0x45 && b[10] === 0x42 && b[11] === 0x50) return 'image/webp';
  if (comeca(0x25, 0x50, 0x44, 0x46, 0x2d)) return 'application/pdf';
  return null;
}
export const LIMITE_IMAGEM = 5 * 1024 * 1024;
export const LIMITE_PDF = 50 * 1024 * 1024;
