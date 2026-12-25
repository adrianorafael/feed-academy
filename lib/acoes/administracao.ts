'use server';
/** Atribuições, tentativas extras e certificado: só o Administrador. */
import { z } from 'zod';
import { gerarCertificado } from '@/lib/certificado/gerar';
import { Dia, Id, Uuid } from '@/lib/dominio/campos';
import { camposDesconhecidos, Layout } from '@/lib/dominio/certificado';
import { ErroParaAPessoa, ok } from '@/lib/erros';
import { horas, quando } from '@/lib/formatos';
import { agir, type Resposta } from './resposta';

const Prazo = Dia.nullable();
export async function atribuir(entrada: unknown): Promise<Resposta<{ feitas: number; atualizadas: number; concluidas: number }>> {
  return agir(['administrador'], async ({ db }) => {
    const d = z.object({ alunos: z.array(Uuid).max(5000), cursos: z.array(Id).max(500), trilhas: z.array(Id).max(500), prazo: Prazo }).parse(entrada);
    return ok(await db.rpc('atribuir', { p_alunos: d.alunos, p_cursos: d.cursos, p_trilhas: d.trilhas, p_prazo: d.prazo })) as { feitas: number; atualizadas: number; concluidas: number };
  });
}
export async function alterarPrazo(id: unknown, prazo: unknown): Promise<Resposta> {
  return agir(['administrador'], async ({ db }) => { ok(await db.rpc('alterar_prazo', { p_id: Id.parse(id), p_prazo: Prazo.parse(prazo) })); });
}
export async function cancelarAtribuicao(id: unknown): Promise<Resposta> {
  return agir(['administrador'], async ({ db }) => { ok(await db.rpc('cancelar_atribuicao', { p_id: Id.parse(id) })); });
}
export async function concederTentativas(matricula: unknown, quantidade: unknown): Promise<Resposta> {
  return agir(['administrador'], async ({ db }) => { ok(await db.rpc('conceder_tentativas', { p_matricula: Id.parse(matricula), p_quantidade: z.number({ error: 'Escreva quantas tentativas.' }).int('Use um número inteiro.').min(1, 'Conceda ao menos uma.').max(100, 'Conceda até 100 por vez.').parse(quantidade) })); });
}
function conferir(layout: unknown) {
  const l = Layout.parse(layout);
  const estranhos = camposDesconhecidos(`${l.titulo} ${l.texto} ${l.rodape}`);
  if (estranhos.length) throw new ErroParaAPessoa(`Este campo não existe: {{${estranhos[0]}}}. Use os botões para inserir os campos.`, 'campo');
  return l;
}
export async function salvarLayout(curso: unknown, layout: unknown): Promise<Resposta> {
  return agir(['administrador'], async ({ db }) => { ok(await db.rpc('salvar_layout', { p_curso: Id.parse(curso), p_dados: conferir(layout) })); });
}
/** O mesmo gerador do certificado de verdade, com dados de exemplo. */
export async function previaDoCertificado(curso: unknown, layout: unknown): Promise<Resposta<{ pdf: string }>> {
  return agir(['administrador'], async ({ db }) => {
    const l = conferir(layout);
    const c = ok(await db.from('cursos').select('id, titulo, carga_horaria').eq('id', Id.parse(curso)).single()) as { id: number; titulo: string; carga_horaria: number };
    const pdf = await gerarCertificado(l, { aluno: 'Maria Aparecida da Silva', curso: c.titulo, carga_horaria: horas(c.carga_horaria), data: quando(new Date().toISOString()), codigo: '0123456789abcdef0123456789abcdef' }, c.id);
    return { pdf: Buffer.from(pdf).toString('base64') };
  }, { semAtualizar: true });
}
