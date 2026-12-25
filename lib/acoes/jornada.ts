'use server';
/** O que o Aluno faz. */
import { z } from 'zod';
import type { ResultadoDoEnvio } from '@/lib/dominio/avaliacao';
import { Id, Uuid } from '@/lib/dominio/campos';
import { EsquemaDosFiltros, lerFiltros } from '@/lib/dominio/catalogo';
import { ErroParaAPessoa, ok } from '@/lib/erros';
import { agir, type Resposta } from './resposta';

export async function matricular(tipo: 'curso' | 'trilha', id: unknown): Promise<Resposta> {
  return agir(['aluno'], async ({ db }) => { const n = Id.parse(id); ok(await db.rpc('matricular', { p_curso: tipo === 'curso' ? n : null, p_trilha: tipo === 'curso' ? null : n })); });
}
export async function abrirConteudo(id: unknown): Promise<void> {
  await agir(['aluno'], async ({ db }) => { ok(await db.rpc('abrir_conteudo', { p_conteudo: Id.parse(id) })); }, { semAtualizar: true });
}
export async function concluirConteudo(id: unknown): Promise<Resposta<{ curso_concluido: boolean; conteudos_feitos: boolean; tem_avaliacao: boolean }>> {
  return agir(['aluno'], async ({ db }) => ok(await db.rpc('concluir_conteudo', { p_conteudo: Id.parse(id) })) as { curso_concluido: boolean; conteudos_feitos: boolean; tem_avaliacao: boolean });
}
export async function enviarAvaliacao(curso: unknown, versao: unknown, respostas: unknown): Promise<Resposta<{ resultado: ResultadoDoEnvio }>> {
  return agir(['aluno'], async ({ db }) => {
    const r = await db.rpc('enviar_avaliacao', { p_curso: Id.parse(curso), p_versao: z.number().int().parse(versao), p_respostas: z.record(Uuid, z.array(Uuid).max(10)).parse(respostas) });
    if (r.error?.code === 'FA409') throw new ErroParaAPessoa('A avaliação mudou enquanto você respondia. Atualize a página para ver a nova versão. Esta tentativa não foi contada.', 'FA409');
    return { resultado: ok(r) as ResultadoDoEnvio };
  });
}
export async function salvarFiltro(nome: unknown, filtros: unknown): Promise<Resposta> {
  return agir(['aluno'], async ({ db }) => {
    const n = z.string().trim().min(1, 'Dê um nome ao filtro.').max(60, 'O nome pode ter até 60 caracteres.').parse(nome);
    const f = lerFiltros(EsquemaDosFiltros.parse(filtros));
    if (!Object.keys(f).length) throw new ErroParaAPessoa('Aplique ao menos um filtro antes de salvar.', 'vazio');
    ok(await db.from('filtros_salvos').insert({ nome: n, filtros: f }));
  });
}
export async function excluirFiltro(id: unknown): Promise<Resposta> {
  return agir(['aluno'], async ({ db }) => { ok(await db.from('filtros_salvos').delete().eq('id', Id.parse(id))); });
}
