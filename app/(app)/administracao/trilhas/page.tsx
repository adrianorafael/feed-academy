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
import { plural } from '@/lib/formatos';
import { paginaDe, um, type Parametros } from '@/lib/pagina';
import { exigirPerfil } from '@/lib/sessao';

export const metadata: Metadata = { title: 'Trilhas' };
type Linha = { id: number; titulo: string; situacao: SituacaoDoCurso; capa_id: string | null; trilha_cursos: { count: number }[]; trilha_categorias: { categoria_id: number }[] };
const POR_PAGINA = 50;
export default async function Pagina({ searchParams }: { searchParams: Promise<Parametros> }) {
  const { db } = await exigirPerfil('administrador');
  const q = await searchParams;
  const f = { busca: um(q.busca), categoria: um(q.categoria), situacao: um(q.situacao) };
  const [tudo, categorias] = await Promise.all([todos<Linha>((a, b) => db.from('trilhas').select('id, titulo, situacao, capa_id, trilha_cursos(count), trilha_categorias(categoria_id)').order('titulo').order('id').range(a, b)), lerCategorias(db)]);
  const daCategoria = categorias.filter((c) => [String(c.id), String(c.pai_id)].includes(f.categoria)).map((c) => c.id);
  const achados = tudo.filter((c) => (!f.busca || simples(c.titulo).includes(simples(f.busca))) && (!f.situacao || c.situacao === f.situacao) && (!f.categoria || c.trilha_categorias.some((x) => daCategoria.includes(x.categoria_id))));
  const pagina = paginaDe(q.pagina);
  const visiveis = achados.slice((pagina - 1) * POR_PAGINA, pagina * POR_PAGINA);
  return (<>
    <Cabecalho titulo="Trilhas" sub="Cursos em sequência, com um só progresso."><BotaoLink tipo="primario" icone="novo" href="/administracao/trilhas/nova">Criar trilha</BotaoLink></Cabecalho>
    <Filtros acao="/administracao/trilhas"><CampoSimples classe="busca" rotulo="Título" name="busca" type="search" maxLength={160} defaultValue={f.busca} /><SelecaoSimples rotulo="Categoria" name="categoria" vazio="Todas" opcoes={categorias.map((c) => [String(c.id), c.pai_id ? `${categorias.find((p) => p.id === c.pai_id)?.nome}: ${c.nome}` : c.nome] as const).sort((a, b) => a[1].localeCompare(b[1], 'pt-BR'))} defaultValue={f.categoria} /><SelecaoSimples rotulo="Situação" name="situacao" vazio="Todas" opcoes={Object.entries(SITUACAO_DO_CURSO)} defaultValue={f.situacao} /></Filtros>
    {visiveis.length ? <div className="cartao"><ul className="lista">{visiveis.map((c) => <li key={c.id} className="linha quebravel"><Capa id={c.capa_id} tipo="trilha" mini /><span className="cresce resultado"><Link className="titulo-link" href={`/administracao/trilhas/${c.id}`}>{c.titulo}</Link><span className="meta"><span>{plural(c.trilha_cursos[0]?.count ?? 0, 'curso', 'cursos')}</span></span></span><EtiquetaDoCurso s={c.situacao} /></li>)}</ul></div>
      : tudo.length ? <Vazio icone="busca" titulo="Nada com estes filtros"><p className="sec">Mude a busca ou os filtros.</p></Vazio> : <Vazio icone="trilha" titulo="Nada criado ainda"><p className="sec">Comece pelo botão acima.</p></Vazio>}
    <Paginas pagina={pagina} porPagina={POR_PAGINA} total={achados.length} href={(n) => `/administracao/trilhas?${new URLSearchParams({ ...f, pagina: String(n) })}`} />
  </>);
}
