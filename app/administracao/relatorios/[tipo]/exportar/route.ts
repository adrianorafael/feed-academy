import { BOM, linhaCsv } from '@/lib/dominio/csv';
import { filtrosDe, relatorioDe, valorDe, type Linha } from '@/lib/dominio/relatorios';
import { ok } from '@/lib/erros';
import { hoje, momentoDaPlanilha } from '@/lib/formatos';
import { emPartes } from '@/lib/partes';
import { lerSessao } from '@/lib/sessao';

/** O CSV do mesmo relatório, com os mesmos filtros e todas as linhas. */
export async function GET(request: Request, { params }: { params: Promise<{ tipo: string }> }) {
  const { tipo } = await params;
  const r = relatorioDe(tipo);
  const s = await lerSessao();
  if (!r || !s || s.eu.trocar_senha || !s.eu.perfis.includes('administrador')) return new Response('Relatório não encontrado.', { status: 404 });
  const f = filtrosDe(r, Object.fromEntries(new URL(request.url).searchParams));
  // Lê tudo antes de responder: um erro no meio não vira arquivo cortado que parece completo.
  const linhas = ok(await s.db.rpc('exportar_relatorio', { p_funcao: r.funcao, f })) as Linha[];
  const csv = BOM + linhaCsv(r.colunas.map((c) => c.titulo)) + linhas.map((l) => linhaCsv(r.colunas.map((c) => valorDe(l, c, momentoDaPlanilha)))).join('');
  return new Response(emPartes(new TextEncoder().encode(csv)), { headers: { 'content-type': 'text/csv; charset=utf-8', 'content-disposition': `attachment; filename="feed-academy-${tipo}-${hoje()}.csv"`, 'cache-control': 'private, no-store' } });
}
