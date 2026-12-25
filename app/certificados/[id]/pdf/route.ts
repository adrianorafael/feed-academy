import { gerarCertificado } from '@/lib/certificado/gerar';
import { Layout } from '@/lib/dominio/certificado';
import { ok } from '@/lib/erros';
import { horas, quando } from '@/lib/formatos';
import { ehUuid } from '@/lib/pagina';
import { lerSessao } from '@/lib/sessao';
import { emPartes } from '@/lib/partes';

/** Sempre da cópia guardada na emissão: mudar o curso ou o layout depois não muda o que foi emitido. */
export async function GET(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const s = ehUuid(id) ? await lerSessao() : null;
  const c = s && !s.eu.trocar_senha ? ok(await s.db.from('certificados').select('codigo, aluno_nome, curso_id, curso_titulo, carga_horaria, concluido_em, layout').eq('id', id).maybeSingle()) as { codigo: string; aluno_nome: string; curso_id: number; curso_titulo: string; carga_horaria: number; concluido_em: string; layout: unknown } | null : null;
  if (!c) return new Response('Certificado não encontrado.', { status: 404 });
  const pdf = await gerarCertificado(Layout.parse(c.layout), { aluno: c.aluno_nome, curso: c.curso_titulo, carga_horaria: horas(c.carga_horaria), data: quando(c.concluido_em), codigo: c.codigo }, c.curso_id);
  const baixar = new URL(request.url).searchParams.has('baixar');
  return new Response(emPartes(pdf), { headers: { 'content-type': 'application/pdf', 'cache-control': 'private, no-store', 'content-disposition': `${baixar ? 'attachment' : 'inline'}; filename="certificado-${c.codigo.slice(0, 8)}.pdf"` } });
}
