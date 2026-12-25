import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { Cabecalho, Migalhas } from '@/components/ui';
import { lerConteudo, nomesDosArquivos } from '@/lib/dados';
import { idDe } from '@/lib/pagina';
import { lerProducao } from '@/lib/producao';
import { EditarConteudo } from '@/telas/conteudos';

export const metadata: Metadata = { title: 'Editar conteúdo' };
export default async function Pagina({ params }: { params: Promise<{ id: string; conteudo: string }> }) {
  const p = await params;
  const { db, curso, migalha } = await lerProducao(idDe(p.id));
  const c = p.conteudo === 'novo' ? null : await lerConteudo(db, curso.id, idDe(p.conteudo));
  if (!c && p.conteudo !== 'novo') notFound();
  return (<>
    <Migalhas itens={[migalha, [`/producao/cursos/${curso.id}`, curso.titulo]]} atual={c?.titulo ?? 'Novo conteúdo'} />
    <Cabecalho titulo={c ? 'Editar conteúdo' : 'Novo conteúdo'} sub="Uma página combina texto, vídeo, imagem e PDF, na ordem que você quiser." />
    <EditarConteudo key={c?.id ?? 'novo'} curso={curso.id} conteudo={c} nomes={c ? await nomesDosArquivos(db, c.blocos) : {}} />
  </>);
}
