import 'server-only';
import { lerBlocos, type Bloco } from './dominio/blocos';
import type { Categoria, Item } from './dominio/catalogo';
import type { SituacaoDoCurso } from './dominio/situacao';
import { ok, type Falha } from './erros';
import type { clienteDaPessoa } from './supabase/servidor';

export type Db = Awaited<ReturnType<typeof clienteDaPessoa>>;
/** A API devolve até 1000 linhas por vez, sem avisar que cortou. A consulta precisa ter ordem fixa. */
export async function todos<T>(pedir: (de: number, ate: number) => PromiseLike<{ data: unknown; error: Falha }>): Promise<T[]> {
  const tudo: T[] = [];
  for (let de = 0; ; de += 1000) {
    const parte = ok(await pedir(de, de + 999)) as T[];
    tudo.push(...parte);
    if (parte.length < 1000) return tudo;
  }
}
export const lerCategorias = (db: Db) => todos<Categoria>((a, b) => db.from('categorias').select('id, nome, pai_id').order('nome').order('id').range(a, b));
export const lerItens = (db: Db) => todos<Item>((a, b) => db.rpc('meus_itens').order('tipo').order('id').range(a, b));

export type Curso = { id: number; titulo: string; descricao: string; carga_horaria: number; situacao: SituacaoDoCurso; capa_id: string | null };
export const CAMPOS_DO_CURSO = 'id, titulo, descricao, carga_horaria, situacao, capa_id';
/** Nulo quando não existe ou quando a pessoa não pode ver: a resposta é a mesma. */
export const lerCurso = async (db: Db, id: number) => ok(await db.from('cursos').select(CAMPOS_DO_CURSO).eq('id', id).maybeSingle()) as Curso | null;

export type Conteudo = { id: number; titulo: string; blocos: Bloco[]; versao: number; ordem: number };
export async function lerConteudo(db: Db, curso: number, id: number): Promise<Conteudo | null> {
  const c = ok(await db.from('conteudos').select('id, titulo, blocos, versao, ordem').eq('curso_id', curso).eq('id', id).maybeSingle()) as Conteudo | null;
  return c && { ...c, blocos: lerBlocos(c.blocos) };
}
export type Titulos = { id: number; titulo: string; ordem: number }[];
export const lerIndice = (db: Db, curso: number) => todos<Titulos[number]>((a, b) => db.rpc('indice_do_curso', { p_curso: curso }).order('ordem').range(a, b));
export async function nomesDosArquivos(db: Db, blocos: readonly Bloco[]): Promise<Record<string, string>> {
  const ids = blocos.flatMap((b) => ('arquivo' in b ? [b.arquivo] : []));
  return ids.length ? Object.fromEntries((ok(await db.from('arquivos').select('id, nome').in('id', ids)) as { id: string; nome: string }[]).map((a) => [a.id, a.nome])) : {};
}
