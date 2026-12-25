import type { Metadata } from 'next';
import { BotaoLink, Cabecalho, Migalhas } from '@/components/ui';
import type { Questao } from '@/lib/dominio/avaliacao';
import { ok } from '@/lib/erros';
import { idDe } from '@/lib/pagina';
import { lerProducao } from '@/lib/producao';
import { EditarAvaliacao } from '@/telas/editar-avaliacao';

export const metadata: Metadata = { title: 'Editar avaliação' };
export default async function Pagina({ params }: { params: Promise<{ id: string }> }) {
  const { db, curso, migalha } = await lerProducao(idDe((await params).id));
  const a = ok(await db.from('avaliacoes').select('instrucoes, nota_minima, limite_tentativas, questoes, versao').eq('curso_id', curso.id).maybeSingle()) as { instrucoes: string; nota_minima: number | null; limite_tentativas: number | null; questoes: Questao[]; versao: number } | null;
  return (<>
    <Migalhas itens={[migalha, [`/producao/cursos/${curso.id}`, curso.titulo]]} atual="Avaliação final" />
    <Cabecalho titulo="Avaliação final" sub="Libera quando o aluno conclui todos os conteúdos. Mudar as questões não altera tentativas já enviadas.">{a && <BotaoLink icone="olho" href={`/producao/cursos/${curso.id}/pre-visualizar/avaliacao`}>Pré-visualizar</BotaoLink>}</Cabecalho>
    <EditarAvaliacao curso={curso.id} gravada={a} />
  </>);
}
