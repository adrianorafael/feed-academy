import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { Capa } from '@/components/cartao-curso';
import { EtiquetaDaJornada, PrazoEmAberto } from '@/components/situacao';
import { Cabecalho, Etiqueta, Faixa, Migalhas, Progresso } from '@/components/ui';
import { lerCategorias, lerItens } from '@/lib/dados';
import { nomesDasCategorias } from '@/lib/dominio/catalogo';
import { ok } from '@/lib/erros';
import { hoje, horas, plural, quando } from '@/lib/formatos';
import { idDe } from '@/lib/pagina';
import { exigirPerfil } from '@/lib/sessao';
import { Matricular } from '@/telas/estudo';

export const metadata: Metadata = { title: 'Trilha' };
export default async function Pagina({ params }: { params: Promise<{ id: string }> }) {
  const id = idDe((await params).id);
  const { db } = await exigirPerfil('aluno');
  const [itens, categorias, vinculos] = await Promise.all([lerItens(db), lerCategorias(db), db.from('trilha_cursos').select('curso_id, ordem').eq('trilha_id', id).order('ordem').then(ok)]);
  const t = itens.find((i) => i.tipo === 'trilha' && i.id === id);
  if (!t) notFound();
  // Curso fora do ar que a pessoa não cursou não aparece: não é exigido dela.
  const cursos = ((vinculos ?? []) as { curso_id: number }[]).flatMap((v) => itens.find((i) => i.tipo === 'curso' && i.id === v.curso_id) ?? []);
  const nomes = nomesDasCategorias(t.categorias, categorias);
  return (<>
    <Migalhas itens={[['/', 'Catálogo']]} atual={t.titulo} />
    <Cabecalho titulo={t.titulo} sub={`Trilha com ${plural(cursos.length, 'curso', 'cursos')}, ${horas(cursos.reduce((n, c) => n + c.carga_horaria, 0))}`} />
    {!t.disponivel && <Faixa tom="informacao" icone="info"><span>Esta trilha saiu do catálogo. Quem já estava matriculado pode terminar.</span></Faixa>}
    {t.matriculado && t.situacao && <section className="cartao corpo pilha" aria-label="Seu progresso">
      <div className="etiquetas"><EtiquetaDaJornada s={t.situacao} />{t.atribuida && <Etiqueta tom="neutro" icone="pessoa">Atribuída a você</Etiqueta>}{t.prazo && !t.concluida_em && <PrazoEmAberto prazo={t.prazo} hoje={hoje()} />}{t.concluida_em && <span className="sec">Concluída em {quando(t.concluida_em)}{t.fora_do_prazo ? ', fora do prazo' : ''}</span>}</div>
      <Progresso valor={t.percentual} rotulo="Progresso na trilha" /></section>}
    <div className="duas">
      <section className="pilha">
        {!t.matriculado && <><Matricular tipo="trilha" id={t.id} /><p className="sec">A matrícula vale para todos os cursos da trilha. O que você já concluiu conta.</p></>}
        <h2 className="t-titulo-3">Cursos</h2>
        <div className="cartao"><ol className="lista">{cursos.map((c, i) => <li key={c.id} className="linha quebravel"><span className="cresce resultado"><Link className="titulo-link" href={`/cursos/${c.id}`}>{i + 1}. {c.titulo}</Link><span className="meta"><span>{horas(c.carga_horaria)}</span>{c.situacao && <span>{c.percentual}%</span>}</span></span>{c.situacao && <EtiquetaDaJornada s={c.situacao} />}</li>)}</ol></div>
      </section>
      <aside className="pilha"><Capa id={t.capa_id} tipo="trilha" />{t.descricao && <p className="linhas">{t.descricao}</p>}{nomes.length > 0 && <div className="etiquetas">{nomes.map((c) => <span key={c} className="chip">{c}</span>)}</div>}</aside>
    </div>
  </>);
}
