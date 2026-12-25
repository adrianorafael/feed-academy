import type { Metadata } from 'next';
import Link from 'next/link';
import { CampoSimples, SelecaoSimples } from '@/components/campos';
import { Capa } from '@/components/cartao-curso';
import { Filtros } from '@/components/filtros';
import { Paginas } from '@/components/paginas';
import { EtiquetaDoCurso } from '@/components/situacao';
import { BotaoLink, Cabecalho, Vazio } from '@/components/ui';
import { lerCategorias, todos } from '@/lib/dados';
import { simples } from '@/lib/dominio/catalogo';
import { SITUACAO_DO_CURSO, type SituacaoDoCurso } from '@/lib/dominio/situacao';
import { horas, plural } from '@/lib/formatos';
import { paginaDe, um, type Parametros } from '@/lib/pagina';
import { exigirPerfil } from '@/lib/sessao';

export const metadata: Metadata = { title: 'Cursos' };
type Linha = { id: number; titulo: string; situacao: SituacaoDoCurso; capa_id: string | null; carga_horaria: number; conteudos: { count: number }[]; curso_produtores: { count: number }[]; curso_categorias: { categoria_id: number }[] };
const POR_PAGINA = 50;
export default async function Pagina({ searchParams }: { searchParams: Promise<Parametros> }) {
  const { db } = await exigirPerfil('administrador');
  const q = await searchParams;
  const f = { busca: um(q.busca), categoria: um(q.categoria), situacao: um(q.situacao) };
  const [tudo, categorias] = await Promise.all([todos<Linha>((a, b) => db.from('cursos').select('id, titulo, situacao, capa_id, carga_horaria, conteudos(count), curso_produtores(count), curso_categorias(categoria_id)').order('titulo').order('id').range(a, b)), lerCategorias(db)]);
  const daCategoria = categorias.filter((c) => [String(c.id), String(c.pai_id)].includes(f.categoria)).map((c) => c.id);
  const achados = tudo.filter((c) => (!f.busca || simples(c.titulo).includes(simples(f.busca))) && (!f.situacao || c.situacao === f.situacao) && (!f.categoria || c.curso_categorias.some((x) => daCategoria.includes(x.categoria_id))));
  const pagina = paginaDe(q.pagina);
  const visiveis = achados.slice((pagina - 1) * POR_PAGINA, pagina * POR_PAGINA);
  return (<>
    <Cabecalho titulo="Cursos" sub="Dados, situação e quem produz cada curso."><BotaoLink tipo="primario" icone="novo" href="/administracao/cursos/novo">Criar curso</BotaoLink></Cabecalho>
    <Filtros acao="/administracao/cursos"><CampoSimples classe="busca" rotulo="Título" name="busca" type="search" maxLength={160} defaultValue={f.busca} /><SelecaoSimples rotulo="Categoria" name="categoria" vazio="Todas" opcoes={categorias.map((c) => [String(c.id), c.pai_id ? `${categorias.find((p) => p.id === c.pai_id)?.nome}: ${c.nome}` : c.nome] as const).sort((a, b) => a[1].localeCompare(b[1], 'pt-BR'))} defaultValue={f.categoria} /><SelecaoSimples rotulo="Situação" name="situacao" vazio="Todas" opcoes={Object.entries(SITUACAO_DO_CURSO)} defaultValue={f.situacao} /></Filtros>
    {visiveis.length ? <div className="cartao"><ul className="lista">{visiveis.map((c) => <li key={c.id} className="linha quebravel"><Capa id={c.capa_id} tipo="curso" mini /><span className="cresce resultado"><Link className="titulo-link" href={`/administracao/cursos/${c.id}`}>{c.titulo}</Link><span className="meta"><span>{plural(c.conteudos[0]?.count ?? 0, 'conteúdo', 'conteúdos')}</span><span>{horas(c.carga_horaria)}</span><span>{plural(c.curso_produtores[0]?.count ?? 0, 'produtor', 'produtores')}</span></span></span><EtiquetaDoCurso s={c.situacao} /><BotaoLink icone="livro" href={`/producao/cursos/${c.id}`}>Conteúdos<span className="visualmente-oculto"> de {c.titulo}</span></BotaoLink></li>)}</ul></div>
      : tudo.length ? <Vazio icone="busca" titulo="Nada com estes filtros"><p className="sec">Mude a busca ou os filtros.</p></Vazio> : <Vazio icone="curso" titulo="Nada criado ainda"><p className="sec">Comece pelo botão acima.</p></Vazio>}
    <Paginas pagina={pagina} porPagina={POR_PAGINA} total={achados.length} href={(n) => `/administracao/cursos?${new URLSearchParams({ ...f, pagina: String(n) })}`} />
  </>);
}
