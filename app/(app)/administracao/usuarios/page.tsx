import type { Metadata } from 'next';
import { CampoSimples, SelecaoSimples } from '@/components/campos';
import { Filtros } from '@/components/filtros';
import { Paginas } from '@/components/paginas';
import { Vazio } from '@/components/ui';
import { todos } from '@/lib/dados';
import { simples } from '@/lib/dominio/catalogo';
import { PERFIL } from '@/lib/dominio/situacao';
import { paginaDe, um, type Parametros } from '@/lib/pagina';
import { exigirPerfil } from '@/lib/sessao';
import { NovoUsuario, TabelaDeUsuarios, type Usuario } from '@/telas/usuarios';

export const metadata: Metadata = { title: 'Usuários' };
const POR_PAGINA = 50;
export default async function Pagina({ searchParams }: { searchParams: Promise<Parametros> }) {
  const { db, eu } = await exigirPerfil('administrador');
  const q = await searchParams;
  const f = { busca: um(q.busca), perfil: um(q.perfil), situacao: um(q.situacao) };
  const tudo = (await todos<Omit<Usuario, 'perfis'> & { papeis_usuario: { perfil: string }[] }>((a, b) => db.from('perfis').select('id, nome, email, ativo, trocar_senha, papeis_usuario(perfil)').order('nome').order('id').range(a, b))).map(({ papeis_usuario, ...u }) => ({ ...u, perfis: papeis_usuario.map((p) => p.perfil).sort() }));
  const achados = tudo.filter((u) => (!f.busca || simples(`${u.nome} ${u.email}`).includes(simples(f.busca))) && (!f.perfil || u.perfis.includes(f.perfil)) && (!f.situacao || u.ativo === (f.situacao === 'ativo')));
  const pagina = paginaDe(q.pagina);
  const visiveis = achados.slice((pagina - 1) * POR_PAGINA, pagina * POR_PAGINA);
  return (<>
    <NovoUsuario />
    <Filtros acao="/administracao/usuarios"><CampoSimples classe="busca" rotulo="Nome ou e-mail" name="busca" type="search" maxLength={120} defaultValue={f.busca} /><SelecaoSimples rotulo="Perfil" name="perfil" vazio="Todos" opcoes={Object.entries(PERFIL)} defaultValue={f.perfil} /><SelecaoSimples rotulo="Situação" name="situacao" vazio="Todas" opcoes={[['ativo', 'Ativos'], ['desativado', 'Desativados']]} defaultValue={f.situacao} /></Filtros>
    {visiveis.length ? <TabelaDeUsuarios usuarios={visiveis} eu={eu.id} /> : <Vazio icone="pessoas" titulo="Ninguém com estes filtros"><p className="sec">Mude a busca ou os filtros.</p></Vazio>}
    <Paginas pagina={pagina} porPagina={POR_PAGINA} total={achados.length} href={(n) => `/administracao/usuarios?${new URLSearchParams({ ...f, pagina: String(n) })}`} />
  </>);
}
