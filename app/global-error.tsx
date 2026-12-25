'use client';
import './globals.css';

export default function ErroGeral({ reset }: { reset: () => void }) {
  return <html lang="pt-BR"><body><div className="publica"><main><h1 className="t-titulo-2">O Feed Academy não abriu</h1><p>O problema é do nosso lado e já ficou registrado. Tente de novo em instantes.</p><button type="button" className="botao botao--primario self-start" onClick={reset}><span>Tentar de novo</span></button></main></div></body></html>;
}
