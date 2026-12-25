/** Contas e cursos de teste no Supabase LOCAL. Cada arquivo cria os seus, com nome único. */
import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import { randomUUID } from 'node:crypto';

const url = process.env.NEXT_PUBLIC_SUPABASE_URL!;
if (!/^http:\/\/(127\.0\.0\.1|localhost)/.test(url)) throw new Error('Os testes de integração só rodam contra o Supabase local.');
const semSessao = { auth: { persistSession: false, autoRefreshToken: false } };
export const servico = createClient(url, process.env.SUPABASE_SECRET_KEY!, semSessao);
export const anonimo = createClient(url, process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!, semSessao);
export type Pessoa = { id: string; nome: string; email: string; c: SupabaseClient };
const senha = 'senha-de-teste-local-1';

export async function contaNoAuth(nome: string) {
  const email = `${nome.toLowerCase().replace(/\W/g, '')}-${randomUUID().slice(0, 8)}@example.com`;
  const { data, error } = await servico.auth.admin.createUser({ email, password: senha, email_confirm: true });
  if (error) throw error;
  return { id: data.user.id, email, nome };
}
export async function entrar(p: { id: string; email: string; nome: string }): Promise<Pessoa> {
  const c = createClient(url, process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!, semSessao);
  const { error } = await c.auth.signInWithPassword({ email: p.email, password: senha });
  if (error) throw error;
  return { ...p, c };
}
/** Administrador direto pela chave de serviço, como o seed faz. */
export async function administrador(nome = 'Admin Teste') {
  const p = await contaNoAuth(nome);
  ok(await servico.from('perfis').insert({ id: p.id, nome, email: p.email }));
  ok(await servico.from('papeis_usuario').insert({ usuario_id: p.id, perfil: 'administrador' }));
  return entrar(p);
}
export async function pessoa(adm: Pessoa, nome: string, ...perfis: string[]) {
  const p = await contaNoAuth(nome);
  ok(await adm.c.rpc('salvar_usuario', { p_id: p.id, p_nome: nome, p_perfis: perfis, p_ativo: true }));
  return entrar(p);
}
export function ok<T>(r: { data: T; error: unknown }): NonNullable<T> {
  if (r.error) throw Object.assign(new Error(JSON.stringify(r.error)), { code: (r.error as { code?: string }).code });
  return r.data as NonNullable<T>;
}
export const codigo = async (r: PromiseLike<{ error: { code?: string; message?: string } | null }>) => (await r).error?.code ?? null;

export async function curso(adm: Pessoa, o: { titulo?: string; paginas?: number; publicar?: boolean; produtores?: string[] } = {}) {
  const titulo = o.titulo ?? `Curso ${randomUUID().slice(0, 6)}`;
  const campos = (p_id: number | null, p_situacao: string) => ({ p_id, p_titulo: titulo, p_descricao: '', p_carga: 2, p_situacao, p_categorias: [], p_produtores: o.produtores ?? [] });
  const id = ok(await adm.c.rpc('salvar_curso', campos(null, 'rascunho'))) as number;
  const paginas: number[] = [];
  for (let i = 1; i <= (o.paginas ?? 1); i++) paginas.push((ok(await adm.c.rpc('salvar_conteudo', { p_curso: id, p_id: null, p_titulo: `Página ${i}`, p_blocos: [], p_versao: null })) as { id: number }).id);
  const situacao = async (s: string) => adm.c.rpc('salvar_curso', campos(id, s));
  if (o.publicar !== false) ok(await situacao('publicado'));
  return { id, titulo, paginas, situacao };
}
export function questao(tipo: 'unica' | 'multipla', corretas: number[], pontos = 1, total = 4) {
  const alternativas = Array.from({ length: total }, (_, i) => ({ id: randomUUID(), texto: `Alternativa ${i + 1}`, correta: corretas.includes(i) }));
  const q = { id: randomUUID(), enunciado: 'Pergunta?', tipo, pontos, alternativas };
  return { q, marcar: (...i: number[]) => ({ [q.id]: i.map((n) => alternativas[n]!.id) }) };
}
export const avaliacao = (p: Pessoa, id: number, questoes: unknown[], minima: number | null = null, limite: string | null = null, versao: number | null = null) =>
  p.c.rpc('salvar_avaliacao', { p_curso: id, p_instrucoes: '', p_minima: minima, p_limite: limite, p_questoes: questoes, p_versao: versao });
export async function trilha(adm: Pessoa, cursos: number[], id: number | null = null, situacao = 'publicado') {
  return ok(await adm.c.rpc('salvar_trilha', { p_id: id, p_titulo: `Trilha ${randomUUID().slice(0, 6)}`, p_descricao: '', p_situacao: situacao, p_categorias: [], p_cursos: cursos })) as number;
}
export const dia = (n: number) => new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Sao_Paulo' }).format(new Date(Date.now() + n * 86_400_000));
export type Item = { tipo: string; id: number; situacao: string | null; percentual: number; matriculado: boolean; atribuida: boolean; propria: boolean; prazo: string | null; fora_do_prazo: boolean | null };
export const item = async (p: Pessoa, tipo: string, id: number) => (ok(await p.c.rpc('meus_itens')) as Item[]).find((i) => i.tipo === tipo && i.id === id);
