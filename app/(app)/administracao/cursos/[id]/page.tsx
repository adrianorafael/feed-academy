import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { BotaoLink, Cabecalho, Migalhas } from '@/components/ui';
import { CAMPOS_DO_CURSO, lerCategorias, todos, type Curso } from '@/lib/dados';
import { ok } from '@/lib/erros';
import { idDe } from '@/lib/pagina';
import { exigirPerfil } from '@/lib/sessao';
import { EditarCurso } from '@/telas/editar-curso';

export const metadata: Metadata = { title: 'Dados do curso' };
export default async function Pagina({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { db } = await exigirPerfil('administrador');
  const [categorias, produtores, bruto] = await Promise.all([
    lerCategorias(db), todos<{ id: string; nome: string; ativo: boolean }>((a, b) => db.from('perfis').select('id, nome, ativo, papeis_usuario!inner(perfil)').eq('papeis_usuario.perfil', 'produtor').order('nome').order('id').range(a, b)),
    id === 'novo' ? null : db.from('cursos').select(`${CAMPOS_DO_CURSO}, curso_categorias(categoria_id), curso_produtores(usuario_id)`).eq('id', idDe(id)).maybeSingle().then(ok),
  ]);
  if (id !== 'novo' && !bruto) notFound();
  const c = bruto as unknown as (Curso & { curso_categorias: { categoria_id: number }[]; curso_produtores: { usuario_id: string }[] }) | null;
  return (<>
    <Migalhas itens={[['/administracao/cursos', 'Cursos']]} atual={c?.titulo ?? 'Novo curso'} />
    <Cabecalho titulo={c?.titulo ?? 'Novo curso'} sub="Dados do curso.">{c && <><BotaoLink icone="livro" href={`/producao/cursos/${c.id}`}>Conteúdos e avaliação</BotaoLink><BotaoLink icone="certificado" href={`/administracao/cursos/${c.id}/certificado`}>Certificado</BotaoLink></>}</Cabecalho>
    <EditarCurso key={id} categorias={categorias} produtores={produtores.map(({ id: i, nome, ativo }) => ({ id: i, nome, ativo }))} curso={c && { id: c.id, titulo: c.titulo, descricao: c.descricao, carga_horaria: c.carga_horaria, situacao: c.situacao, capa_id: c.capa_id, categorias: c.curso_categorias.map((x) => x.categoria_id), produtores: c.curso_produtores.map((x) => x.usuario_id) }} />
  </>);
}
