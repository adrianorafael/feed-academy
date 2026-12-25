import 'server-only';
import { notFound } from 'next/navigation';
import { cache } from 'react';
import { lerCurso, lerIndice } from './dados';
import type { EstadoDaAvaliacao } from './dominio/avaliacao';
import type { Item } from './dominio/catalogo';
import { ok } from './erros';
import { exigirPerfil } from './sessao';

type Matricula = { id: number; ultimo_conteudo_id: number | null; iniciada_em: string | null; concluida_em: string | null };
/** Tudo o que as páginas do curso precisam saber sobre este Aluno. */
export const lerJornada = cache(async (id: number) => {
  const { db, eu } = await exigirPerfil('aluno');
  const [curso, linhas, item, matricula, estado, certificado] = await Promise.all([
    lerCurso(db, id), lerIndice(db, id),
    db.rpc('meus_itens').eq('tipo', 'curso').eq('id', id).maybeSingle().then(ok) as Promise<Item | null>,
    db.from('matriculas').select('id, ultimo_conteudo_id, iniciada_em, concluida_em').eq('curso_id', id).eq('aluno_id', eu.id).eq('ativa', true).maybeSingle().then(ok) as Promise<Matricula | null>,
    db.rpc('minha_avaliacao', { p_curso: id }).then(ok) as Promise<EstadoDaAvaliacao | null>,
    db.from('certificados').select('id').eq('curso_id', id).eq('aluno_id', eu.id).maybeSingle().then(ok) as Promise<{ id: string } | null>,
  ]);
  if (!curso || !item) notFound();
  const feitos = new Set(matricula ? (ok(await db.from('conteudos_concluidos').select('conteudo_id').eq('matricula_id', matricula.id)) as { conteudo_id: number }[]).map((c) => c.conteudo_id) : []);
  const indice = linhas.map((l) => ({ id: l.id, titulo: l.titulo, feito: feitos.has(l.id) }));
  // Onde parou; se já concluiu essa página, a primeira que falta.
  const continuar = indice.find((l) => l.id === matricula?.ultimo_conteudo_id && !l.feito) ?? indice.find((l) => !l.feito) ?? indice[0] ?? null;
  const avaliacaoFeita = !!estado && (estado.aprovado || (estado.nota_minima === null && estado.enviadas > 0) || !!matricula?.concluida_em);
  return { db, eu, curso, item, matricula, estado, certificado, indice, continuar, avaliacao: estado ? { feita: avaliacaoFeita, liberada: estado.liberada } : null };
});
