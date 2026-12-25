import type { Metadata } from 'next';
import Link from 'next/link';
import { Capa } from '@/components/cartao-curso';
import { EtiquetaDoCurso } from '@/components/situacao';
import { BotaoLink, Cabecalho, Vazio } from '@/components/ui';
import { todos } from '@/lib/dados';
import type { SituacaoDoCurso } from '@/lib/dominio/situacao';
import { ok } from '@/lib/erros';
import { plural } from '@/lib/formatos';
import { exigirPerfil } from '@/lib/sessao';

export const metadata: Metadata = { title: 'Produção' };
type Curso = { id: number; titulo: string; situacao: SituacaoDoCurso; capa_id: string | null; conteudos: { count: number }[]; avaliacoes: { versao: number } | null };
export default async function Pagina() {
  const { db, eu } = await exigirPerfil('produtor');
  const meus = (ok(await db.from('curso_produtores').select('curso_id').eq('usuario_id', eu.id)) as { curso_id: number }[]).map((c) => c.curso_id);
  const cursos = meus.length ? await todos<Curso>((a, b) => db.from('cursos').select('id, titulo, situacao, capa_id, conteudos(count), avaliacoes(versao)').in('id', meus).order('titulo').order('id').range(a, b)) : [];
  return (<>
    <Cabecalho titulo="Produção" sub="Os cursos em que você cuida dos conteúdos e da avaliação." />
    {cursos.length ? <div className="cartao"><ul className="lista">{cursos.map((c) => <li key={c.id} className="linha quebravel"><Capa id={c.capa_id} tipo="curso" mini /><span className="cresce resultado"><Link className="titulo-link" href={`/producao/cursos/${c.id}`}>{c.titulo}</Link><span className="meta"><span>{plural(c.conteudos[0]?.count ?? 0, 'conteúdo', 'conteúdos')}</span><span>{c.avaliacoes ? 'Com avaliação' : 'Sem avaliação'}</span></span></span><EtiquetaDoCurso s={c.situacao} /><BotaoLink icone="editar" href={`/producao/cursos/${c.id}`}>Editar</BotaoLink></li>)}</ul></div>
      : <Vazio icone="editar" titulo="Nenhum curso atribuído a você"><p className="sec">Um Administrador precisa colocar você como Produtor de um curso.</p></Vazio>}
  </>);
}
