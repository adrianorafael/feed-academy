/** Passa o axe em cada tipo de tela, no claro e no escuro. Regras WCAG 2.2 A e AA. */
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { BASE, chromium, confere, entrar, falha, fim, pagina, TELAS } from './apoio.mjs';

const axe = readFileSync(createRequire(import.meta.url).resolve('axe-core/axe.min.js'), 'utf8');
const ROTAS = {
  visitante: ['/entrar', '/recuperar-acesso', '/validar-certificado', '/politica-de-privacidade'],
  helena: ['/administracao', '/administracao/usuarios', '/administracao/categorias', '/administracao/cursos', '/administracao/cursos/1', '/administracao/cursos/1/certificado', '/administracao/trilhas/1', '/administracao/atribuicoes', '/administracao/atribuicoes/nova', '/administracao/relatorios/alunos', '/administracao/relatorios/bloqueados'],
  rafael: ['/producao', '/producao/cursos/1', '/producao/cursos/1/conteudos/2', '/producao/cursos/1/avaliacao', '/producao/cursos/1/pre-visualizar/avaliacao'],
  marina: ['/', '/cursos/1', '/cursos/1/conteudos/2', '/cursos/2', '/trilhas/1', '/meu-aprendizado', '/minha-conta'],
};
const navegador = await chromium.launch();
await Promise.all(Object.entries(ROTAS).map(async ([quem, rotas]) => {
  const p = quem === 'visitante' ? await pagina(await navegador.newContext({ viewport: TELAS.celular }), quem) : await entrar(navegador, quem, quem === 'marina' ? 'celular' : 'largo');
  let regras = 0;
  for (const tema of ['claro', 'escuro']) {
    await p.context().addCookies([{ name: 'feed-academy-tema', value: tema, url: BASE }]);
    for (const r of rotas) {
      await p.goto(BASE + r, { waitUntil: 'networkidle' });
      if ((await p.locator('html').getAttribute('data-tema')) !== tema) falha(`${quem} ${r}: não está no tema ${tema}`);
      await p.evaluate(axe);
      const x = await p.evaluate(() => globalThis.axe.run(document, { runOnly: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'], iframes: false }).then((v) => ({ boas: v.passes.length, ruins: v.violations.map((k) => `${k.id}: ${k.nodes.slice(0, 3).map((n) => n.target.join(' ')).join(', ')}`) })));
      regras = Math.max(regras, x.boas);
      for (const v of x.ruins) falha(`${quem} ${r} ${tema}: ${v}`);
    }
  }
  confere(regras > 5, `${quem}: ${rotas.length} telas, claro e escuro, até ${regras} regras atendidas`);
}));
await navegador.close();
fim();
