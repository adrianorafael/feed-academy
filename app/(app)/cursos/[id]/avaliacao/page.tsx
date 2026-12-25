import type { Metadata } from 'next';
import { notFound, redirect } from 'next/navigation';
import { Cabecalho, Migalhas } from '@/components/ui';
import type { QuestaoAberta } from '@/lib/dominio/avaliacao';
import { ok } from '@/lib/erros';
import { lerJornada } from '@/lib/jornada';
import { idDe } from '@/lib/pagina';
import { Avaliacao } from '@/telas/avaliacao';

export const metadata: Metadata = { title: 'Avaliação final' };
export default async function Pagina({ params }: { params: Promise<{ id: string }> }) {
  const j = await lerJornada(idDe((await params).id));
  if (!j.matricula) redirect(`/cursos/${j.curso.id}`);
  if (!j.estado) notFound();
  const prova = ok(await j.db.rpc('questoes_para_responder', { p_curso: j.curso.id })) as { versao: number; questoes: QuestaoAberta[] } | null;
  return (<>
    <Migalhas itens={[['/', 'Catálogo'], [`/cursos/${j.curso.id}`, j.curso.titulo]]} atual="Avaliação final" />
    <Cabecalho titulo="Avaliação final" sub={j.curso.titulo} />
    <Avaliacao curso={j.curso.id} estado={j.estado} prova={prova} />
  </>);
}
