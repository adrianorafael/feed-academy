import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { entrar } from '@/lib/acoes/conta';
import { caminhoSeguro } from '@/lib/caminho';
import type { Parametros } from '@/lib/pagina';
import { inicioDe, lerSessao } from '@/lib/sessao';
import { Entrar } from '@/telas/acesso';

export const metadata: Metadata = { title: 'Entrar' };
export default async function Pagina({ searchParams }: { searchParams: Promise<Parametros> }) {
  const volta = caminhoSeguro((await searchParams).volta);
  const s = await lerSessao();
  if (s) redirect(volta === '/' ? inicioDe(s.eu) : volta);
  return <Entrar acao={entrar} volta={volta} />;
}
