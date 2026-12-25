import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { Cabecalho, Migalhas } from '@/components/ui';
import { lerCategorias, todos } from '@/lib/dados';
import type { SituacaoDoCurso } from '@/lib/dominio/situacao';
import { ok } from '@/lib/erros';
import { idDe } from '@/lib/pagina';
import { exigirPerfil } from '@/lib/sessao';
import { EditarTrilha } from '@/telas/editar-curso';

export const metadata: Metadata = { title: 'Dados da trilha' };
type Trilha = { id: number; titulo: string; descricao: string; situacao: SituacaoDoCurso; capa_id: string | null; trilha_categorias: { categoria_id: number }[]; trilha_cursos: { curso_id: number; ordem: number }[] };
export default async function Pagina({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { db } = await exigirPerfil('administrador');
  const [categorias, cursos, t] = await Promise.all([
    lerCategorias(db), todos<{ id: number; titulo: string; situacao: SituacaoDoCurso }>((a, b) => db.from('cursos').select('id, titulo, situacao').order('titulo').order('id').range(a, b)),
    id === 'nova' ? null : db.from('trilhas').select('id, titulo, descricao, situacao, capa_id, trilha_categorias(categoria_id), trilha_cursos(curso_id, ordem)').eq('id', idDe(id)).maybeSingle().then(ok) as Promise<Trilha | null>,
  ]);
  if (id !== 'nova' && !t) notFound();
  return (<>
    <Migalhas itens={[['/administracao/trilhas', 'Trilhas']]} atual={t?.titulo ?? 'Nova trilha'} />
    <Cabecalho titulo={t?.titulo ?? 'Nova trilha'} sub="Dados e cursos da trilha." />
    <EditarTrilha key={id} categorias={categorias} cursos={cursos} trilha={t && { id: t.id, titulo: t.titulo, descricao: t.descricao, situacao: t.situacao, capa_id: t.capa_id, categorias: t.trilha_categorias.map((x) => x.categoria_id), cursos: [...t.trilha_cursos].sort((a, b) => a.ordem - b.ordem).map((x) => x.curso_id) }} />
  </>);
}
