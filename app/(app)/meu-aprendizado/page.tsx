import type { Metadata } from 'next';
import Link from 'next/link';
import { CartaoDoCatalogo } from '@/components/cartao-curso';
import { EtiquetaDaJornada, EtiquetaDoResultado, PrazoEmAberto } from '@/components/situacao';
import { BotaoLink, Cabecalho, Vazio } from '@/components/ui';
import { lerCategorias, lerItens, todos } from '@/lib/dados';
import { nomesDasCategorias, ordenar } from '@/lib/dominio/catalogo';
import { ok } from '@/lib/erros';
import { hoje, nota, quando, quandoHora } from '@/lib/formatos';
import { exigirPerfil } from '@/lib/sessao';

export const metadata: Metadata = { title: 'Meu aprendizado' };
type Tentativa = { id: number; curso_id: number; curso: string; numero: number; enviada_em: string; nota: number; nota_minima: number | null; aprovado: boolean | null };
export default async function Pagina() {
  const { db, eu } = await exigirPerfil('aluno');
  const [itens, categorias, ultimos, tentativas, certificados] = await Promise.all([
    lerItens(db), lerCategorias(db), db.from('matriculas').select('curso_id, ultimo_conteudo_id').eq('aluno_id', eu.id).eq('ativa', true).not('ultimo_conteudo_id', 'is', null).then(ok) as Promise<{ curso_id: number; ultimo_conteudo_id: number }[]>,
    todos<Tentativa>((a, b) => db.rpc('minhas_tentativas').order('enviada_em', { ascending: false }).order('id').range(a, b)),
    db.from('certificados').select('id, curso_titulo, concluido_em').eq('aluno_id', eu.id).order('concluido_em', { ascending: false }).then(ok) as Promise<{ id: string; curso_titulo: string; concluido_em: string }[]>,
  ]);
  const meus = ordenar(itens.filter((i) => i.matriculado));
  const abertos = meus.filter((i) => i.situacao !== 'concluido');
  const andando = abertos.filter((i) => i.iniciada_em), parados = abertos.filter((i) => !i.iniciada_em);
  const prazos = abertos.filter((i) => i.prazo).sort((a, b) => a.prazo!.localeCompare(b.prazo!));
  const feitos = meus.filter((i) => i.situacao === 'concluido').sort((a, b) => b.concluida_em!.localeCompare(a.concluida_em!));
  const onde = (id: number) => ultimos.find((u) => u.curso_id === id)?.ultimo_conteudo_id;
  const dia = hoje();
  const grade = (l: typeof meus) => <ul className="grade">{l.map((i) => { const u = i.tipo === 'curso' ? onde(i.id) : undefined; return <CartaoDoCatalogo key={i.tipo + i.id} i={i} hoje={dia} categorias={nomesDasCategorias(i.categorias, categorias)} {...(u ? { href: `/cursos/${i.id}/conteudos/${u}` } : {})} />; })}</ul>;
  if (!meus.length && !tentativas.length) return (<><Cabecalho titulo="Meu aprendizado" /><Vazio icone="curso" titulo="Você ainda não se matriculou"><p className="sec">Escolha um curso ou uma trilha no catálogo para começar.</p><BotaoLink tipo="primario" href="/">Ver o catálogo</BotaoLink></Vazio></>);
  return (<>
    <Cabecalho titulo="Meu aprendizado" sub="O que você está fazendo, o que tem prazo e o que já concluiu." />
    {prazos.length > 0 && <section className="cartao" aria-labelledby="prazos"><header><h2 id="prazos" className="t-titulo-4">Prazos</h2></header><ul className="lista">{prazos.map((i) => <li key={i.tipo + i.id} className="linha quebravel"><Link className="titulo-link cresce" href={`/${i.tipo}s/${i.id}`}>{i.titulo}</Link><PrazoEmAberto prazo={i.prazo!} hoje={dia} /></li>)}</ul></section>}
    <section className="pilha" aria-labelledby="andando"><h2 id="andando" className="t-titulo-3">Continuar</h2>{andando.length ? grade(andando) : <p className="sec">Nada em andamento agora.</p>}</section>
    {parados.length > 0 && <section className="pilha" aria-labelledby="parados"><h2 id="parados" className="t-titulo-3">Para começar</h2>{grade(parados)}</section>}
    <div className="metades">
      <section className="cartao" aria-labelledby="feitos"><header><h2 id="feitos" className="t-titulo-4">Concluídos</h2></header>{feitos.length ? <ul className="lista">{feitos.map((i) => <li key={i.tipo + i.id} className="linha quebravel"><span className="cresce resultado"><Link className="titulo-link" href={`/${i.tipo}s/${i.id}`}>{i.titulo}</Link><span className="meta"><span>{i.tipo === 'curso' ? 'Curso' : 'Trilha'}</span><span>{quando(i.concluida_em)}</span>{i.fora_do_prazo && <span>Fora do prazo</span>}</span></span><EtiquetaDaJornada s="concluido" /></li>)}</ul> : <p className="corpo sec">Nada concluído ainda.</p>}</section>
      <section className="cartao" aria-labelledby="certificados"><header><h2 id="certificados" className="t-titulo-4">Certificados</h2></header>{certificados.length ? <ul className="lista">{certificados.map((c) => <li key={c.id} className="linha quebravel"><span className="cresce resultado"><Link className="titulo-link" href={`/certificados/${c.id}`}>{c.curso_titulo}</Link><span className="meta"><span>{quando(c.concluido_em)}</span></span></span></li>)}</ul> : <p className="corpo sec">Cursos com avaliação dão certificado quando você os conclui.</p>}</section>
    </div>
    {tentativas.length > 0 && <section className="cartao" aria-labelledby="tentativas"><header><h2 id="tentativas" className="t-titulo-4">Tentativas de avaliação</h2></header><div className="tabela-caixa"><table className="tabela responsiva"><thead><tr><th scope="col">Curso</th><th scope="col">Tentativa</th><th scope="col">Enviada em</th><th scope="col">Nota</th><th scope="col">Resultado</th></tr></thead><tbody>{tentativas.map((t) => <tr key={t.id}><td data-r="Curso">{t.curso}</td><td data-r="Tentativa">{t.numero}</td><td data-r="Enviada em">{quandoHora(t.enviada_em)}</td><td data-r="Nota">{nota(t.nota)}</td><td data-r="Resultado"><EtiquetaDoResultado r={t.aprovado === null ? 'enviada' : t.aprovado ? 'aprovado' : 'reprovado'} /></td></tr>)}</tbody></table></div></section>}
  </>);
}
