import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import type { ReactNode } from 'react';
import { CampoSimples, SelecaoSimples } from '@/components/campos';
import { Filtros } from '@/components/filtros';
import { Paginas } from '@/components/paginas';
import { EtiquetaDaJornada, EtiquetaDoCurso, EtiquetaDoPrazo, EtiquetaDoResultado } from '@/components/situacao';
import { Cabecalho, Icone, Migalhas, Vazio } from '@/components/ui';
import { filtrosDe, relatorioDe, valorDe, type Coluna, type Linha } from '@/lib/dominio/relatorios';
import type { Situacao, SituacaoDoCurso } from '@/lib/dominio/situacao';
import { ok } from '@/lib/erros';
import { quando } from '@/lib/formatos';
import { lerOpcoes } from '@/lib/opcoes';
import { paginaDe, um, type Parametros } from '@/lib/pagina';
import { exigirPerfil } from '@/lib/sessao';
import { Conceder } from '@/telas/atribuicoes';

type P = { params: Promise<{ tipo: string }>; searchParams: Promise<Parametros> };
export async function generateMetadata({ params }: P): Promise<Metadata> { return { title: relatorioDe((await params).tipo)?.titulo ?? 'Relatório' }; }
const POR_PAGINA = 50;
function celula(l: Linha, c: Coluna): ReactNode {
  const v = l[c.chave];
  if (v === null || v === undefined) return <span className="sec">sem dado</span>;
  switch (c.formato) {
    case 'jornada': return <EtiquetaDaJornada s={v as Situacao} />;
    case 'curso': return <EtiquetaDoCurso s={v as SituacaoDoCurso} />;
    case 'prazo': return <EtiquetaDoPrazo s={String(v)} />;
    case 'resultado': return <EtiquetaDoResultado r={String(v)} />;
    case 'simnao': return v ? 'Sim' : 'Não';
    case 'numero': return Number(v).toLocaleString('pt-BR');
    case 'percentual': return `${Number(valorDe(l, c, quando)).toLocaleString('pt-BR')}%`;
    default: return String(valorDe(l, c, quando));
  }
}
export default async function Pagina({ params, searchParams }: P) {
  const { db } = await exigirPerfil('administrador');
  const { tipo } = await params;
  const r = relatorioDe(tipo);
  if (!r) notFound();
  const q = await searchParams;
  const f = filtrosDe(r, Object.fromEntries(Object.entries(q).map(([k, v]) => [k, um(v)])));
  const pagina = paginaDe(q.pagina);
  const [resposta, o] = await Promise.all([db.rpc(r.funcao, { f }, { count: 'exact' }).range((pagina - 1) * POR_PAGINA, pagina * POR_PAGINA - 1), lerOpcoes(db)]);
  // Página além do fim: lista vazia, não erro.
  const linhas = resposta.error?.code === 'PGRST103' ? [] : (ok(resposta) as Linha[]);
  const busca = new URLSearchParams(f).toString();
  const base = `/administracao/relatorios/${tipo}`;
  // O detalhe herda os filtros. A situação só passa quando os dois falam da mesma.
  const detalhe = (l: Linha) => { const d = r.detalhe!; const alvo = relatorioDe(d.tipo)!; const herda = Object.fromEntries(Object.entries(f).filter(([k]) => k !== 'situacao' || alvo.situacoes === r.situacoes)); return `/administracao/relatorios/${d.tipo}?${new URLSearchParams({ ...herda, [d.filtro]: String(l[d.campo]) })}`; };
  const bloqueados = tipo === 'bloqueados', certificados = tipo === 'certificados';
  return (<>
    <Migalhas itens={[['/administracao/relatorios', 'Relatórios']]} atual={r.titulo} />
    <Cabecalho titulo={r.titulo} sub={r.sub}>{linhas.length > 0 && <a className="botao botao--secundario" href={`${base}/exportar${busca ? `?${busca}` : ''}`}><Icone nome="baixar" /><span>Exportar CSV</span></a>}</Cabecalho>
    <Filtros key={busca} acao={base} rotulo="Filtrar">
      {r.filtros.includes('inicio') && <><CampoSimples rotulo={`${r.periodo}, de`} name="inicio" type="date" defaultValue={f.inicio} /><CampoSimples rotulo={`${r.periodo}, até`} name="fim" type="date" defaultValue={f.fim} /></>}
      {(['curso', 'trilha', 'categoria', 'aluno'] as const).filter((k) => r.filtros.includes(k)).map((k) => <SelecaoSimples key={k} rotulo={{ curso: 'Curso', trilha: 'Trilha', categoria: 'Categoria', aluno: 'Aluno' }[k]} name={k} vazio={k === 'curso' || k === 'aluno' ? 'Todos' : 'Todas'} opcoes={o[k]} defaultValue={f[k]} />)}
      {r.situacoes && <SelecaoSimples rotulo="Situação" name="situacao" vazio={tipo === 'prazos' ? 'Todas, menos canceladas' : 'Todas'} opcoes={Object.entries(r.situacoes)} defaultValue={f.situacao} />}
    </Filtros>
    {linhas.length ? <div className="cartao tabela-caixa"><table className="tabela responsiva"><thead><tr>{r.colunas.map((c) => <th key={c.chave} scope="col" className={['numero', 'percentual'].includes(c.formato) ? 'dir' : ''}>{c.titulo}</th>)}{bloqueados && <th scope="col"><span className="visualmente-oculto">Ações</span></th>}</tr></thead>
      <tbody>{linhas.map((l) => <tr key={String(l[r.chave]) + String(l.curso_id ?? '')}>{r.colunas.map((c, i) => <td key={c.chave} data-r={c.titulo} className={['numero', 'percentual'].includes(c.formato) ? 'dir' : c.formato === 'texto' ? 'texto' : ''}>{i === 0 && (r.detalhe || certificados) ? <Link className="titulo-link" href={certificados ? `/certificados/${l.id}` : detalhe(l)}>{celula(l, c)}</Link> : <span className="quebra">{celula(l, c)}</span>}</td>)}{bloqueados && <td className="dir"><Conceder matricula={Number(l.matricula_id)} aluno={String(l.aluno)} curso={String(l.curso)} /></td>}</tr>)}</tbody></table></div>
      : <Vazio icone="grafico" titulo={busca ? 'Nada com estes filtros' : bloqueados ? 'Ninguém está bloqueado' : 'Ainda não há dados'}><p className="sec">{busca ? 'Mude os filtros ou limpe a busca.' : 'Os números aparecem conforme os alunos usam o Feed Academy.'}</p>{busca && <Link className="link-texto" href={base}>Limpar filtros</Link>}</Vazio>}
    <Paginas pagina={pagina} porPagina={POR_PAGINA} total={resposta.count ?? 0} href={(n) => `${base}?${new URLSearchParams({ ...f, pagina: String(n) })}`} />
  </>);
}
