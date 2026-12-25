'use client';
import { Botao, Vazio } from '@/components/ui';

export default function Erro({ reset }: { reset: () => void }) {
  return <Vazio pagina icone="atencao" titulo="Esta página não abriu"><p className="sec">O problema é do nosso lado e já ficou registrado. Tente de novo em instantes.</p><Botao tipo="primario" icone="recarregar" onClick={reset}>Tentar de novo</Botao></Vazio>;
}
