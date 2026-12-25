'use server';
/** Conteúdos, avaliação e arquivos: Administrador e Produtor do curso. O banco confere o curso. */
import { z } from 'zod';
import { tipoPelosBytes } from '@/lib/dominio/arquivo';
import { Blocos } from '@/lib/dominio/blocos';
import { Id, Titulo, Uuid } from '@/lib/dominio/campos';
import { ErroParaAPessoa, ok } from '@/lib/erros';
import { clienteAdmin } from '@/lib/supabase/admin';
import { agir, type Resposta } from './resposta';

const EDITAM = ['administrador', 'produtor'] as const;

export async function salvarConteudo(entrada: unknown): Promise<Resposta<{ id: number; versao: number }>> {
  return agir([...EDITAM], async ({ db }) => {
    const d = z.object({ curso: Id, id: Id.nullable(), titulo: Titulo, blocos: Blocos, versao: z.number().int().nullable() }).parse(entrada);
    const usados = [...new Set(d.blocos.flatMap((b) => ('arquivo' in b ? [b.arquivo] : [])))];
    if (usados.length) {
      const achados = ok(await db.from('arquivos').select('id').in('id', usados).eq('curso_id', d.curso).eq('uso', 'conteudo').eq('pronto', true)) as { id: string }[];
      if (achados.length !== usados.length) throw new ErroParaAPessoa('Um dos arquivos não terminou de ser enviado. Envie de novo.', 'arquivo');
    }
    return ok(await db.rpc('salvar_conteudo', { p_curso: d.curso, p_id: d.id, p_titulo: d.titulo, p_blocos: d.blocos, p_versao: d.versao })) as { id: number; versao: number };
  });
}
export async function ordenarConteudos(curso: unknown, ids: unknown): Promise<Resposta> {
  return agir([...EDITAM], async ({ db }) => { ok(await db.rpc('ordenar_conteudos', { p_curso: Id.parse(curso), p_ids: z.array(Id).max(1000).parse(ids) })); });
}
export async function excluirConteudo(id: unknown): Promise<Resposta> {
  return agir([...EDITAM], async ({ db }) => { ok(await db.rpc('excluir_conteudo', { p_id: Id.parse(id) })); });
}
export async function salvarAvaliacao(entrada: unknown): Promise<Resposta<{ versao: number }>> {
  return agir([...EDITAM], async ({ db }) => {
    const d = z.object({
      curso: Id, instrucoes: z.string().trim().max(4000), versao: z.number().int().nullable(),
      minima: z.number({ error: 'Escreva a nota mínima, de 1 a 100.' }).gt(0, 'A nota mínima vai de 1 a 100.').max(100, 'A nota mínima vai de 1 a 100.').nullable(), limite: z.string().max(10).nullable(),
      questoes: z.array(z.object({ id: Uuid, enunciado: z.string().trim(), tipo: z.enum(['unica', 'multipla']), pontos: z.number(), alternativas: z.array(z.object({ id: Uuid, texto: z.string().trim(), correta: z.boolean() })) })),
    }).parse(entrada);
    return { versao: ok(await db.rpc('salvar_avaliacao', { p_curso: d.curso, p_instrucoes: d.instrucoes, p_minima: d.minima, p_limite: d.limite, p_questoes: d.questoes, p_versao: d.versao })) as number };
  });
}
export async function excluirAvaliacao(curso: unknown): Promise<Resposta> {
  return agir([...EDITAM], async ({ db }) => { ok(await db.rpc('excluir_avaliacao', { p_curso: Id.parse(curso) })); });
}

/** Passo 1 do envio: registra e devolve um endereço que aceita só este arquivo. O navegador envia direto ao Storage. */
export async function prepararEnvio(entrada: unknown): Promise<Resposta<{ id: string; url: string }>> {
  return agir([...EDITAM], async ({ db }) => {
    const d = z.object({ curso: Id.nullable(), trilha: Id.nullable(), uso: z.enum(['capa', 'conteudo', 'certificado']), mime: z.string().max(100), nome: z.string().trim().min(1).max(500), tamanho: z.number().int().positive('O arquivo está vazio.') }).parse(entrada);
    const r = ok(await db.rpc('registrar_arquivo', { p_curso: d.curso, p_trilha: d.trilha, p_uso: d.uso, p_mime: d.mime, p_nome: d.nome, p_tamanho: d.tamanho })) as { id: string; balde: string; caminho: string };
    const { data, error } = await clienteAdmin().storage.from(r.balde).createSignedUploadUrl(r.caminho);
    if (error) throw Object.assign(new Error('Falha no Storage'), { code: 'assinar_envio' });
    return { id: r.id, url: data.signedUrl };
  }, { semAtualizar: true });
}
/** Passo 2: confere os bytes do que chegou. O que não é o que diz ser sai do Storage. */
export async function confirmarEnvio(id: unknown): Promise<Resposta> {
  return agir([...EDITAM], async ({ db }) => {
    const a = ok(await db.from('arquivos').select('id, tipo, mime, caminho, uso, curso_id, trilha_id, pronto').eq('id', Uuid.parse(id)).single()) as { id: string; tipo: string; mime: string; caminho: string; uso: string; curso_id: number | null; trilha_id: number | null; pronto: boolean };
    const admin = clienteAdmin();
    const balde = admin.storage.from(a.tipo === 'pdf' ? 'documentos' : 'imagens');
    if (!a.pronto) {
      const { data: assinado } = await balde.createSignedUrl(a.caminho, 60);
      const r = assinado && (await fetch(assinado.signedUrl, { headers: { range: 'bytes=0-15' }, cache: 'no-store' }));
      // 206: só os 16 primeiros bytes vieram. Outra resposta traria o arquivo inteiro.
      if (r?.status !== 206) throw new ErroParaAPessoa('O arquivo não chegou inteiro. Envie de novo.', 'envio');
      const tamanho = Number(r.headers.get('content-range')?.split('/')[1] ?? r.headers.get('content-length'));
      const inicio = new Uint8Array(await r.arrayBuffer());
      if (tipoPelosBytes(inicio) !== a.mime || !(tamanho > 0)) {
        await balde.remove([a.caminho]);
        ok(await admin.from('arquivos').delete().eq('id', a.id));
        throw new ErroParaAPessoa('O conteúdo deste arquivo não corresponde ao formato dele. Use JPG, PNG, WebP ou PDF.', 'formato');
      }
      ok(await admin.rpc('confirmar_arquivo', { p_id: a.id, p_tamanho: tamanho }));
    }
    if (a.uso === 'capa') ok(await db.rpc('definir_capa', { p_curso: a.curso_id, p_trilha: a.trilha_id, p_arquivo: a.id }));
  });
}
export async function tirarCapa(entrada: unknown): Promise<Resposta> {
  return agir(['administrador'], async ({ db }) => { const d = z.object({ curso: Id.nullable(), trilha: Id.nullable() }).parse(entrada); ok(await db.rpc('definir_capa', { p_curso: d.curso, p_trilha: d.trilha, p_arquivo: null })); });
}
