import { redirect } from 'next/navigation';
import { CartaoDoCatalogo } from '@/components/cartao-curso';
import { BotaoLink, Cabecalho, Vazio } from '@/components/ui';
import { lerCategorias, lerItens } from '@/lib/dados';
import { filtrar, lerFiltros, nomesDasCategorias, ordenar, type Filtros } from '@/lib/dominio/catalogo';
import { ok } from '@/lib/erros';
import { hoje, plural } from '@/lib/formatos';
import { um, type Parametros } from '@/lib/pagina';
import { exigirSessao, inicioDe } from '@/lib/sessao';
import { FiltrosDoCatalogo } from '@/telas/catalogo';

export default async function Pagina({ searchParams }: { searchParams: Promise<Parametros> }) {
  const { db, eu } = await exigirSessao();
  if (!eu.perfis.includes('aluno')) redirect(inicioDe(eu));
  const f = lerFiltros(Object.fromEntries(Object.entries(await searchParams).map(([k, v]) => [k, um(v)])));
  const [itens, categorias, salvos] = await Promise.all([lerItens(db), lerCategorias(db), db.from('filtros_salvos').select('id, nome, filtros').order('nome').then(ok)]);
  const achados = ordenar(filtrar(itens, f, categorias));
  const dia = hoje();
  return (<>
    <Cabecalho titulo={f.busca ? `Resultados para "${f.busca}"` : 'Catálogo'} sub={plural(achados.length, 'curso ou trilha', 'cursos e trilhas')} />
    <FiltrosDoCatalogo key={JSON.stringify(f)} f={f} categorias={categorias} salvos={((salvos ?? []) as { id: number; nome: string; filtros: unknown }[]).map((s) => ({ id: s.id, nome: s.nome, filtros: lerFiltros(s.filtros) as Filtros }))} />
    {achados.length ? <ul className="grade">{achados.map((i) => <CartaoDoCatalogo key={i.tipo + i.id} i={i} hoje={dia} categorias={nomesDasCategorias(i.categorias, categorias)} />)}</ul>
      : itens.length ? <Vazio icone="busca" titulo="Nada com estes filtros"><p className="sec">Tire um dos filtros ou busque por outra palavra.</p><BotaoLink href="/">Ver tudo</BotaoLink></Vazio>
        : <Vazio icone="curso" titulo="Ainda não há cursos publicados"><p className="sec">Quando houver, eles aparecem aqui.</p></Vazio>}
  </>);
}
