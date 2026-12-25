export type Situacao = 'nao_iniciado' | 'em_andamento' | 'concluido' | 'atrasado';
export type SituacaoDoCurso = 'rascunho' | 'publicado' | 'inativo';
export const SITUACAO: Record<Situacao, string> = { nao_iniciado: 'Não iniciado', em_andamento: 'Em andamento', concluido: 'Concluído', atrasado: 'Atrasado' };
export const SITUACAO_DO_CURSO: Record<SituacaoDoCurso, string> = { rascunho: 'Rascunho', publicado: 'Publicado', inativo: 'Inativo' };
export const SITUACAO_DO_PRAZO: Record<string, string> = { a_vencer: 'A vencer', atrasada: 'Atrasada', sem_prazo: 'Sem prazo', concluida: 'Concluída', concluida_fora: 'Concluída fora do prazo', cancelada: 'Cancelada' };
export const RESULTADO: Record<string, string> = { aprovado: 'Aprovado', reprovado: 'Não atingiu a nota', enviada: 'Enviada' };
export const ORIGEM: Record<string, string> = { propria: 'Matrícula própria', atribuicao: 'Atribuição', trilha: 'Por trilha' };
export const PERFIL: Record<string, string> = { administrador: 'Administrador', produtor: 'Produtor', aluno: 'Aluno' };

/** Dias de hoje até o prazo, os dois em `AAAA-MM-DD`. Negativo já passou. */
export const diasAte = (prazo: string, hoje: string): number => Math.round((Date.parse(prazo) - Date.parse(hoje)) / 86_400_000);
export function textoDoPrazo(prazo: string, hoje: string): string {
  const d = diasAte(prazo, hoje);
  if (d < -1) return `Venceu há ${-d} dias`;
  return d === -1 ? 'Venceu ontem' : d === 0 ? 'Vence hoje' : d === 1 ? 'Vence amanhã' : `Vence em ${d} dias`;
}
/** Até quantos dias antes o prazo aparece em destaque. */
export const PRAZO_PROXIMO = 7;
