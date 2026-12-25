/**
 * Pessoas, cursos e jornadas fictícias para testar. Só no banco local ou, com
 * `--preview`, num projeto de teste. Nunca em produção: a senha é a mesma para todos.
 * Uso: npm run db:seed:exemplos
 */
import { createClient } from '@supabase/supabase-js';
import { randomUUID } from 'node:crypto';
import { deflateSync } from 'node:zlib';
import { PDFDocument, StandardFonts } from 'pdf-lib';

const { NEXT_PUBLIC_SUPABASE_URL: url, NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: publica, SUPABASE_SECRET_KEY: chave, QA_SENHA_DE_TESTE: senha } = process.env;
if (!url || !publica || !chave || !senha) { console.error('Faltam variáveis no .env.local: veja o .env.example.'); process.exit(1); }
if (!/^http:\/\/(127\.0\.0\.1|localhost)/.test(url) && !process.argv.includes('--preview')) { console.error('Este endereço não é local. Se é um projeto de teste, repita com -- --preview.'); process.exit(1); }
const semSessao = { auth: { persistSession: false, autoRefreshToken: false } };
const servico = createClient(url, chave, semSessao);
const ok = ({ data, error }) => { if (error) throw new Error(`${error.code ?? ''} ${error.message}`); return data; };
if (ok(await servico.from('cursos').select('id').limit(1)).length) { console.log('Já há cursos neste banco. Nada mudou.'); process.exit(0); }

async function pessoa(nome, email, perfis, nova = false) {
  const { user } = ok(await servico.auth.admin.createUser({ email, password: senha, email_confirm: true }));
  ok(await servico.from('perfis').insert({ id: user.id, nome, email }));
  ok(await servico.from('papeis_usuario').insert(perfis.map((perfil) => ({ usuario_id: user.id, perfil }))));
  if (!nova) ok(await servico.from('perfis').update({ trocar_senha: false }).eq('id', user.id));
  const c = createClient(url, publica, semSessao);
  ok(await c.auth.signInWithPassword({ email, password: senha }));
  return { id: user.id, rpc: async (f, a) => ok(await c.rpc(f, a)) };
}
const adm = await pessoa('Helena Prado', 'helena@example.com', ['administrador']);
const prod = await pessoa('Rafael Nunes', 'rafael@example.com', ['produtor', 'aluno']);
const [marina, bruno, carla, diego] = [await pessoa('Marina Costa', 'marina@example.com', ['aluno']), await pessoa('Bruno Lima', 'bruno@example.com', ['aluno']), await pessoa('Carla Dias', 'carla@example.com', ['aluno']), await pessoa('Diego Alves', 'diego@example.com', ['aluno'])];
await pessoa('Novata Reis', 'novata@example.com', ['aluno'], true);

/** PNG liso, sem depender de biblioteca de imagem. */
function png(l, a, [r, g, b]) {
  const crc = (d) => { let c = ~0; for (const x of d) { c ^= x; for (let k = 0; k < 8; k++) c = (c >>> 1) ^ (c & 1 ? 0xedb88320 : 0); } return ~c >>> 0; };
  const parte = (t, d) => { const x = Buffer.concat([Buffer.from(t), d]); const n = Buffer.alloc(4), c = Buffer.alloc(4); n.writeUInt32BE(d.length); c.writeUInt32BE(crc(x)); return Buffer.concat([n, x, c]); };
  const h = Buffer.alloc(13); h.writeUInt32BE(l, 0); h.writeUInt32BE(a, 4); h.set([8, 2, 0, 0, 0], 8);
  const linhas = Buffer.alloc(a * (1 + l * 3));
  for (let y = 0; y < a; y++) for (let x = 0; x < l; x++) { const f = 1 - 0.35 * (x / l) * (y / a), o = y * (1 + l * 3) + 1 + x * 3; linhas[o] = r * f; linhas[o + 1] = g * f; linhas[o + 2] = b * f; }
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), parte('IHDR', h), parte('IDAT', deflateSync(linhas)), parte('IEND', Buffer.alloc(0))]);
}
async function arquivo(curso, uso, nome, mime, bytes) {
  const r = await adm.rpc('registrar_arquivo', { p_curso: curso, p_trilha: null, p_uso: uso, p_mime: mime, p_nome: nome, p_tamanho: bytes.length });
  ok(await servico.storage.from(r.balde).upload(r.caminho, bytes, { contentType: mime }));
  ok(await servico.rpc('confirmar_arquivo', { p_id: r.id, p_tamanho: bytes.length }));
  if (uso === 'capa') await adm.rpc('definir_capa', { p_curso: curso, p_trilha: null, p_arquivo: r.id });
  return r.id;
}
async function manual() {
  const d = await PDFDocument.create(), f = await d.embedFont(StandardFonts.Helvetica);
  for (let i = 1; i <= 3; i++) d.addPage([595, 842]).drawText(`Manual de seguranca, pagina ${i}`, { x: 60, y: 760, size: 22, font: f });
  return Buffer.from(await d.save());
}
const texto = (...linhas) => ({ id: randomUUID(), tipo: 'texto', doc: { type: 'doc', content: linhas.map((t) => (t.startsWith('# ') ? { type: 'heading', attrs: { level: 2 }, content: [{ type: 'text', text: t.slice(2) }] } : { type: 'paragraph', content: [{ type: 'text', text: t }] })) } });
const categoria = (p_nome, p_pai = null) => adm.rpc('salvar_categoria', { p_id: null, p_nome, p_pai });
const seg = await categoria('Segurança'), dados = await categoria('Dados pessoais', seg), fisica = await categoria('Trabalho seguro', seg), com = await categoria('Comunicação'), escrita = await categoria('Escrita', com);
async function curso(p_titulo, p_descricao, p_carga, categorias, cor, paginas, situacao = 'publicado') {
  const base = { p_titulo, p_descricao, p_carga, p_categorias: categorias, p_produtores: [prod.id] };
  const id = await adm.rpc('salvar_curso', { ...base, p_id: null, p_situacao: 'rascunho' });
  if (cor) await arquivo(id, 'capa', 'capa.png', 'image/png', png(640, 360, cor));
  const ids = [];
  for (const [t, blocos] of paginas) ids.push((await adm.rpc('salvar_conteudo', { p_curso: id, p_id: null, p_titulo: t, p_blocos: typeof blocos === 'function' ? await blocos(id) : blocos, p_versao: null })).id);
  if (situacao !== 'rascunho') await adm.rpc('salvar_curso', { ...base, p_id: id, p_situacao: situacao });
  return { id, paginas: ids };
}
const q = (enunciado, tipo, pontos, ...alternativas) => ({ id: randomUUID(), enunciado, tipo, pontos, alternativas: alternativas.map((a) => ({ id: randomUUID(), texto: a.replace(/^\*/, ''), correta: a.startsWith('*') })) });
const responder = (qs, certas) => Object.fromEntries(qs.map((x, i) => [x.id, x.alternativas.filter((a) => (i < certas ? a.correta : !a.correta)).slice(0, x.tipo === 'unica' ? 1 : 9).map((a) => a.id)]));

const lgpd = await curso('Proteção de dados no dia a dia', 'O que a lei pede de quem lida com dados de clientes e colegas.', 2, [dados], [44, 58, 87], [
  ['O que é dado pessoal', [texto('# Nem tudo é dado pessoal', 'Dado pessoal é qualquer informação que identifica alguém ou ajuda a identificar: nome, e-mail, telefone, placa do carro e endereço de rede.', 'Alguns dados pedem mais cuidado, como saúde, religião e biometria. A lei os chama de sensíveis.')]],
  ['Como guardar e compartilhar', async (id) => [texto('Compartilhe só com quem precisa, pelo tempo necessário. Antes de enviar uma planilha, tire as colunas que ninguém pediu.'), { id: randomUUID(), tipo: 'imagem', arquivo: await arquivo(id, 'conteudo', 'fluxo.png', 'image/png', png(800, 300, [27, 122, 74])), alternativo: 'Faixa verde que representa o caminho do dado', legenda: 'O caminho do dado, da coleta ao descarte.', largura: 800, altura: 300 }]],
  ['O que fazer num incidente', [texto('Percebeu um vazamento? Avise o responsável na hora. Não apague nada e não tente resolver em silêncio.')]],
]);
const questoes = [q('Qual destes é um dado pessoal?', 'unica', 1, '*E-mail de um cliente', 'Preço de um produto', 'Capital de um país'), q('Quais dados a lei trata como sensíveis?', 'multipla', 2, '*Informação de saúde', '*Biometria', 'Cor favorita', 'Cargo na empresa'), q('Você enviou uma planilha para a pessoa errada. O que faz primeiro?', 'unica', 1, '*Aviso o responsável por dados', 'Apago o e-mail e sigo', 'Espero alguém reclamar')];
await adm.rpc('salvar_avaliacao', { p_curso: lgpd.id, p_instrucoes: 'Leia cada questão com calma. Não há limite de tempo.', p_minima: 70, p_limite: '2', p_questoes: questoes, p_versao: null });
const seguro = await curso('Trabalho seguro no depósito', 'Regras de circulação, carga e uso de equipamento de proteção.', 1.5, [fisica], [122, 71, 8], [['Manual do depósito', async (id) => [texto('Leia o manual inteiro antes do primeiro turno.'), { id: randomUUID(), tipo: 'pdf', arquivo: await arquivo(id, 'conteudo', 'manual-do-deposito.pdf', 'application/pdf', await manual()), titulo: 'Manual do depósito' }]]]);
const clara = await curso('Escrita clara', 'Textos curtos que a pessoa entende na primeira leitura.', 3, [escrita], [99, 48, 111], [['Comece pelo principal', [texto('Diga primeiro o que a pessoa precisa saber. O resto vem depois.')]], ['Corte o que sobra', [texto('Leia em voz alta. O que você pular, corte.')]]]);
const pesquisa = q('Este curso ajudou você?', 'unica', 1, '*Sim', 'Não');
await adm.rpc('salvar_avaliacao', { p_curso: clara.id, p_instrucoes: '', p_minima: null, p_limite: null, p_questoes: [pesquisa], p_versao: null });
await curso('Atendimento por telefone', 'Em construção.', 1, [com], null, [['Rascunho', [texto('Ainda em escrita.')]]], 'rascunho');
const trilha = await adm.rpc('salvar_trilha', { p_id: null, p_titulo: 'Primeira semana', p_descricao: 'O essencial para quem acabou de chegar.', p_situacao: 'publicado', p_categorias: [seg], p_cursos: [lgpd.id, seguro.id] });

const dia = (n) => new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Sao_Paulo' }).format(new Date(Date.now() + n * 864e5));
const atribuir = (alunos, cursos, trilhas, p_prazo) => adm.rpc('atribuir', { p_alunos: alunos.map((a) => a.id), p_cursos: cursos, p_trilhas: trilhas, p_prazo });
await atribuir([marina, bruno, carla], [], [trilha], dia(5));
await atribuir([marina, diego], [clara.id], [], dia(20));
const concluir = async (p, ids) => { for (const p_conteudo of ids) await p.rpc('concluir_conteudo', { p_conteudo }); };
const enviar = (p, c, r) => p.rpc('enviar_avaliacao', { p_curso: c, p_versao: 1, p_respostas: r });
await concluir(marina, lgpd.paginas.slice(0, 1));
await concluir(bruno, lgpd.paginas); await enviar(bruno, lgpd.id, responder(questoes, 3)); await concluir(bruno, seguro.paginas);
await concluir(carla, lgpd.paginas); await enviar(carla, lgpd.id, responder(questoes, 1)); await enviar(carla, lgpd.id, responder(questoes, 1));
await concluir(diego, clara.paginas); await enviar(diego, clara.id, responder([pesquisa], 1));
ok(await servico.from('atribuicoes').update({ prazo: dia(-3) }).eq('aluno_id', carla.id));
console.log('Exemplos criados. Contas: helena (Administrador), rafael (Produtor e Aluno), marina, bruno, carla, diego (Alunos) e novata (senha provisória), todas @example.com.');
