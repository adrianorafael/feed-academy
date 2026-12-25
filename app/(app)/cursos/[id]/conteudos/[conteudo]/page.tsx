import type { Metadata } from 'next';
import { notFound, redirect } from 'next/navigation';
import { Blocos } from '@/components/conteudo';
import { Indice } from '@/components/indice';
import { Migalhas, Progresso } from '@/components/ui';
import { lerConteudo, nomesDosArquivos } from '@/lib/dados';
import { lerJornada } from '@/lib/jornada';
import { idDe } from '@/lib/pagina';
import { PeDoConteudo, Visita } from '@/telas/estudo';

type P = { params: Promise<{ id: string; conteudo: string }> };
export async function generateMetadata({ params }: P): Promise<Metadata> { const p = await params; const j = await lerJornada(idDe(p.id)); return { title: j.indice.find((l) => String(l.id) === p.conteudo)?.titulo ?? j.curso.titulo }; }

export default async function Pagina({ params }: P) {
  const p = await params;
  const j = await lerJornada(idDe(p.id));
  const base = `/cursos/${j.curso.id}`;
  if (!j.matricula || j.indice.length === 1) redirect(base);
  const c = await lerConteudo(j.db, j.curso.id, idDe(p.conteudo));
  if (!c) notFound();
  const i = j.indice.findIndex((l) => l.id === c.id);
  const link = (n: number) => (j.indice[n] ? `${base}/conteudos/${j.indice[n].id}` : null);
  const avaliar = j.avaliacao && !j.avaliacao.feita ? `${base}/avaliacao` : null;
  return (<>
    <Migalhas itens={[['/', 'Catálogo'], [base, j.curso.titulo]]} atual={c.titulo} />
    <div className="estudo">
      <article className="pagina-de-conteudo order-first lg:order-last" key={c.id}>
        <Visita conteudo={c.id} />
        <div className="pilha-p"><p className="sec">Conteúdo {i + 1} de {j.indice.length}</p><h1 className="t-titulo-2" tabIndex={-1}>{c.titulo}</h1></div>
        <Blocos blocos={c.blocos} nomes={await nomesDosArquivos(j.db, c.blocos)} />
        <PeDoConteudo id={c.id} feito={j.indice[i]!.feito} nav={{ anterior: link(i - 1), proxima: link(i + 1) ?? (j.avaliacao?.liberada ? avaliar : null), curso: base }} avaliacao={avaliar} />
      </article>
      <div className="pilha"><Progresso valor={j.item.percentual} rotulo="Progresso no curso" /><Indice linhas={j.indice} base={base} atual={c.id} avaliacao={j.avaliacao} /></div>
    </div>
  </>);
}
