export type Alternativa = { id: string; texto: string; correta: boolean };
export type Questao = { id: string; enunciado: string; tipo: 'unica' | 'multipla'; pontos: number; alternativas: Alternativa[] };
export type QuestaoAberta = Omit<Questao, 'alternativas'> & { alternativas: Omit<Alternativa, 'correta'>[] };
export type EstadoDaAvaliacao = { nota_minima: number | null; limite: number | null; instrucoes: string; versao: number; questoes: number; enviadas: number; melhor: number | null; aprovado: boolean; liberada: boolean; restantes: number | null; bloqueado: boolean };
export type ResultadoDoEnvio = { nota: number; aprovado: boolean | null; nota_minima: number | null; curso_concluido: boolean; certificado: string | null; restantes: number | null };

/** O primeiro problema de cada questão, para mostrar junto dela. O banco confere tudo de novo. */
export function problemaDaQuestao(q: Questao): string | null {
  const corretas = q.alternativas.filter((a) => a.correta).length;
  if (!q.enunciado.trim()) return 'Escreva o enunciado.';
  if (!(q.pontos > 0)) return 'A pontuação precisa ser maior que zero.';
  if (q.alternativas.length < 2) return 'Use ao menos duas alternativas.';
  if (q.alternativas.some((a) => !a.texto.trim())) return 'Preencha todas as alternativas ou remova as vazias.';
  if (q.tipo === 'unica' && corretas !== 1) return 'Marque a alternativa correta.';
  if (q.tipo === 'multipla' && corretas < 2) return 'Marque duas ou mais corretas, ou mude para seleção única.';
  return null;
}
export const tentativasRestantes = (r: number | null) => (r === null ? 'ilimitadas' : String(r));
/** O tipo sem o gabarito, para a pré-visualização. */
export const semGabarito = (q: Questao): QuestaoAberta => ({ ...q, alternativas: q.alternativas.map(({ id, texto }) => ({ id, texto })) });
