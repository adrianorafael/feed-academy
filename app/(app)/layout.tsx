import type { ReactNode } from 'react';
import { Moldura } from '@/components/moldura';
import { sair } from '@/lib/acoes/conta';
import { exigirSessao } from '@/lib/sessao';

export default async function LayoutDoApp({ children }: { children: ReactNode }) {
  const { eu } = await exigirSessao();
  return <Moldura eu={eu} sair={sair}>{children}</Moldura>;
}
