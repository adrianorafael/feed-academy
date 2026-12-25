import Link from 'next/link';
import type { ReactNode } from 'react';

/** Moldura das páginas que não pedem conta. */
export function Publica({ children }: { children: ReactNode }) {
  return (
    <div className="publica">
      {/* eslint-disable @next/next/no-img-element -- SVG estático; next/image injeta style e a CSP barra */}
      <Link href="/" aria-label="Feed Academy, início"><img className="logo-claro" src="/marca/logotipo-horizontal.svg" alt="" width="219" height="32" /><img className="logo-escuro" src="/marca/logotipo-horizontal-negativo.svg" alt="" width="219" height="32" /></Link>
      {/* eslint-enable @next/next/no-img-element */}
      <main>{children}</main>
      <Link href="/politica-de-privacidade" className="link-acesso !self-center">Política de Privacidade</Link>
    </div>
  );
}
