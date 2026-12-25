import type { Metadata } from 'next';
import { Cabecalho } from '@/components/ui';
import { trocarMinhaSenha } from '@/lib/acoes/conta';
import { PERFIL } from '@/lib/dominio/situacao';
import { exigirSessao } from '@/lib/sessao';
import { MinhaSenha } from '@/telas/acesso';

export const metadata: Metadata = { title: 'Minha conta' };
export default async function Pagina() {
  const { eu } = await exigirSessao();
  return (<>
    <Cabecalho titulo="Minha conta" sub="Para mudar o nome, o e-mail ou os perfis, fale com um Administrador." />
    <div className="metades">
      <section className="cartao"><header><h2 className="t-titulo-4">Seus dados</h2></header><div className="corpo"><dl className="ficha"><dt>Nome</dt><dd>{eu.nome}</dd><dt>E-mail</dt><dd>{eu.email}</dd><dt>Perfis</dt><dd>{eu.perfis.map((p) => PERFIL[p]).join(', ')}</dd></dl></div></section>
      <section className="cartao"><header><h2 className="t-titulo-4">Trocar a senha</h2></header><div className="corpo"><MinhaSenha acao={trocarMinhaSenha} /></div></section>
    </div>
  </>);
}
