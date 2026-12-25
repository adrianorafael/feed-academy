import type { Metadata } from 'next';
import Link from 'next/link';
import { Cabecalho, Icone } from '@/components/ui';
import { RELATORIOS } from '@/lib/dominio/relatorios';
import { exigirPerfil } from '@/lib/sessao';

export const metadata: Metadata = { title: 'Relatórios' };
export default async function Pagina() {
  await exigirPerfil('administrador');
  return (<><Cabecalho titulo="Relatórios" sub="Todos têm filtros, detalhe e exportação em CSV." /><div className="cartao"><ul className="lista">{Object.entries(RELATORIOS).map(([t, r]) => <li key={t} className="linha"><Icone nome="grafico" /><span className="cresce resultado"><Link className="titulo-link" href={`/administracao/relatorios/${t}`}>{r.titulo}</Link><span className="sec">{r.sub}</span></span></li>)}</ul></div></>);
}
