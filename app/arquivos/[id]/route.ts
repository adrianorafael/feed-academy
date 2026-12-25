import { ehUuid } from '@/lib/pagina';
import { lerSessao } from '@/lib/sessao';
import { clienteAdmin } from '@/lib/supabase/admin';

const NAO_ACHEI = () => new Response('Arquivo não encontrado.', { status: 404, headers: { 'cache-control': 'private, no-store' } });
/** A RLS decide quem lê a linha; só então sai um endereço assinado, que vence em dois minutos. */
export async function GET(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const s = ehUuid(id) ? await lerSessao() : null;
  if (!s || s.eu.trocar_senha) return NAO_ACHEI();
  const { data: a } = await s.db.from('arquivos').select('nome, tipo, caminho').eq('id', id).eq('pronto', true).maybeSingle<{ nome: string; tipo: string; caminho: string }>();
  if (!a) return NAO_ACHEI();
  const baixar = new URL(request.url).searchParams.has('baixar');
  const { data } = await clienteAdmin().storage.from(a.tipo === 'pdf' ? 'documentos' : 'imagens').createSignedUrl(a.caminho, 120, baixar ? { download: a.nome } : {});
  if (!data) return NAO_ACHEI();
  return new Response(null, { status: 307, headers: { location: data.signedUrl, 'cache-control': 'private, max-age=60' } });
}
