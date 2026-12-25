import 'server-only';
import fontkit from '@pdf-lib/fontkit';
import { PDFDocument, rgb, type PDFFont, type PDFImage, type PDFPage } from 'pdf-lib';
import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { mostrarCodigo, preencher, type Dados, type Layout } from '@/lib/dominio/certificado';
import { env } from '@/lib/env';
import { ok } from '@/lib/erros';
import { clienteAdmin } from '@/lib/supabase/admin';

const L = 841.89, A = 595.28, MARGEM = 72;
const FONTES = join(process.cwd(), 'lib', 'certificado', 'fontes');
const corDe = (h: string) => rgb(...([1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16) / 255) as [number, number, number]));
type Pedaco = { t: string; forte: boolean };

/** Quebra em linhas que cabem em `largura`. Palavra maior que a linha é partida. */
function quebrar(pedacos: Pedaco[], fontes: [PDFFont, PDFFont], corpo: number, largura: number): Pedaco[][] {
  const mede = (p: Pedaco) => fontes[p.forte ? 1 : 0].widthOfTextAtSize(p.t, corpo);
  const linhas: Pedaco[][] = [[]];
  let x = 0;
  const nova = () => { linhas.push([]); x = 0; };
  for (const p of pedacos) for (const t of p.t.split(/(\n|[^\S\n]+)/).filter(Boolean)) {
    if (t === '\n') { nova(); continue; }
    const espaco = /^\s+$/.test(t);
    let q: Pedaco = { t: espaco ? ' ' : t, forte: p.forte };
    if (espaco && x === 0) continue;
    if (x + mede(q) > largura && x > 0) { nova(); if (espaco) continue; }
    while (mede(q) > largura) {
      let n = q.t.length - 1;
      while (n > 1 && mede({ ...q, t: q.t.slice(0, n) }) > largura) n--;
      linhas.at(-1)!.push({ ...q, t: q.t.slice(0, n) }); nova();
      q = { ...q, t: q.t.slice(n) };
    }
    linhas.at(-1)!.push(q); x += mede(q);
  }
  return linhas;
}
function centrar(p: PDFPage, linha: Pedaco[], fontes: [PDFFont, PDFFont], corpo: number, y: number, cor: ReturnType<typeof rgb>) {
  while (linha.at(-1)?.t === ' ') linha.pop();
  const larguras = linha.map((q) => fontes[q.forte ? 1 : 0].widthOfTextAtSize(q.t, corpo));
  let x = (L - larguras.reduce((a, b) => a + b, 0)) / 2;
  linha.forEach((q, i) => { p.drawText(q.t, { x, y, size: corpo, font: fontes[q.forte ? 1 : 0], color: cor }); x += larguras[i]!; });
}
/** Aluno e curso saem em seminegrito. */
function partes(texto: string, d: Dados): Pedaco[] {
  return texto.split(/(\{\{\s*\w+\s*\}\})/).filter(Boolean).map((t) => ({ t: preencher(t, d), forte: /^\{\{\s*(aluno|curso)\s*\}\}$/.test(t) }));
}

/** Um gerador só, para a prévia e para o certificado emitido. A4 deitado. */
export async function gerarCertificado(l: Layout, d: Dados, curso: number): Promise<Uint8Array> {
  const pdf = await PDFDocument.create();
  pdf.registerFontkit(fontkit);
  const fontes = (await Promise.all(['Regular', 'SemiBold'].map(async (w) => pdf.embedFont(await readFile(join(FONTES, `IBMPlexSans-${w}.ttf`)), { subset: true })))) as [PDFFont, PDFFont];
  const [normal, forte] = fontes;
  const v = { ...d, codigo: mostrarCodigo(d.codigo) };
  pdf.setTitle(`Certificado: ${d.curso}`); pdf.setAuthor('Feed Academy'); pdf.setLanguage('pt-BR'); pdf.setCreator('Feed Academy'); pdf.setProducer('Feed Academy');
  const p = pdf.addPage([L, A]);
  const texto = corDe(l.cor_texto), destaque = corDe(l.cor_destaque);
  const imagens = await lerImagens(pdf, [l.fundo, l.logo, l.assinatura], curso);
  const por = (img: PDFImage, y: number, larg: number, alt: number) => { const e = Math.min(larg / img.width, alt / img.height); p.drawImage(img, { x: (L - img.width * e) / 2, y, width: img.width * e, height: img.height * e }); return img.height * e; };

  if (imagens[0]) { const i = imagens[0], e = Math.max(L / i.width, A / i.height); p.drawImage(i, { x: (L - i.width * e) / 2, y: (A - i.height * e) / 2, width: i.width * e, height: i.height * e }); }
  else { p.drawRectangle({ x: 24, y: 24, width: L - 48, height: A - 48, borderColor: destaque, borderWidth: 2 }); p.drawRectangle({ x: 31, y: 31, width: L - 62, height: A - 62, borderColor: destaque, borderWidth: 0.5 }); }

  // De cima para baixo: logotipo e título. De baixo para cima: validação, rodapé e assinatura. O texto fica no meio.
  let topo = A - 60;
  if (imagens[1]) topo -= por(imagens[1], topo - 64, 220, 64) + 8;
  if (l.titulo) {
    let corpo = 32;
    while (corpo > 16 && forte.widthOfTextAtSize(preencher(l.titulo, v), corpo) > L - MARGEM * 2) corpo--;
    topo -= corpo + 12;
    for (const linha of quebrar([{ t: preencher(l.titulo, v), forte: true }], fontes, corpo, L - MARGEM * 2)) { centrar(p, linha, fontes, corpo, topo, destaque); topo -= corpo * 1.25; }
  }
  let base = 46;
  centrar(p, [{ t: `Valide em ${env.urlBase}/validar-certificado com o código ${v.codigo}`, forte: false }], fontes, 8.5, base, texto);
  base += 16;
  if (l.rodape) for (const linha of quebrar(partes(l.rodape, v), fontes, 10, L - MARGEM * 2).reverse()) { centrar(p, linha, fontes, 10, base, texto); base += 14; }
  if (l.assinante || l.cargo || imagens[2]) {
    base += 8;
    if (l.cargo) { centrar(p, [{ t: l.cargo, forte: false }], fontes, 10, base, texto); base += 14; }
    if (l.assinante) { centrar(p, [{ t: l.assinante, forte: true }], fontes, 12, base, texto); base += 18; }
    p.drawLine({ start: { x: L / 2 - 110, y: base }, end: { x: L / 2 + 110, y: base }, thickness: 0.75, color: texto });
    base += 4;
    if (imagens[2]) base += por(imagens[2], base, 200, 60);
  }
  // O corpo diminui até caber no espaço que sobrou.
  const espaco = topo - base - 16;
  let corpo = 18, linhas = quebrar(partes(l.texto, v), fontes, corpo, L - MARGEM * 2.4);
  while (corpo > 7 && linhas.length * corpo * 1.5 > espaco) { corpo -= 0.5; linhas = quebrar(partes(l.texto, v), fontes, corpo, L - MARGEM * 2.4); }
  let y = base + 8 + (espaco + linhas.length * corpo * 1.5) / 2 - corpo;
  for (const linha of linhas) { centrar(p, linha, [normal, forte], corpo, y, texto); y -= corpo * 1.5; }
  return pdf.save();
}

async function lerImagens(pdf: PDFDocument, ids: (string | null)[], curso: number): Promise<(PDFImage | null)[]> {
  const usados = ids.filter((i): i is string => !!i);
  if (!usados.length) return ids.map(() => null);
  const admin = clienteAdmin();
  // O curso vai junto na busca: o layout não alcança imagem de outro.
  const linhas = ok(await admin.from('arquivos').select('id, mime, caminho').in('id', usados).eq('curso_id', curso).eq('uso', 'certificado').eq('pronto', true)) as { id: string; mime: string; caminho: string }[];
  return Promise.all(ids.map(async (id) => {
    const a = linhas.find((x) => x.id === id);
    if (!a) return null;
    const { data, error } = await admin.storage.from('imagens').download(a.caminho);
    if (error) throw Object.assign(new Error('Falha no Storage'), { code: 'ler_imagem' });
    const b = await data.arrayBuffer();
    return a.mime === 'image/png' ? pdf.embedPng(b) : pdf.embedJpg(b);
  }));
}
