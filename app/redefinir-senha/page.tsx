import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { redefinirSenha } from '@/lib/acoes/conta';
import { um, type Parametros } from '@/lib/pagina';
import { CriarSenha } from '@/telas/acesso';

// O código está no endereço: não pode vazar para outro site.
export const metadata: Metadata = { title: 'Criar senha', referrer: 'no-referrer' };
export default async function Pagina({ searchParams }: { searchParams: Promise<Parametros> }) {
  const codigo = um((await searchParams).codigo);
  if (!codigo) redirect('/recuperar-acesso');
  return <CriarSenha acao={redefinirSenha} codigo={codigo} />;
}
