const PARTE = 256 * 1024;
/** Resposta em partes: na Vercel, a resposta inteira de uma vez tem teto de 4,5 MB. */
export function emPartes(b: Uint8Array): ReadableStream<Uint8Array> {
  let i = 0;
  return new ReadableStream({ pull(c) { if (i >= b.length) c.close(); else { c.enqueue(b.slice(i, i + PARTE)); i += PARTE; } } });
}
