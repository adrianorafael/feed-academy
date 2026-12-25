import type { Metadata } from 'next';
import { Capa } from '@/components/cartao-curso';
import { Blocos } from '@/components/conteudo';
import { Indice } from '@/components/indice';
import { EtiquetaDaJornada, PrazoEmAberto } from '@/components/situacao';
import { BotaoLink, Cabecalho, Etiqueta, Faixa, Migalhas, Progresso } from '@/components/ui';
import { lerCategorias, lerConteudo, nomesDosArquivos } from '@/lib/dados';
import { nomesDasCategorias } from '@/lib/dominio/catalogo';
import { hoje, horas, plural, quando } from '@/lib/formatos';
import { lerJornada } from '@/lib/jornada';
import { idDe } from '@/lib/pagina';
import { Matricular, PeDoConteudo, Visita } from '@/telas/estudo';

type P = { params: Promise<{ id: string }> };
export async function generateMetadata({ params }: P): Promise<Metadata> { return { title: (await lerJornada(idDe((await params).id))).curso.titulo }; }

export default async function Pagina({ params }: P) {
  const j = await lerJornada(idDe((await params).id));
  const { curso, item, matricula, indice, avaliacao } = j;
  const base = `/cursos/${curso.id}`;
  const categorias = nomesDasCategorias(item.categorias, await lerCategorias(j.db));
  // Um conteúdo só: sem índice nem divisões, abre aqui mesmo.
  const unico = matricula && indice.length === 1 ? await lerConteudo(j.db, curso.id, indice[0]!.id) : null;
  const falta = avaliacao?.liberada && !avaliacao.feita;
  return (<>
    <Migalhas itens={[['/', 'Catálogo']]} atual={curso.titulo} />
    <Cabecalho titulo={curso.titulo} sub={`${horas(curso.carga_horaria)}${indice.length > 1 ? `, ${plural(indice.length, 'conteúdo', 'conteúdos')}` : ''}${avaliacao ? ', com avaliação final' : ''}`}>
      {j.certificado && <BotaoLink icone="certificado" href={`/certificados/${j.certificado.id}`}>Ver certificado</BotaoLink>}
      {matricula && !unico && (falta ? <BotaoLink tipo="primario" icone="avaliacao" href={`${base}/avaliacao`}>Ir para a avaliação</BotaoLink> : j.continuar && <BotaoLink tipo="primario" icone="video" href={`${base}/conteudos/${j.continuar.id}`}>{matricula.concluida_em ? 'Rever' : matricula.iniciada_em ? 'Continuar' : 'Começar'}</BotaoLink>)}
    </Cabecalho>
    {!item.disponivel && <Faixa tom="informacao" icone="info"><span>Este curso saiu do catálogo. Quem já estava matriculado pode terminar.</span></Faixa>}
    {matricula && item.situacao && <section className="cartao corpo pilha" aria-label="Seu progresso">
      <div className="etiquetas"><EtiquetaDaJornada s={item.situacao} />{item.atribuida && <Etiqueta tom="neutro" icone="pessoa">Atribuído a você</Etiqueta>}{item.prazo && !item.concluida_em && <PrazoEmAberto prazo={item.prazo} hoje={hoje()} />}{item.concluida_em && <span className="sec">Concluído em {quando(item.concluida_em)}{item.fora_do_prazo ? ', fora do prazo' : ''}</span>}</div>
      <Progresso valor={item.percentual} rotulo="Progresso no curso" />
    </section>}
    {unico ? <article className="pagina-de-conteudo" aria-label={unico.titulo}>
      <Visita conteudo={unico.id} />
      {curso.descricao && <p className="linhas sec">{curso.descricao}</p>}
      <Blocos blocos={unico.blocos} nomes={await nomesDosArquivos(j.db, unico.blocos)} />
      <PeDoConteudo id={unico.id} feito={indice[0]!.feito} nav={null} avaliacao={null} />
      {avaliacao && <section className="cartao corpo pilha"><h2 className="t-titulo-3">Avaliação final</h2><p>{avaliacao.feita ? 'Você já cumpriu a avaliação.' : avaliacao.liberada ? 'A avaliação está liberada.' : 'Marque o conteúdo como concluído para liberar a avaliação.'}</p>{(avaliacao.liberada || avaliacao.feita) && <span><BotaoLink tipo={falta ? 'primario' : 'secundario'} icone="avaliacao" href={`${base}/avaliacao`}>{falta ? 'Ir para a avaliação' : 'Ver resultado'}</BotaoLink></span>}</section>}
    </article> : <div className="duas">
      <section className="pilha" aria-label="Sobre o curso">
        {!matricula && <Matricular tipo="curso" id={curso.id} />}
        {(indice.length > 1 || !matricula) && <><h2 className="t-titulo-3">Conteúdos</h2><Indice linhas={indice} base={matricula ? base : null} avaliacao={avaliacao} /></>}
      </section>
      <aside className="pilha"><Capa id={curso.capa_id} tipo="curso" />{curso.descricao && <p className="linhas">{curso.descricao}</p>}{categorias.length > 0 && <div className="etiquetas">{categorias.map((c) => <span key={c} className="chip">{c}</span>)}</div>}</aside>
    </div>}
  </>);
}
