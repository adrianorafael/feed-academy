/** Fontes, tabelas de caracteres e decodificadores do pdf.js, servidos deste domínio. Roda antes de `dev` e de `build`. */
import { cpSync, mkdirSync, rmSync } from 'node:fs';
rmSync('public/pdfjs', { recursive: true, force: true });
mkdirSync('public/pdfjs', { recursive: true });
for (const p of ['cmaps', 'standard_fonts', 'wasm', 'iccs']) {
  // O quickjs roda script de dentro do PDF. Aqui PDF não executa nada.
  cpSync(`node_modules/pdfjs-dist/${p}`, `public/pdfjs/${p}`, { recursive: true, filter: (f) => !f.includes('quickjs') });
}
