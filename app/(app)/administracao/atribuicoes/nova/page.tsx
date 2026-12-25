import type { Metadata } from 'next';
import { Cabecalho, Migalhas } from '@/components/ui';
import { todos } from '@/lib/dados';
import { exigirPerfil } from '@/lib/sessao';
import { NovaAtribuicao } from '@/telas/atribuicoes';

export const metadata: Metadata = { title: 'Atribuir' };
type Titulo = { id: number; titulo: string };
export default async function Pagina() {
  const { db } = await exigirPerfil('administrador');
  const [alunos, cursos, trilhas] = await Promise.all([
    todos<{ id: string; nome: string; email: string }>((a, b) => db.from('perfis').select('id, nome, email, papeis_usuario!inner(perfil)').eq('ativo', true).eq('papeis_usuario.perfil', 'aluno').order('nome').order('id').range(a, b)),
    todos<Titulo>((a, b) => db.from('cursos').select('id, titulo').eq('situacao', 'publicado').order('titulo').order('id').range(a, b)), todos<Titulo>((a, b) => db.from('trilhas').select('id, titulo').eq('situacao', 'publicado').order('titulo').order('id').range(a, b)),
  ]);
  const de = (l: Titulo[]) => l.map((c) => ({ id: String(c.id), nome: c.titulo }));
  return (<><Migalhas itens={[['/administracao/atribuicoes', 'Atribuições']]} atual="Atribuir" /><Cabecalho titulo="Atribuir" sub="Vale para todos os alunos marcados, em todos os cursos e trilhas marcados." /><NovaAtribuicao alunos={alunos.map((a) => ({ id: a.id, nome: a.nome, extra: a.email }))} cursos={de(cursos)} trilhas={de(trilhas)} /></>);
}
