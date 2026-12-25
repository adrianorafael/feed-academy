import type { Metadata } from 'next';
import { EtiquetaDoCurso } from '@/components/situacao';
import { BotaoLink, Cabecalho, Migalhas } from '@/components/ui';
import { todos } from '@/lib/dados';
import { ok } from '@/lib/erros';
import { nota, plural } from '@/lib/formatos';
import { idDe } from '@/lib/pagina';
import { lerProducao } from '@/lib/producao';
import { ListaDeConteudos } from '@/telas/conteudos';

export const metadata: Metadata = { title: 'Conteúdos do curso' };
export default async function Pagina({ params }: { params: Promise<{ id: string }> }) {
  const { db, admin, curso, migalha } = await lerProducao(idDe((await params).id));
  const base = `/producao/cursos/${curso.id}`;
  const [linhas, a] = await Promise.all([
    todos<{ id: number; titulo: string; ordem: number }>((x, y) => db.from('conteudos').select('id, titulo, ordem').eq('curso_id', curso.id).order('ordem').range(x, y)),
    db.from('avaliacoes').select('nota_minima, limite_tentativas, questoes').eq('curso_id', curso.id).maybeSingle().then(ok) as Promise<{ nota_minima: number | null; limite_tentativas: number | null; questoes: unknown[] } | null>,
  ]);
  return (<>
    <Migalhas itens={[migalha]} atual={curso.titulo} />
    <Cabecalho titulo={curso.titulo} sub="Conteúdos e avaliação do curso.">
      <EtiquetaDoCurso s={curso.situacao} />{admin && <BotaoLink icone="editar" href={`/administracao/cursos/${curso.id}`}>Dados do curso</BotaoLink>}{linhas.length > 0 && <BotaoLink icone="olho" href={`${base}/pre-visualizar`}>Ver como Aluno</BotaoLink>}
    </Cabecalho>
    <div className="duas">
      <section className="pilha"><div className="topo"><h2 className="t-titulo-3">Conteúdos</h2>{linhas.length > 0 && <BotaoLink tipo="primario" icone="novo" href={`${base}/conteudos/novo`}>Criar conteúdo</BotaoLink>}</div><ListaDeConteudos curso={curso.id} linhas={linhas} publicado={curso.situacao === 'publicado'} /></section>
      <section className="cartao"><header><h2 className="t-titulo-4">Avaliação final</h2></header><div className="corpo pilha">
        {a ? <dl className="ficha"><dt>Questões</dt><dd>{plural(a.questoes.length, 'questão', 'questões')}</dd><dt>Nota mínima</dt><dd>{a.nota_minima === null ? 'Não há' : nota(a.nota_minima)}</dd>{a.nota_minima !== null && <><dt>Tentativas</dt><dd>{a.limite_tentativas ?? 'Ilimitadas'}</dd></>}</dl> : <p className="sec">O curso não tem avaliação. Sem ela, não há certificado.</p>}
        <span><BotaoLink icone={a ? 'editar' : 'novo'} href={`${base}/avaliacao`}>{a ? 'Editar avaliação' : 'Criar avaliação'}</BotaoLink></span></div></section>
    </div>
  </>);
}
