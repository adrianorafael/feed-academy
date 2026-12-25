/** Filtros e ordem do catálogo. Puro: roda no servidor e nos testes. */
import { z } from 'zod';
import type { Situacao } from './situacao';

export type Item = {
  tipo: 'curso' | 'trilha'; id: number; titulo: string; descricao: string; capa_id: string | null; carga_horaria: number; categorias: number[]; disponivel: boolean;
  matriculado: boolean; propria: boolean; atribuida: boolean; prazo: string | null; situacao: Situacao | null; percentual: number;
  iniciada_em: string | null; concluida_em: string | null; fora_do_prazo: boolean | null; cursos: number | null;
};
export type Categoria = { id: number; nome: string; pai_id: number | null };

const marca = z.literal('1').optional().catch(undefined);
const numero = z.string().regex(/^[1-9]\d{0,14}$/).optional().catch(undefined);
/** Endereço e filtro salvo passam por aqui: valor estranho some, não quebra a página. */
export const EsquemaDosFiltros = z.object({
  busca: z.string().trim().max(160).optional().catch(undefined).transform((v) => v || undefined),
  tipo: z.enum(['curso', 'trilha']).optional().catch(undefined),
  categoria: numero, subcategoria: numero, matriculados: marca, atribuidos: marca, ocultar: marca,
});
export type Filtros = z.infer<typeof EsquemaDosFiltros>;
export const lerFiltros = (v: unknown): Filtros => Object.fromEntries(Object.entries(EsquemaDosFiltros.parse(v ?? {})).filter(([, x]) => x !== undefined)) as Filtros;
export const enderecoDosFiltros = (f: Filtros): string => { const q = new URLSearchParams(Object.entries(f).filter((p): p is [string, string] => !!p[1])).toString(); return q ? `/?${q}` : '/'; };

/** Sem acento e sem caixa, para "gestao" achar "Gestão". */
export const simples = (t: string) => t.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();

export function filtrar(itens: readonly Item[], f: Filtros, categorias: readonly Categoria[]): Item[] {
  const termo = f.busca ? simples(f.busca) : '';
  const daCategoria = f.categoria ? new Set(categorias.filter((c) => c.id === Number(f.categoria) || c.pai_id === Number(f.categoria)).map((c) => c.id)) : null;
  return itens.filter((i) =>
    (!termo || simples(i.titulo).includes(termo)) && (!f.tipo || i.tipo === f.tipo)
    && (!daCategoria || i.categorias.some((c) => daCategoria.has(c))) && (!f.subcategoria || i.categorias.includes(Number(f.subcategoria)))
    && (!f.matriculados || i.matriculado) && (!f.atribuidos || i.atribuida) && (!f.ocultar || i.situacao !== 'concluido'));
}
const PESO: Record<Situacao, number> = { atrasado: 0, em_andamento: 1, nao_iniciado: 2, concluido: 4 };
/** Atrasados, em andamento e não iniciados primeiro; depois o que está livre; concluídos no fim. */
export const ordenar = (itens: readonly Item[]): Item[] => [...itens].sort((a, b) =>
  (a.situacao ? PESO[a.situacao] : 3) - (b.situacao ? PESO[b.situacao] : 3) || (a.prazo ?? '9999').localeCompare(b.prazo ?? '9999') || a.titulo.localeCompare(b.titulo, 'pt-BR') || a.id - b.id);
export const nomesDasCategorias = (ids: readonly number[], categorias: readonly Categoria[]): string[] => categorias.filter((c) => ids.includes(c.id)).map((c) => c.nome).sort((a, b) => a.localeCompare(b, 'pt-BR'));
