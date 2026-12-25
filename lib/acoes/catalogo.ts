'use server';
/** Categorias, cursos e trilhas: só o Administrador. */
import { z } from 'zod';
import { Id, Situacao, Titulo, Uuid } from '@/lib/dominio/campos';
import { ok } from '@/lib/erros';
import { agir, type Resposta } from './resposta';

const Ids = z.array(Id).max(500);
const Descricao = z.string().trim().max(2000, 'A descrição pode ter até 2.000 caracteres.');

export async function salvarCategoria(entrada: unknown): Promise<Resposta> {
  return agir(['administrador'], async ({ db }) => {
    const d = z.object({ id: Id.nullable(), nome: z.string().trim().min(2, 'Escreva o nome.').max(80, 'O nome pode ter até 80 caracteres.'), pai: Id.nullable() }).parse(entrada);
    ok(await db.rpc('salvar_categoria', { p_id: d.id, p_nome: d.nome, p_pai: d.pai }));
  });
}
export async function excluirCategoria(id: unknown): Promise<Resposta> {
  return agir(['administrador'], async ({ db }) => { ok(await db.rpc('excluir_categoria', { p_id: Id.parse(id) })); });
}
export async function salvarCurso(entrada: unknown): Promise<Resposta<{ id: number }>> {
  return agir(['administrador'], async ({ db }) => {
    const d = z.object({ id: Id.nullable(), titulo: Titulo, descricao: Descricao, carga: z.number({ error: 'Escreva a carga horária em horas.' }).positive('A carga horária precisa ser maior que zero.').max(9999, 'Confira a carga horária.'), situacao: Situacao, categorias: Ids, produtores: z.array(Uuid).max(200) }).parse(entrada);
    return { id: ok(await db.rpc('salvar_curso', { p_id: d.id, p_titulo: d.titulo, p_descricao: d.descricao, p_carga: d.carga, p_situacao: d.situacao, p_categorias: d.categorias, p_produtores: d.produtores })) as number };
  });
}
export async function excluirCurso(id: unknown): Promise<Resposta> {
  return agir(['administrador'], async ({ db }) => { ok(await db.rpc('excluir_curso', { p_id: Id.parse(id) })); });
}
export async function salvarTrilha(entrada: unknown): Promise<Resposta<{ id: number }>> {
  return agir(['administrador'], async ({ db }) => {
    const d = z.object({ id: Id.nullable(), titulo: Titulo, descricao: Descricao, situacao: Situacao, categorias: Ids, cursos: Ids }).parse(entrada);
    return { id: ok(await db.rpc('salvar_trilha', { p_id: d.id, p_titulo: d.titulo, p_descricao: d.descricao, p_situacao: d.situacao, p_categorias: d.categorias, p_cursos: d.cursos })) as number };
  });
}
export async function excluirTrilha(id: unknown): Promise<Resposta> {
  return agir(['administrador'], async ({ db }) => { ok(await db.rpc('excluir_trilha', { p_id: Id.parse(id) })); });
}
