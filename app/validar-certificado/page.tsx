import type { Metadata } from 'next';
import { Publica } from '@/components/publica';
import { Cabecalho } from '@/components/ui';
import { ValidarCodigo } from '@/telas/validar';

export const metadata: Metadata = { title: 'Validar certificado' };
export default function Pagina() { return <Publica><Cabecalho titulo="Validar certificado" sub="Confira se um certificado foi emitido pelo Feed Academy." /><ValidarCodigo /></Publica>; }
