import type { Metadata } from 'next';
import { pedirRecuperacao } from '@/lib/acoes/conta';
import { RecuperarAcesso } from '@/telas/acesso';

export const metadata: Metadata = { title: 'Recuperar o acesso' };
export default function Pagina() { return <RecuperarAcesso acao={pedirRecuperacao} />; }
