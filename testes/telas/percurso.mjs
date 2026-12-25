/**
 * As jornadas de cada perfil, com ações de verdade. Precisa do servidor no ar e
 * dos dados de `npm run db:seed:exemplos`. Cria dados com nome próprio a cada vez.
 */
import { readFileSync } from 'node:fs';
import { PDFDocument } from 'pdf-lib';
import { BASE, chromium, confere, entrar, falha, fim, fotos, pagina, semTransbordo, TELAS } from './apoio.mjs';

const navegador = await chromium.launch();
const vez = Date.now().toString(36);
const foto = async (p, nome) => { if (fotos) await p.screenshot({ path: `${fotos}/p-${nome}.png`, fullPage: true }); };
const recado = (p, t) => p.locator('.recado', { hasText: t }).waitFor();
const PNG = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAoAAAAKCAIAAAACUFjqAAAAEUlEQVR4nGNgYPiPB41KY0MAh8xjnXPvkAQAAAAASUVORK5CYII=', 'base64');
const pdf = async () => { const d = await PDFDocument.create(); d.addPage([400, 300]).drawText('Pagina de teste'); return Buffer.from(await d.save()); };

/** Curso completo: criar, escrever, avaliar, publicar, estudar, reprovar, passar, certificar e validar. */
async function cursoCompleto() {
  const curso = `Curso ${vez}`;
  const adm = await entrar(navegador, 'helena');
  await adm.goto(`${BASE}/administracao/cursos/novo`);
  await adm.getByRole('button', { name: 'Criar curso' }).click();
  await adm.locator('.erro-campo').first().waitFor();
  confere(true, 'curso sem título avisa no campo');
  await adm.getByLabel('Título').fill(curso);
  await adm.getByLabel('Descrição').fill('Criado pelo teste de telas.');
  await adm.getByLabel('Carga horária, em horas').fill('1,5');
  await adm.getByLabel('Escrita').check();
  await adm.getByLabel('Rafael Nunes').check();
  await adm.getByRole('button', { name: 'Criar curso' }).click();
  await adm.waitForURL(/\/producao\/cursos\/\d+$/);
  const id = adm.url().match(/\d+$/)[0];

  const prod = await entrar(navegador, 'rafael');
  await prod.goto(`${BASE}/producao/cursos/${id}/conteudos/novo`);
  await prod.getByLabel('Título', { exact: true }).fill('Página com tudo');
  const editor = prod.getByRole('textbox', { name: 'Texto, bloco 1' });
  await editor.click(); await editor.pressSequentially('Leia com atenção. ');
  await prod.getByRole('button', { name: 'Negrito' }).click(); await editor.pressSequentially('Isto é importante.');
  const juntar = prod.getByRole('group', { name: 'Acrescentar bloco' });
  await juntar.getByRole('button', { name: 'Vídeo' }).click();
  await prod.getByLabel('Endereço ou código do vídeo').fill('https://exemplo.com/video');
  await prod.getByText('Não reconhecemos um vídeo').waitFor();
  await prod.getByLabel('Endereço ou código do vídeo').fill('https://customer-abc123def456ghij.cloudflarestream.com/5d5bc37ffcf54c9b82e996823bffbb81/watch');
  await prod.getByLabel('Título do vídeo').fill('Boas-vindas');
  await juntar.getByRole('button', { name: 'Imagem' }).click();
  await prod.locator('section[aria-label^="Imagem"] input[type=file]').setInputFiles({ name: 'falsa.png', mimeType: 'image/png', buffer: Buffer.from('não é imagem') });
  await prod.locator('section[aria-label^="Imagem"] .erro-campo').waitFor();
  confere(true, 'arquivo que não é imagem é recusado');
  await prod.locator('section[aria-label^="Imagem"] input[type=file]').setInputFiles({ name: 'foto.png', mimeType: 'image/png', buffer: PNG });
  await prod.locator('section[aria-label^="Imagem"] figure img').waitFor();
  await juntar.getByRole('button', { name: 'PDF' }).click();
  await prod.locator('section[aria-label^="PDF"] input[type=file]').setInputFiles({ name: 'guia.pdf', mimeType: 'application/pdf', buffer: await pdf() });
  await prod.getByRole('link', { name: 'guia.pdf' }).waitFor();
  await prod.getByRole('button', { name: 'Salvar' }).click();
  await prod.waitForURL(/conteudos\/\d+$/);
  await foto(prod, 'conteudo-editado');
  confere(true, 'Produtor cria página com texto, vídeo, imagem e PDF');
  await prod.goto(`${BASE}/producao/cursos/${id}/avaliacao`);
  await prod.getByText('Exigir nota mínima').click();
  await prod.getByRole('button', { name: 'Salvar avaliação' }).click();
  await prod.locator('.erro-campo').first().waitFor();
  await prod.getByLabel('Número de tentativas').fill('2');
  await prod.getByLabel('Enunciado').fill('Quanto é dois mais dois?');
  await prod.getByLabel('Texto da alternativa 1').fill('Quatro');
  await prod.getByLabel('Texto da alternativa 2').fill('Cinco');
  await prod.getByLabel('Alternativa 1 é correta').check();
  await prod.getByRole('button', { name: 'Salvar avaliação' }).click();
  await recado(prod, 'Avaliação salva.');
  confere((await (await prod.goto(`${BASE}/administracao/cursos/${id}`)).text()).includes('Não encontramos') || !prod.url().includes('/administracao'), 'Produtor não abre os dados do curso');

  await adm.goto(`${BASE}/administracao/cursos/${id}`);
  await adm.getByLabel('Situação').selectOption('publicado');
  await adm.locator('input[type=file]').setInputFiles({ name: 'capa.png', mimeType: 'image/png', buffer: PNG });
  await recado(adm, 'Capa trocada.');
  await adm.getByRole('button', { name: 'Salvar', exact: true }).click();
  await recado(adm, 'Curso salvo.');
  await adm.goto(`${BASE}/administracao/cursos/${id}/certificado`);
  await adm.locator('canvas').first().waitFor();
  await adm.getByLabel('Quem assina (opcional)').fill('Helena Prado');
  await adm.locator('input[type=file]').first().setInputFiles({ name: 'assinatura.png', mimeType: 'image/png', buffer: PNG });
  await adm.getByRole('button', { name: 'Trocar arquivo: Imagem da assinatura' }).waitFor();
  await adm.getByRole('button', { name: 'Salvar certificado' }).click();
  await recado(adm, 'Certificado salvo.');
  confere(true, 'Administrador publica, troca a capa e ajusta o certificado');

  const al = await entrar(navegador, 'marina', 'celular');
  await al.getByRole('searchbox').first().fill(curso); await al.keyboard.press('Enter');
  await al.getByRole('link', { name: curso }).click();
  await al.getByRole('button', { name: 'Matricular no curso' }).click();
  await recado(al, 'Matrícula feita.');
  await al.locator('iframe').waitFor(); await al.locator('canvas').first().waitFor();
  await foto(al, 'conteudo-celular'); await semTransbordo(al, 'conteúdo no celular');
  await al.goto(`${BASE}/cursos/${id}/avaliacao`);
  await al.getByText('Conclua todos os conteúdos').waitFor();
  await al.goto(`${BASE}/cursos/${id}`);
  await al.getByRole('button', { name: /Marcar como concluído|Concluir/ }).click();
  await recado(al, 'avaliação está liberada');
  await al.goto(`${BASE}/cursos/${id}/avaliacao`);
  const responder = async (qual) => {
    await al.getByRole('button', { name: /Começar avaliação|Nova tentativa|Tentar de novo/ }).click();
    if (await al.getByRole('button', { name: /Começar avaliação|Nova tentativa/ }).isVisible().catch(() => false)) await al.getByRole('button', { name: /Começar avaliação|Nova tentativa/ }).click();
    await al.getByLabel(qual).check();
    await al.getByRole('button', { name: 'Enviar avaliação' }).click();
    await al.getByRole('dialog').getByRole('button', { name: 'Enviar', exact: true }).click();
  };
  await responder('Cinco');
  await al.getByText('Você não atingiu a nota mínima').waitFor();
  confere(!(await al.locator('main').innerText()).includes('Quatro'), 'resultado não mostra o gabarito');
  await foto(al, 'reprovado');
  await responder('Quatro');
  await al.getByText('Você foi aprovado').waitFor();
  await foto(al, 'aprovado');
  await al.getByRole('link', { name: 'Ver certificado' }).click();
  await al.waitForURL(/\/certificados\//); await al.locator('canvas').first().waitFor();
  await foto(al, 'certificado'); await semTransbordo(al, 'certificado no celular');
  const certificado = al.url();
  const r = await al.request.get(`${certificado}/pdf`);
  confere(r.status() === 200 && (await r.body()).subarray(0, 5).toString() === '%PDF-', 'certificado baixa em PDF');
  if (fotos) (await import('node:fs')).writeFileSync(`${fotos}/certificado.pdf`, await r.body());
  const codigo = (await al.locator('main').innerText()).replace(/[^0-9a-fA-F]/g, ' ').match(/([0-9a-fA-F]{4,32}[ ]?)+/g).map((x) => x.replace(/ /g, '')).find((x) => x.length === 32);
  const fora = await pagina(await navegador.newContext({ viewport: TELAS.celular }), 'visitante');
  await fora.goto(`${BASE}/validar-certificado`);
  await fora.getByLabel('Código de validação').fill(codigo ?? '');
  await fora.getByRole('button', { name: 'Validar' }).click();
  await fora.getByText('Certificado válido').waitFor();
  const visto = await fora.locator('main').innerText();
  confere(visto.includes('Marina Costa') && visto.includes(curso) && !visto.includes('@'), 'validação pública mostra só aluno, curso e data');
  await foto(fora, 'validacao'); await semTransbordo(fora, 'validação no celular');
  confere((await fora.request.get(`${certificado}/pdf`, { maxRedirects: 0 })).status() !== 200, 'certificado não abre sem entrar');
  const outra = await entrar(navegador, 'diego');
  confere((await outra.request.get(`${certificado}/pdf`)).status() === 404, 'aluno não abre o certificado de outro');
}

/** Conta nova: senha uma vez, troca obrigatória, desativação corta o acesso. */
async function contas() {
  const nome = `Pessoa ${vez}`, email = `p${vez}@example.com`;
  const adm = await entrar(navegador, 'helena');
  await adm.goto(`${BASE}/administracao/usuarios`);
  await adm.getByRole('button', { name: 'Cadastrar usuário' }).click();
  const d = adm.getByRole('dialog');
  await d.getByLabel('Nome').fill(nome); await d.getByLabel('E-mail').fill(email);
  await d.getByRole('button', { name: 'Salvar' }).click();
  const senha = await adm.locator('[data-senha]').innerText();
  await adm.getByRole('button', { name: 'Já guardei' }).click();
  const p = await pagina(await navegador.newContext({ viewport: TELAS.celular }), 'pessoa nova');
  const entra = async (s) => { await p.goto(`${BASE}/entrar`); await p.getByLabel('E-mail').fill(email); await p.getByLabel('Senha', { exact: true }).fill(s); await p.getByRole('button', { name: 'Entrar' }).click(); };
  await entra(senha);
  await p.waitForURL('**/trocar-senha');
  await p.goto(`${BASE}/meu-aprendizado`); await p.waitForURL('**/trocar-senha');
  confere(true, 'senha provisória obriga a troca');
  const nova = `frase-nova-${vez}-segura`;
  await p.getByLabel('Nova senha', { exact: true }).fill(nova); await p.getByLabel('Repita a nova senha').fill(nova);
  await p.getByRole('button', { name: 'Salvar senha' }).click();
  await p.waitForURL((u) => !u.pathname.includes('senha'));
  for (const rota of ['/administracao', '/administracao/usuarios', '/administracao/relatorios/alunos', '/producao', '/producao/cursos/1']) {
    await p.goto(BASE + rota);
    if (!(await p.getByText('Não encontramos esta página').count()) && new URL(p.url()).pathname === rota) falha(`Aluno abriu ${rota}`);
  }
  confere((await p.request.get(`${BASE}/administracao/relatorios/alunos/exportar`)).status() === 404, 'Aluno não abre gestão nem exporta relatório');

  // Recuperação por e-mail, na caixa local.
  const r = await pagina(await navegador.newContext(), 'recuperação');
  await r.goto(`${BASE}/recuperar-acesso`); await r.getByLabel('E-mail').fill(email); await r.getByRole('button', { name: 'Enviar link' }).click();
  let link;
  for (let i = 0; i < 20 && !link; i++) {
    const { messages } = await (await fetch(`http://127.0.0.1:54324/api/v1/search?query=to:${encodeURIComponent(email)}`)).json();
    if (messages?.length) link = (await (await fetch(`http://127.0.0.1:54324/api/v1/message/${messages[0].ID}`)).json()).HTML.match(/href="([^"]*redefinir-senha[^"]*)"/)?.[1].replace(/&amp;/g, '&');
    else await new Promise((f) => setTimeout(f, 300));
  }
  if (!link) falha('e-mail de recuperação não chegou'); else {
    await r.goto(link);
    const outra = `outra-frase-${vez}-segura`;
    await r.getByLabel('Nova senha', { exact: true }).fill(outra); await r.getByLabel('Repita a nova senha').fill(outra);
    await r.getByRole('button', { name: 'Salvar senha' }).click();
    await r.waitForURL((u) => !u.pathname.includes('redefinir'));
    await p.goto(`${BASE}/meu-aprendizado`); await p.waitForURL('**/entrar**');
    confere(true, 'recuperar a senha encerra a sessão antiga na hora');
    await entra(outra); await p.waitForURL((u) => u.pathname !== '/entrar');
    confere(true, 'recuperação de senha por e-mail');
  }
  await adm.goto(`${BASE}/administracao/usuarios?busca=${email}`);
  await adm.getByRole('button', { name: `Ações de ${nome}` }).click(); await adm.getByRole('button', { name: 'Editar' }).click();
  await adm.getByRole('dialog').getByText('Conta ativa').click(); await adm.getByRole('dialog').getByRole('button', { name: 'Salvar' }).click();
  await recado(adm, 'Usuário salvo.');
  await p.goto(`${BASE}/meu-aprendizado`); await p.waitForURL('**/entrar**');
  confere(true, 'desativar corta o acesso na hora');
}

/** Atribuição, bloqueio, tentativa extra, filtros salvos, tema e CSV. */
async function gestao() {
  const adm = await entrar(navegador, 'helena');
  await adm.goto(`${BASE}/administracao/atribuicoes/nova`);
  await adm.getByLabel('Bruno Lima').check(); await adm.getByLabel('Escrita clara').check();
  await adm.getByLabel('Prazo (opcional)').fill('2099-12-31');
  await adm.getByRole('button', { name: 'Atribuir', exact: true }).click();
  await adm.waitForURL('**/administracao/atribuicoes');
  await adm.getByRole('button', { name: 'Ações: Escrita clara, Bruno Lima' }).click(); await adm.getByRole('button', { name: 'Mudar prazo' }).click();
  await adm.getByRole('dialog').getByLabel('Prazo').fill('2098-01-15'); await adm.getByRole('dialog').getByRole('button', { name: 'Salvar' }).click();
  await recado(adm, 'Prazo salvo.');
  await adm.getByRole('cell', { name: '15/01/2098' }).waitFor();
  await adm.getByRole('button', { name: 'Ações: Escrita clara, Bruno Lima' }).click(); await adm.getByRole('button', { name: 'Cancelar atribuição' }).click();
  await adm.getByRole('dialog').getByRole('button', { name: 'Cancelar atribuição' }).click();
  await recado(adm, 'Atribuição cancelada.');
  confere(true, 'atribuir, mudar prazo e cancelar');
  await adm.goto(`${BASE}/administracao/relatorios/bloqueados`);
  const conceder = adm.getByRole('button', { name: /Conceder tentativas a Carla/ });
  await conceder.waitFor().catch(() => {});
  if (await conceder.count()) {
    await conceder.click(); await adm.getByRole('dialog').getByRole('button', { name: 'Conceder' }).click();
    await recado(adm, 'Tentativas concedidas.');
    const carla = await entrar(navegador, 'carla');
    await carla.goto(`${BASE}/cursos/1/avaliacao`);
    await carla.getByRole('button', { name: 'Nova tentativa' }).waitFor();
    confere(true, 'conceder tentativa desbloqueia o aluno');
  } else falha('Carla devia estar bloqueada: recrie os exemplos');
  await adm.goto(`${BASE}/administracao/relatorios/cursos`);
  await adm.getByRole('link', { name: 'Proteção de dados no dia a dia' }).click();
  await adm.waitForURL('**/relatorios/matriculas?curso=1');
  const [arquivo] = await Promise.all([adm.waitForEvent('download'), adm.getByRole('link', { name: 'Exportar CSV' }).click()]);
  const csv = readFileSync(await arquivo.path(), 'utf8');
  confere(csv.startsWith('\uFEFF') && csv.includes('Marina Costa') && !csv.includes('Diego Alves'), `CSV sai com o filtro da tela (${arquivo.suggestedFilename()})`);

  const al = await entrar(navegador, 'diego', 'celular');
  await al.goto(BASE);
  await al.getByLabel('Tipo').selectOption('curso'); await al.getByLabel('Ocultar concluídos').check();
  await al.getByRole('button', { name: 'Filtrar' }).click(); await al.waitForURL(/tipo=curso/);
  confere(!(await al.getByRole('link', { name: 'Escrita clara' }).count()), 'ocultar concluídos tira o curso concluído');
  await al.getByRole('button', { name: 'Salvar estes filtros' }).click();
  await al.getByLabel('Nome do filtro').fill(`F${vez}`); await al.getByRole('dialog').getByRole('button', { name: 'Salvar' }).click();
  await al.getByRole('link', { name: `F${vez}` }).waitFor();
  await foto(al, 'filtro-salvo'); await semTransbordo(al, 'catálogo com filtro salvo');
  confere(true, 'filtro salvo aparece no catálogo');
  await al.getByRole('button', { name: 'Trocar entre claro e escuro' }).click(); await al.waitForTimeout(300);
  await foto(al, 'tema-escuro');
  await al.getByRole('button', { name: /menu/i }).first().click();
  await al.getByRole('link', { name: 'Meu aprendizado' }).click(); await al.waitForURL('**/meu-aprendizado');
  confere(true, 'menu do celular navega');
}
const jornadas = { cursoCompleto, contas, gestao };
const so = process.argv[2];
await Promise.all(Object.entries(jornadas).filter(([n]) => !so || n === so).map(async ([n, f]) => { try { await f(); } catch (e) { falha(`${n}: ${e.stack.split('\n').filter((l) => /Error|waiting for|percurso\.mjs|resolved|violation/.test(l)).join(' | ').slice(0, 700)}`); for (const c of navegador.contexts()) for (const p of c.pages()) if (fotos) await p.screenshot({ path: `${fotos}/erro-${n}-${c.pages().indexOf(p)}-${navegador.contexts().indexOf(c)}.png` }).catch(() => {}); } }));
await navegador.close();
fim();
