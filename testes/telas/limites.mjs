/** O que quebra na borda: teclado, duas abas, saída sem salvar, zoom, endereço trocado, arquivo grande e curso inativado. */
import { randomBytes } from 'node:crypto';
import { PDFDocument } from 'pdf-lib';
import { BASE, chromium, confere, entrar, falha, fim, semTransbordo } from './apoio.mjs';

const navegador = await chromium.launch();
const recado = (p, t) => p.locator('.recado', { hasText: t }).waitFor();
/** Anda com Tab até o alvo ter o foco, e confere que o foco aparece. */
async function tabAte(p, alvo, nome) {
  await alvo.waitFor();
  for (let i = 0; i < 80; i++) {
    if (await alvo.evaluate((e) => e === document.activeElement)) {
      if (!(await alvo.evaluate((e) => { const s = getComputedStyle(e); return (s.outlineStyle !== 'none' && parseFloat(s.outlineWidth) > 0) || s.boxShadow !== 'none'; }))) falha(`foco invisível em ${nome}`);
      return;
    }
    await p.keyboard.press('Tab');
  }
  throw new Error(`Tab não chega em ${nome}`);
}

/** CT-03: do conteúdo ao resultado sem mouse. */
async function teclado() {
  const p = await entrar(navegador, 'marina');
  for (const n of [1, 2, 3]) {
    await p.goto(`${BASE}/cursos/1/conteudos/${n}`);
    const pe = p.getByRole('navigation', { name: 'Páginas do curso' }), b = pe.getByRole('button', { name: /Concluir e avançar|Marcar como concluído/ });
    await pe.waitFor();
    if (!(await b.count())) continue;
    await tabAte(p, b, `concluir página ${n}`); await p.keyboard.press('Enter');
    await recado(p, 'onclu');
  }
  await p.goto(`${BASE}/cursos/1/avaliacao`);
  const comecar = p.getByRole('button', { name: /Começar avaliação|Nova tentativa/ });
  await tabAte(p, comecar, 'começar'); await p.keyboard.press('Enter');
  for (const [i, nome] of [[1, 'E-mail de um cliente'], [2, 'Informação de saúde'], [2, 'Biometria'], [3, 'Aviso o responsável por dados']]) {
    const alvo = p.locator(`#questao-${i}`).getByLabel(nome);
    await tabAte(p, i === 2 ? alvo : p.locator(`#questao-${i} input`).first(), nome);
    for (let k = 0; i !== 2 && k < 5 && !(await alvo.evaluate((e) => e === document.activeElement)); k++) await p.keyboard.press('ArrowDown');
    if (!(await alvo.isChecked())) await p.keyboard.press('Space');
  }
  await tabAte(p, p.getByRole('button', { name: 'Enviar avaliação' }), 'enviar'); await p.keyboard.press('Enter');
  await p.getByRole('dialog').waitFor();
  await p.keyboard.press('Escape'); await p.getByRole('dialog').waitFor({ state: 'detached' });
  confere(await p.getByRole('button', { name: 'Enviar avaliação' }).evaluate((e) => e === document.activeElement), 'fechar o diálogo devolve o foco');
  await p.keyboard.press('Enter');
  await tabAte(p, p.getByRole('dialog').getByRole('button', { name: 'Enviar', exact: true }), 'confirmar'); await p.keyboard.press('Enter');
  await p.getByText('Você foi aprovado').waitFor();
  confere(true, 'curso e avaliação só com o teclado');
}

/** CT-07, CT-09 e CT-10: certificado emitido não muda, duas abas não se atropelam e sair pergunta antes. */
async function edicao() {
  const b = await entrar(navegador, 'bruno');
  await b.goto(`${BASE}/meu-aprendizado`);
  const cert = await b.locator('a[href^="/certificados/"]').first().getAttribute('href');
  const linhas = async () => { await b.goto(BASE + cert); await b.locator('canvas').first().waitFor(); const t = b.locator('.leitor-pdf .visualmente-oculto').first(); await b.waitForFunction(() => document.querySelector('.leitor-pdf .visualmente-oculto')?.textContent); return t.innerText(); };
  const antes = await linhas();
  const adm = await entrar(navegador, 'helena');
  const trocarTitulo = async (t) => { await adm.goto(`${BASE}/administracao/cursos/1`); await adm.getByLabel('Título').fill(t); await adm.getByRole('button', { name: 'Salvar', exact: true }).click(); await recado(adm, 'Curso salvo.'); };
  await trocarTitulo('Outro nome para o curso');
  await adm.goto(`${BASE}/administracao/cursos/1/certificado`);
  await adm.getByLabel('Quem assina (opcional)').fill('Outra pessoa'); await adm.getByRole('button', { name: 'Salvar certificado' }).click(); await recado(adm, 'Certificado salvo.');
  confere(antes.includes('Bruno Lima') && antes === (await linhas()), 'certificado emitido não muda com o curso nem com o layout');
  await trocarTitulo('Proteção de dados no dia a dia');

  const um = await entrar(navegador, 'rafael'), dois = await um.context().newPage();
  const pagina = `${BASE}/producao/cursos/1/conteudos/3`;
  await um.goto(pagina); await dois.goto(pagina);
  for (const [p, t] of [[um, 'O que fazer num incidente '], [dois, 'Outro título']]) { await p.getByLabel('Título', { exact: true }).fill(t); await p.getByRole('button', { name: 'Salvar' }).click(); if (p === um) await recado(um, 'Conteúdo salvo.'); }
  await dois.locator('[role=alert]', { hasText: /[Oo]utra pessoa/ }).first().waitFor();
  confere(true, 'segunda aba avisa que outra pessoa gravou antes');

  const telas = [[um, '/producao/cursos/1/conteudos/3', (p) => p.getByLabel('Título', { exact: true })], [um, '/producao/cursos/1/avaliacao', (p) => p.getByLabel('Enunciado').first()], [adm, '/administracao/cursos/1/certificado', (p) => p.getByLabel('Quem assina (opcional)')]];
  for (const [p, rota, campo] of telas) {
    await p.goto(BASE + rota);
    await campo(p).pressSequentially('x');
    const pergunta = p.waitForEvent('dialog', { timeout: 5000 }).then(async (d) => { const t = d.type(); await d.accept(); return t; });
    await p.reload().catch(() => {});
    if ((await pergunta.catch(() => '')) !== 'beforeunload') falha(`${rota}: sai sem perguntar`);
  }
  confere(true, 'fechar com mudança por salvar pergunta antes');
}

/** A prévia do certificado acompanha cada mudança, e uma página mostra dois PDFs. */
async function leitor() {
  const adm = await entrar(navegador, 'helena');
  await adm.goto(`${BASE}/administracao/cursos/3/certificado`);
  const lido = (t) => adm.waitForFunction((x) => document.querySelector('.leitor-pdf .visualmente-oculto')?.textContent.includes(x), t);
  await lido('Maria Aparecida');
  for (const t of ['Primeiro título', 'Segundo título', 'Terceiro título']) { await adm.getByLabel('Título', { exact: true }).fill(t); await lido(t); }
  const pdf = async (t) => { const d = await PDFDocument.create(); d.addPage([400, 300]).drawText(t); return Buffer.from(await d.save()); };
  const p = await entrar(navegador, 'rafael');
  await p.goto(`${BASE}/producao/cursos/4/conteudos/novo`);
  await p.getByLabel('Título', { exact: true }).fill('Dois documentos');
  await p.getByRole('button', { name: /^Tirar: Texto/ }).click();
  for (const n of [0, 1]) {
    await p.getByRole('group', { name: 'Acrescentar bloco' }).getByRole('button', { name: 'PDF' }).click();
    await p.locator('section[aria-label^="PDF"] input[type=file]').nth(n).setInputFiles({ name: `doc${n}.pdf`, mimeType: 'application/pdf', buffer: await pdf(`Documento ${n}`) });
    await p.getByRole('link', { name: `doc${n}.pdf` }).waitFor();
  }
  await p.getByRole('button', { name: 'Salvar' }).click(); await p.waitForURL(/conteudos\/\d+$/);
  await p.getByRole('link', { name: 'Pré-visualizar' }).click();
  await p.waitForFunction(() => { const t = [...document.querySelectorAll('.leitor-pdf .visualmente-oculto')].map((e) => e.textContent); return t.some((x) => x.includes('Documento 0')) && t.some((x) => x.includes('Documento 1')); });
  confere(true, 'prévia acompanha cada mudança e a página mostra dois PDFs');
}

/** CT-11: 200% e 400% numa tela de 1280 equivalem a 640 e 320 px de largura. */
async function zoom() {
  for (const [largura, nome] of [[640, '200%'], [320, '400%']]) {
    const p = await entrar(navegador, 'diego');
    await p.setViewportSize({ width: largura, height: 430 });
    for (const r of ['/', '/cursos/1', '/cursos/3', '/trilhas/1', '/meu-aprendizado', '/minha-conta']) { await p.goto(BASE + r, { waitUntil: 'networkidle' }); await semTransbordo(p, `${r} em ${nome}`); }
    const a = await entrar(navegador, 'helena');
    await a.setViewportSize({ width: largura, height: 430 });
    for (const r of ['/administracao', '/administracao/usuarios', '/administracao/relatorios/alunos', '/producao/cursos/1/avaliacao', '/producao/cursos/1/pre-visualizar/avaliacao']) { await a.goto(BASE + r, { waitUntil: 'networkidle' }); await semTransbordo(a, `${r} em ${nome}`); }
    confere(true, `zoom de ${nome} não corta nada`);
  }
}

/** CT-12: número trocado no endereço responde como inexistente. */
async function enderecos() {
  const p = await entrar(navegador, 'diego');
  const nada = async (r) => { await p.goto(BASE + r, { waitUntil: 'networkidle' }); if (!(await p.getByText('Não encontramos esta página').count())) falha(`${r}: não respondeu como inexistente (${p.url()})`); };
  for (const r of ['/cursos/999', '/cursos/abc', '/cursos/-1', '/cursos/99999999999999999999', '/trilhas/999', '/cursos/3/conteudos/999', '/cursos/3/conteudos/1', '/certificados/00000000-0000-4000-8000-000000000000', '/certificados/1', '/administracao', '/administracao/cursos/1', '/producao', '/producao/cursos/1/avaliacao', '/nada']) await nada(r);
  for (const r of ['/arquivos/00000000-0000-4000-8000-000000000000', '/arquivos/x', '/certificados/x/pdf', '/administracao/relatorios/alunos/exportar']) if ((await p.request.get(BASE + r, { maxRedirects: 0 })).status() !== 404) falha(`${r}: não respondeu 404`);
  confere(true, 'endereço trocado responde como inexistente');
}

/** CT-13: PDF de 40 MB entra com andamento; imagem de 6 MB é recusada. Nada é salvo na página. */
async function arquivoGrande() {
  const { mkdtempSync, writeFileSync, rmSync } = await import('node:fs');
  const pasta = mkdtempSync(`${(await import('node:os')).tmpdir()}/academy-`);
  try {
    const d = await PDFDocument.create(); d.addPage([400, 300]).drawText('Grande'); await d.attach(randomBytes(40 * 1024 * 1024), 'peso.bin');
    writeFileSync(`${pasta}/grande.pdf`, await d.save());
    writeFileSync(`${pasta}/grande.png`, Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), Buffer.alloc(6 * 1024 * 1024)]));
    const p = await entrar(navegador, 'rafael');
    await p.goto(`${BASE}/producao/cursos/1/conteudos/novo`);
    const juntar = p.getByRole('group', { name: 'Acrescentar bloco' });
    await juntar.getByRole('button', { name: 'Imagem' }).click();
    await p.locator('section[aria-label^="Imagem"] input[type=file]').setInputFiles(`${pasta}/grande.png`);
    await p.getByText('A imagem pode ter até 5 MB.').waitFor();
    await juntar.getByRole('button', { name: 'PDF' }).click();
    await p.locator('section[aria-label^="PDF"] input[type=file]').setInputFiles(`${pasta}/grande.pdf`);
    await p.getByText(/Enviando, \d+%|Conferindo/).waitFor();
    await p.getByRole('link', { name: 'grande.pdf' }).waitFor({ timeout: 40_000 });
    confere(true, 'PDF de 40 MB entra e imagem de 6 MB é recusada');
  } finally { rmSync(pasta, { recursive: true }); }
}

/** CT-14: curso inativado some do catálogo e deixa de ser exigido na trilha. Volta ao que era no fim. */
async function inativar() {
  const adm = await entrar(navegador, 'helena');
  const situacao = async (id, s) => { await adm.goto(`${BASE}/administracao/cursos/${id}`); await adm.getByLabel('Situação').selectOption(s); await adm.getByRole('button', { name: 'Salvar', exact: true }).click(); await recado(adm, 'Curso salvo.'); };
  const d = await entrar(navegador, 'diego');
  const ve = async () => { await d.goto(`${BASE}/?busca=seguro`, { waitUntil: 'networkidle' }); return d.locator('main a[href="/cursos/2"]').count(); };
  const antes = await ve();
  await situacao(2, 'inativo');
  const depois = await ve();
  await d.goto(`${BASE}/cursos/2`, { waitUntil: 'networkidle' });
  const some = await d.getByText('Não encontramos esta página').count();
  await situacao(2, 'publicado');
  confere(antes > 0 && depois === 0 && some > 0 && (await ve()) > 0, 'curso inativado some e volta ao ser publicado');
}

const casos = { teclado, leitor, zoom, enderecos, arquivoGrande, inativar };
const so = process.argv[2];
const rodar = async ([n, f]) => { try { await f(); } catch (e) { falha(`${n}: ${String(e.stack).split('\n').filter((l) => /Error|waiting for|limites\.mjs|violation|Tab/.test(l)).join(' | ').slice(0, 600)}`); } };
await Promise.all(Object.entries(casos).filter(([n]) => !so || n === so).map(rodar));
// Muda o título do curso 1: fica para depois de quem o lê.
if (!so || so === 'edicao') await rodar(['edicao', edicao]);
await navegador.close();
fim();
