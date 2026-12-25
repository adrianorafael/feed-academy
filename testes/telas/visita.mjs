/** Abre toda tela, nos dois tamanhos: título, console, CSP e largura. FOTOS=pasta guarda imagens. */
import { BASE, chromium, confere, entrar, falha, fim, fotos, pagina, semTransbordo, TELAS } from './apoio.mjs';

const navegador = await chromium.launch();
const ROTAS = {
  helena: ['/administracao', '/administracao/usuarios', '/administracao/categorias', '/administracao/cursos', '/administracao/cursos/novo', '/administracao/cursos/1', '/administracao/cursos/1/certificado', '/administracao/trilhas', '/administracao/trilhas/nova', '/administracao/trilhas/1', '/administracao/atribuicoes', '/administracao/atribuicoes/nova', '/administracao/relatorios', ...['cursos', 'trilhas', 'alunos', 'avaliacoes', 'prazos', 'certificados', 'matriculas', 'matriculas-trilha', 'tentativas', 'bloqueados', 'questoes'].map((t) => `/administracao/relatorios/${t}`)],
  rafael: ['/producao', '/producao/cursos/1', '/producao/cursos/1/conteudos/2', '/producao/cursos/2/conteudos/4', '/producao/cursos/1/conteudos/novo', '/producao/cursos/1/avaliacao', '/producao/cursos/1/pre-visualizar', '/producao/cursos/1/pre-visualizar/avaliacao'],
  marina: ['/', '/?busca=zzz', '/cursos/1', '/cursos/1/conteudos/2', '/cursos/1/avaliacao', '/cursos/2', '/trilhas/1', '/meu-aprendizado', '/minha-conta'],
  bruno: ['/cursos/1', '/cursos/1/avaliacao', '/meu-aprendizado'],
};
async function visitar(p, quem, rotas, tela) {
  for (const r of rotas) {
    const nome = `${quem} ${tela} ${r}`;
    try {
      const resposta = await p.goto(BASE + r, { waitUntil: 'networkidle' });
      if (resposta.status() !== 200) falha(`${nome}: ${resposta.status()}`);
      if ((await p.locator('h1').count()) !== 1) falha(`${nome}: precisa de um h1, tem ${await p.locator('h1').count()}`);
      const semNome = await p.locator('button:visible, a:visible').evaluateAll((l) => l.filter((e) => !(e.getAttribute('aria-label') || e.textContent.trim() || e.querySelector('img[alt]:not([alt=""])'))).length);
      if (semNome) falha(`${nome}: ${semNome} botão ou link sem nome`);
      if (await p.getByText('Não encontramos esta página').count()) falha(`${nome}: não encontrada`);
      await semTransbordo(p, nome);
      if (fotos) await p.screenshot({ path: `${fotos}/${nome.replace(/[^\w]+/g, '-')}.png`, fullPage: true });
    } catch (e) { falha(`${nome}: ${String(e).slice(0, 200)}`); }
  }
  confere(true, `${quem} ${tela}: ${rotas.length} telas abertas`);
}
await Promise.all(['largo', 'celular'].map(async (tela) => {
  const c = await navegador.newContext({ viewport: TELAS[tela] });
  await visitar(await pagina(c, 'visitante'), 'visitante', ['/entrar', '/recuperar-acesso', '/validar-certificado', '/politica-de-privacidade'], tela);
  await Promise.all(Object.entries(ROTAS).map(async ([quem, rotas]) => visitar(await entrar(navegador, quem, tela), quem, rotas, tela)));
}));
await navegador.close();
fim();
