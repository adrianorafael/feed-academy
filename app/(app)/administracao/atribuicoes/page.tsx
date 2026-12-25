import type { Metadata } from 'next';
import { SelecaoSimples } from '@/components/campos';
import { Filtros } from '@/components/filtros';
import { Paginas } from '@/components/paginas';
import { BotaoLink, Cabecalho, Vazio } from '@/components/ui';
import { filtrosDe, RELATORIOS } from '@/lib/dominio/relatorios';
import { SITUACAO_DO_PRAZO } from '@/lib/dominio/situacao';
import { ok } from '@/lib/erros';
import { lerOpcoes } from '@/lib/opcoes';
import { paginaDe, um, type Parametros } from '@/lib/pagina';
import { exigirPerfil } from '@/lib/sessao';
import { TabelaDeAtribuicoes, type Atribuicao } from '@/telas/atribuicoes';

export const metadata: Metadata = { title: 'Atribuições' };
const POR_PAGINA = 50;
export default async function Pagina({ searchParams }: { searchParams: Promise<Parametros> }) {
  const { db } = await exigirPerfil('administrador');
  const q = await searchParams;
  const f = filtrosDe(RELATORIOS.prazos, Object.fromEntries(Object.entries(q).map(([k, v]) => [k, um(v)])));
  const pagina = paginaDe(q.pagina);
  const [r, o] = await Promise.all([db.rpc('rel_prazos', { f }, { count: 'exact' }).range((pagina - 1) * POR_PAGINA, pagina * POR_PAGINA - 1), lerOpcoes(db)]);
  const linhas = r.error?.code === 'PGRST103' ? [] : (ok(r) as Atribuicao[]);
  return (<>
    <Cabecalho titulo="Atribuições" sub="Cursos e trilhas exigidos de alguém, com ou sem prazo."><BotaoLink tipo="primario" icone="novo" href="/administracao/atribuicoes/nova">Atribuir</BotaoLink></Cabecalho>
    <Filtros acao="/administracao/atribuicoes" rotulo="Filtrar"><SelecaoSimples rotulo="Aluno" name="aluno" vazio="Todos" opcoes={o.aluno} defaultValue={f.aluno} /><SelecaoSimples rotulo="Curso" name="curso" vazio="Todos" opcoes={o.curso} defaultValue={f.curso} /><SelecaoSimples rotulo="Trilha" name="trilha" vazio="Todas" opcoes={o.trilha} defaultValue={f.trilha} /><SelecaoSimples rotulo="Situação" name="situacao" vazio="Todas, menos canceladas" opcoes={Object.entries(SITUACAO_DO_PRAZO)} defaultValue={f.situacao} /></Filtros>
    {linhas.length ? <TabelaDeAtribuicoes linhas={linhas} /> : <Vazio icone="prazo" titulo={Object.keys(f).length ? 'Nada com estes filtros' : 'Nenhuma atribuição ainda'}><p className="sec">{Object.keys(f).length ? 'Mude os filtros.' : 'Atribua um curso ou uma trilha a quem precisa fazer.'}</p></Vazio>}
    <Paginas pagina={pagina} porPagina={POR_PAGINA} total={r.count ?? 0} href={(n) => `/administracao/atribuicoes?${new URLSearchParams({ ...f, pagina: String(n) })}`} />
  </>);
}
