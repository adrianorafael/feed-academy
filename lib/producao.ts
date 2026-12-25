import 'server-only';
import { notFound } from 'next/navigation';
import { cache } from 'react';
import { lerCurso } from './dados';
import { ok } from './erros';
import { exigirPerfil } from './sessao';

/** O curso, para quem pode editar os conteúdos dele. Para os outros, não existe. */
export const lerProducao = cache(async (id: number) => {
  const { db, eu } = await exigirPerfil('administrador', 'produtor');
  const admin = eu.perfis.includes('administrador');
  const [curso, meu] = await Promise.all([lerCurso(db, id), admin ? true : db.from('curso_produtores').select('curso_id').eq('curso_id', id).eq('usuario_id', eu.id).maybeSingle().then(ok)]);
  if (!curso || !meu) notFound();
  return { db, eu, admin, curso, migalha: (admin ? ['/administracao/cursos', 'Cursos'] : ['/producao', 'Produção']) as [string, string] };
});
