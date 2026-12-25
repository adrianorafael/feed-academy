import 'server-only';
import type { Opcao } from '@/components/ui';
import { lerCategorias, todos, type Db } from './dados';

/** As listas dos filtros de relatório e de atribuições. */
export async function lerOpcoes(db: Db): Promise<Record<'curso' | 'trilha' | 'categoria' | 'aluno', Opcao[]>> {
  const [cursos, trilhas, categorias, alunos] = await Promise.all([
    todos<{ id: number; titulo: string }>((a, b) => db.from('cursos').select('id, titulo').order('titulo').order('id').range(a, b)), todos<{ id: number; titulo: string }>((a, b) => db.from('trilhas').select('id, titulo').order('titulo').order('id').range(a, b)), lerCategorias(db),
    todos<{ id: string; nome: string; email: string }>((a, b) => db.from('perfis').select('id, nome, email').order('nome').order('id').range(a, b)),
  ]);
  return {
    curso: cursos.map((c) => [String(c.id), c.titulo]), trilha: trilhas.map((c) => [String(c.id), c.titulo]), aluno: alunos.map((a) => [a.id, `${a.nome}, ${a.email}`]),
    categoria: categorias.map((c) => [String(c.id), c.pai_id ? `${categorias.find((p) => p.id === c.pai_id)?.nome}: ${c.nome}` : c.nome] as const).sort((a, b) => a[1].localeCompare(b[1], 'pt-BR')),
  };
}
