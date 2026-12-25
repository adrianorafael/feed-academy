import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { sair, trocarSenhaProvisoria } from '@/lib/acoes/conta';
import { exigirSessao } from '@/lib/sessao';
import { CriarSenha } from '@/telas/acesso';

export const metadata: Metadata = { title: 'Criar senha' };
export default async function Pagina() {
  const { eu } = await exigirSessao({ comSenhaProvisoria: true });
  if (!eu.trocar_senha) redirect('/minha-conta');
  return <CriarSenha acao={trocarSenhaProvisoria} sair={sair} />;
}
