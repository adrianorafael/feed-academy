import type { Metadata } from 'next';
import { lerCategorias } from '@/lib/dados';
import { exigirPerfil } from '@/lib/sessao';
import { Categorias } from '@/telas/categorias';

export const metadata: Metadata = { title: 'Categorias' };
export default async function Pagina() { const { db } = await exigirPerfil('administrador'); return <Categorias categorias={await lerCategorias(db)} />; }
