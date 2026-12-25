import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { Cabecalho, Faixa, Migalhas } from '@/components/ui';
import { lerCurso } from '@/lib/dados';
import { Layout } from '@/lib/dominio/certificado';
import { ok } from '@/lib/erros';
import { idDe } from '@/lib/pagina';
import { exigirPerfil } from '@/lib/sessao';
import { EditarCertificado } from '@/telas/editar-certificado';

export const metadata: Metadata = { title: 'Certificado do curso' };
export default async function Pagina({ params }: { params: Promise<{ id: string }> }) {
  const { db } = await exigirPerfil('administrador');
  const id = idDe((await params).id);
  const [curso, layout, avaliacao] = await Promise.all([lerCurso(db, id), db.rpc('layout_do_curso', { p_curso: id }).then(ok), db.from('avaliacoes').select('curso_id').eq('curso_id', id).maybeSingle().then(ok)]);
  if (!curso) notFound();
  return (<>
    <Migalhas itens={[['/administracao/cursos', 'Cursos'], [`/administracao/cursos/${id}`, curso.titulo]]} atual="Certificado" />
    <Cabecalho titulo="Certificado" sub="Emitido na hora em que o aluno conclui o curso. Mudanças valem só para os próximos." />
    {!avaliacao && <Faixa tom="alerta" icone="atencao"><span>Este curso não tem avaliação, por isso ainda não emite certificado.</span></Faixa>}
    <EditarCertificado curso={id} inicial={Layout.parse(layout)} />
  </>);
}
