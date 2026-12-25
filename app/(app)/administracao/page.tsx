import type { Metadata } from 'next';
import Link from 'next/link';
import { CampoSimples, SelecaoSimples } from '@/components/campos';
import { Filtros } from '@/components/filtros';
import { BotaoLink, Cabecalho } from '@/components/ui';
import { filtrosDe, RELATORIOS } from '@/lib/dominio/relatorios';
import { ok } from '@/lib/erros';
import { porcento } from '@/lib/formatos';
import { lerOpcoes } from '@/lib/opcoes';
import { um, type Parametros } from '@/lib/pagina';
import { exigirPerfil } from '@/lib/sessao';

export const metadata: Metadata = { title: 'Visão geral' };
type Geral = Record<'alunos_ativos' | 'matriculas' | 'conclusoes' | 'atrasos' | 'bloqueados' | 'certificados' | 'nao_iniciados' | 'em_andamento' | 'atrasadas', number> & { taxa_conclusao: number | null; taxa_aprovacao: number | null };
export default async function Pagina({ searchParams }: { searchParams: Promise<Parametros> }) {
  const { db } = await exigirPerfil('administrador');
  const q = await searchParams;
  const f = filtrosDe(RELATORIOS.avaliacoes, Object.fromEntries(Object.entries(q).filter(([k]) => k !== 'aluno').map(([k, v]) => [k, um(v)])));
  const [g, o] = await Promise.all([db.rpc('visao_geral', { f }).then(ok) as Promise<Geral>, lerOpcoes(db)]);
  const com = (tipo: string, mais: Record<string, string> = {}) => { const s = new URLSearchParams({ ...f, ...mais }).toString(); return `/administracao/relatorios/${tipo}${s ? `?${s}` : ''}`; };
  const quadros: [string, string, string, string?][] = [
    ['Matrículas em cursos', g.matriculas.toLocaleString('pt-BR'), com('matriculas')], ['Conclusões', g.conclusoes.toLocaleString('pt-BR'), com('matriculas', { situacao: 'concluido' })], ['Taxa de conclusão', porcento(g.taxa_conclusao), com('cursos'), 'Das matrículas do filtro'],
    ['Em andamento', g.em_andamento.toLocaleString('pt-BR'), com('matriculas', { situacao: 'em_andamento' })], ['Não iniciadas', g.nao_iniciados.toLocaleString('pt-BR'), com('matriculas', { situacao: 'nao_iniciado' })], ['Taxa de aprovação', porcento(g.taxa_aprovacao), com('avaliacoes'), 'De quem fez avaliação com nota mínima'], ['Certificados', g.certificados.toLocaleString('pt-BR'), com('certificados')],
  ];
  const agora: [string, string, string][] = [['Alunos ativos', g.alunos_ativos.toLocaleString('pt-BR'), '/administracao/usuarios?perfil=aluno&situacao=ativo'], ['Atribuições atrasadas', g.atrasos.toLocaleString('pt-BR'), '/administracao/relatorios/prazos?situacao=atrasada'], ['Alunos bloqueados em avaliação', g.bloqueados.toLocaleString('pt-BR'), '/administracao/relatorios/bloqueados']];
  return (<>
    <Cabecalho titulo="Visão geral" sub="Como andam os treinamentos."><BotaoLink icone="grafico" href="/administracao/relatorios">Relatórios</BotaoLink></Cabecalho>
    <section className="pilha" aria-labelledby="agora"><h2 id="agora" className="t-titulo-3">Agora</h2><div className="numeros">{agora.map(([t, n, href]) => <Link key={t} href={href} className="numero"><span className="sec">{t}</span><strong>{n}</strong></Link>)}</div></section>
    <section className="pilha" aria-labelledby="periodo"><h2 id="periodo" className="t-titulo-3">Por período</h2>
      <Filtros acao="/administracao" rotulo="Filtrar"><CampoSimples rotulo="De" name="inicio" type="date" defaultValue={f.inicio} /><CampoSimples rotulo="Até" name="fim" type="date" defaultValue={f.fim} /><SelecaoSimples rotulo="Curso" name="curso" vazio="Todos" opcoes={o.curso} defaultValue={f.curso} /><SelecaoSimples rotulo="Trilha" name="trilha" vazio="Todas" opcoes={o.trilha} defaultValue={f.trilha} /><SelecaoSimples rotulo="Categoria" name="categoria" vazio="Todas" opcoes={o.categoria} defaultValue={f.categoria} /></Filtros>
      <div className="numeros">{quadros.map(([t, n, href, nota]) => <Link key={t} href={href} className="numero"><span className="sec">{t}</span><strong>{n}</strong>{nota && <span className="t-legenda sec">{nota}</span>}</Link>)}</div>
      <p className="sec t-legenda">O período usa a data da matrícula. Na aprovação, a do envio da avaliação, e nos certificados, a da conclusão.</p></section>
  </>);
}
