import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { Blocos } from '@/components/conteudo';
import { BotaoLink, Faixa, Icone, Migalhas } from '@/components/ui';
import { lerConteudo, nomesDosArquivos, todos } from '@/lib/dados';
import { semGabarito, type Questao } from '@/lib/dominio/avaliacao';
import { ok } from '@/lib/erros';
import { nota } from '@/lib/formatos';
import { idDe } from '@/lib/pagina';
import { lerProducao } from '@/lib/producao';
import { PreviaDaAvaliacao } from '@/telas/previa-da-avaliacao';

export const metadata: Metadata = { title: 'Pré-visualizar' };
/** O curso como o Aluno vê, sem matrícula e sem gravar nada. */
export default async function Pagina({ params }: { params: Promise<{ id: string; parte?: string[] }> }) {
  const p = await params;
  const { db, curso, migalha } = await lerProducao(idDe(p.id));
  if ((p.parte?.length ?? 0) > 1) notFound();
  const base = `/producao/cursos/${curso.id}`;
  const [linhas, a] = await Promise.all([
    todos<{ id: number; titulo: string }>((x, y) => db.from('conteudos').select('id, titulo').eq('curso_id', curso.id).order('ordem').range(x, y)),
    db.from('avaliacoes').select('instrucoes, nota_minima, questoes').eq('curso_id', curso.id).maybeSingle().then(ok) as Promise<{ instrucoes: string; nota_minima: number | null; questoes: Questao[] } | null>,
  ]);
  const parte = p.parte?.[0];
  const naAvaliacao = parte === 'avaliacao';
  if (naAvaliacao && !a) notFound();
  const id = naAvaliacao ? null : parte ? idDe(parte) : linhas[0]?.id;
  const c = id ? await lerConteudo(db, curso.id, id) : null;
  if (!naAvaliacao && !c) notFound();
  return (<>
    <Migalhas itens={[migalha, [base, curso.titulo]]} atual="Pré-visualizar" />
    <Faixa tom="informacao" icone="olho"><span>Você está vendo o curso como o Aluno. Nada aqui é gravado.</span><BotaoLink icone="editar" href={naAvaliacao ? `${base}/avaliacao` : `${base}/conteudos/${c!.id}`}>Editar</BotaoLink></Faixa>
    <div className={linhas.length > 1 || a ? 'estudo' : ''}>
      <article className="pagina-de-conteudo order-first lg:order-last">
        {c ? <><h1 className="t-titulo-2" tabIndex={-1}>{c.titulo}</h1><Blocos blocos={c.blocos} nomes={await nomesDosArquivos(db, c.blocos)} /></>
          : <><h1 className="t-titulo-2" tabIndex={-1}>Avaliação final</h1>{a!.instrucoes && <p className="linhas">{a!.instrucoes}</p>}<p className="sec">{a!.nota_minima === null ? 'Sem nota mínima.' : `Nota mínima: ${nota(a!.nota_minima)}.`}</p><PreviaDaAvaliacao questoes={a!.questoes.map(semGabarito)} /></>}
      </article>
      {(linhas.length > 1 || a) && <nav className="cartao indice" aria-label="Índice do curso"><ol>{linhas.map((l, i) => <li key={l.id}><Link href={`${base}/pre-visualizar/${l.id}`} aria-current={l.id === c?.id ? 'page' : undefined}><Icone nome="livro" tamanho={16} /><span className="min-w-0 quebra">{i + 1}. {l.titulo}</span></Link></li>)}{a && <li><Link href={`${base}/pre-visualizar/avaliacao`} aria-current={naAvaliacao ? 'page' : undefined}><Icone nome="avaliacao" tamanho={16} />Avaliação final</Link></li>}</ol></nav>}
    </div>
  </>);
}
