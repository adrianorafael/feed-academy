/** Apoio dos testes de tela: navegador, entrada por pessoa e checagens comuns. */
import { createRequire } from 'node:module';
import { mkdirSync } from 'node:fs';

const require = createRequire(import.meta.url);
export const { chromium } = require('playwright');
export const BASE = process.env.BASE_URL ?? 'http://localhost:3000';
const senha = process.env.QA_SENHA_DE_TESTE;
if (!senha) { console.error('Falta QA_SENHA_DE_TESTE no .env.local.'); process.exit(1); }
export const TELAS = { largo: { width: 1280, height: 860 }, celular: { width: 360, height: 740 } };
export const fotos = process.env.FOTOS;
if (fotos) mkdirSync(fotos, { recursive: true });

const erros = [];
export const falha = (t) => { erros.push(t); console.error('FALHOU', t); };
export const confere = (v, t) => { if (v) console.log('ok', t); else falha(t); };
/** Página que anota erro de console, violação de CSP e resposta 5xx. */
export async function pagina(contexto, nome) {
  const p = await contexto.newPage();
  p.setDefaultTimeout(12_000);
  p.on('console', (m) => { if (m.type() === 'error' && !/status of 40[134]/.test(m.text())) falha(`${nome}: console em ${p.url()}: ${m.text().slice(0, 300)}`); });
  p.on('pageerror', (e) => falha(`${nome}: erro em ${p.url()}: ${String(e).slice(0, 300)}`));
  p.on('response', (r) => { if (r.status() >= 500) falha(`${nome}: ${r.status()} em ${r.url()}`); });
  return p;
}
const sessoes = new Map();
async function abrirSessao(navegador, pessoa) {
  const c = await navegador.newContext(), p = await pagina(c, pessoa);
  await p.goto(`${BASE}/entrar`);
  await p.getByLabel('E-mail').fill(`${pessoa}@example.com`);
  await p.getByLabel('Senha', { exact: true }).fill(senha);
  await p.getByRole('button', { name: 'Entrar' }).click();
  await p.waitForURL((u) => u.pathname !== '/entrar');
  const estado = await c.storageState();
  await c.close();
  return estado;
}
/** Cada pessoa entra uma vez por roteiro: o app aceita 10 entradas por conta a cada 15 minutos. */
export async function entrar(navegador, pessoa, tela = 'largo') {
  if (!sessoes.has(pessoa)) sessoes.set(pessoa, abrirSessao(navegador, pessoa));
  const c = await navegador.newContext({ viewport: TELAS[tela], locale: 'pt-BR', timezoneId: 'America/Sao_Paulo', acceptDownloads: true, storageState: await sessoes.get(pessoa) });
  const p = await pagina(c, pessoa);
  await p.goto(BASE, { waitUntil: 'networkidle' });
  return p;
}
/** Nada pode passar da largura da tela. */
export async function semTransbordo(p, nome) {
  const x = await p.evaluate(() => { const l = document.documentElement.clientWidth; if (document.documentElement.scrollWidth <= l) return null; const e = [...document.querySelectorAll('body *')].find((n) => n.getBoundingClientRect().right > l + 1 && getComputedStyle(n).position !== 'fixed'); return `${document.documentElement.scrollWidth} em ${l}: ${e?.tagName}.${e?.className}`; });
  if (x) falha(`${nome}: passa da largura, ${x}`);
}
export function fim() { console.log(erros.length ? `\n${erros.length} falha(s).` : '\nTudo certo.'); process.exit(erros.length ? 1 : 0); }
