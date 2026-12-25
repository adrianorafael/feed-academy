/** Definição dos relatórios: a mesma para a tela e para o CSV. */
import type { Celula } from './csv';
import { ORIGEM, RESULTADO, SITUACAO, SITUACAO_DO_CURSO, SITUACAO_DO_PRAZO } from './situacao';

export type Formato = 'texto' | 'numero' | 'percentual' | 'dia' | 'momento' | 'simnao' | 'jornada' | 'curso' | 'prazo' | 'resultado' | 'origem';
export type Coluna = { chave: string; titulo: string; formato: Formato };
export type Linha = Record<string, unknown>;
export type Filtro = 'inicio' | 'fim' | 'curso' | 'trilha' | 'categoria' | 'aluno' | 'situacao';
export type Relatorio = {
  titulo: string; sub: string; funcao: string; chave: string; colunas: Coluna[]; filtros: Filtro[]; situacoes?: Record<string, string>; periodo?: string;
  /** Relatório de detalhe aberto ao clicar na linha, e o filtro que ela preenche. */
  detalhe?: { tipo: string; filtro: Filtro; campo: string };
};
const c = (chave: string, titulo: string, formato: Formato = 'texto'): Coluna => ({ chave, titulo, formato });
const TODOS: Filtro[] = ['inicio', 'fim', 'curso', 'trilha', 'categoria', 'aluno', 'situacao'];
const SEM_SITUACAO = TODOS.filter((f) => f !== 'situacao');

export const RELATORIOS = {
  cursos: { titulo: 'Cursos', sub: 'Matrículas, situação e desempenho em cada curso.', funcao: 'rel_cursos', chave: 'id', periodo: 'Matrícula', filtros: TODOS, situacoes: SITUACAO, detalhe: { tipo: 'matriculas', filtro: 'curso', campo: 'id' }, colunas: [c('curso', 'Curso'), c('situacao_curso', 'Situação do curso', 'curso'), c('matriculados', 'Matriculados', 'numero'), c('nao_iniciados', 'Não iniciados', 'numero'), c('em_andamento', 'Em andamento', 'numero'), c('concluidos', 'Concluídos', 'numero'), c('atrasados', 'Atrasados', 'numero'), c('nota_media', 'Nota média', 'percentual'), c('aprovacao', 'Aprovação', 'percentual')] },
  trilhas: { titulo: 'Trilhas', sub: 'Progresso médio, conclusões e atrasos em cada trilha.', funcao: 'rel_trilhas', chave: 'id', periodo: 'Matrícula', filtros: TODOS, situacoes: SITUACAO, detalhe: { tipo: 'matriculas-trilha', filtro: 'trilha', campo: 'id' }, colunas: [c('trilha', 'Trilha'), c('situacao_trilha', 'Situação da trilha', 'curso'), c('cursos', 'Cursos', 'numero'), c('matriculados', 'Matriculados', 'numero'), c('progresso_medio', 'Progresso médio', 'percentual'), c('concluidos', 'Concluídos', 'numero'), c('atrasados', 'Atrasados', 'numero')] },
  alunos: { titulo: 'Alunos', sub: 'Cursos, trilhas, progresso, notas e certificados de cada aluno.', funcao: 'rel_alunos', chave: 'id', periodo: 'Matrícula', filtros: TODOS, situacoes: SITUACAO, detalhe: { tipo: 'matriculas', filtro: 'aluno', campo: 'id' }, colunas: [c('aluno', 'Aluno'), c('email', 'E-mail'), c('ativo', 'Conta ativa', 'simnao'), c('cursos', 'Cursos', 'numero'), c('cursos_concluidos', 'Cursos concluídos', 'numero'), c('trilhas', 'Trilhas', 'numero'), c('trilhas_concluidas', 'Trilhas concluídas', 'numero'), c('progresso', 'Progresso médio', 'percentual'), c('nota_media', 'Nota média', 'percentual'), c('tentativas', 'Tentativas', 'numero'), c('atrasados', 'Atrasados', 'numero'), c('certificados', 'Certificados', 'numero')] },
  avaliacoes: { titulo: 'Avaliações', sub: 'Tentativas, notas e aprovação em cada avaliação.', funcao: 'rel_avaliacoes', chave: 'id', periodo: 'Envio', filtros: SEM_SITUACAO, detalhe: { tipo: 'tentativas', filtro: 'curso', campo: 'id' }, colunas: [c('curso', 'Curso'), c('nota_minima', 'Nota mínima', 'percentual'), c('tentativas', 'Tentativas', 'numero'), c('alunos', 'Alunos', 'numero'), c('nota_media', 'Nota média', 'percentual'), c('menor_nota', 'Menor nota', 'percentual'), c('maior_nota', 'Maior nota', 'percentual'), c('aprovacao', 'Alunos aprovados', 'percentual'), c('bloqueados', 'Bloqueados', 'numero')] },
  prazos: { titulo: 'Prazos', sub: 'Atribuições atrasadas, a vencer e concluídas.', funcao: 'rel_prazos', chave: 'id', periodo: 'Prazo', filtros: TODOS, situacoes: SITUACAO_DO_PRAZO, colunas: [c('aluno', 'Aluno'), c('email', 'E-mail'), c('titulo', 'Curso ou trilha'), c('prazo', 'Prazo', 'dia'), c('situacao', 'Situação', 'prazo'), c('atribuida_em', 'Atribuída em', 'momento'), c('atribuida_por', 'Atribuída por'), c('concluida_em', 'Concluída em', 'momento')] },
  certificados: { titulo: 'Certificados', sub: 'Todos os certificados emitidos.', funcao: 'rel_certificados', chave: 'id', periodo: 'Conclusão', filtros: SEM_SITUACAO, colunas: [c('aluno', 'Aluno'), c('curso', 'Curso'), c('carga_horaria', 'Carga horária (h)', 'numero'), c('concluido_em', 'Conclusão', 'momento'), c('codigo', 'Código de validação')] },
  matriculas: { titulo: 'Matrículas em cursos', sub: 'Uma linha por aluno em cada curso.', funcao: 'rel_matriculas', chave: 'id', periodo: 'Matrícula', filtros: TODOS, situacoes: SITUACAO, colunas: [c('aluno', 'Aluno'), c('email', 'E-mail'), c('curso', 'Curso'), c('origem', 'Origem', 'origem'), c('situacao', 'Situação', 'jornada'), c('percentual', 'Progresso', 'percentual'), c('criada_em', 'Matrícula', 'momento'), c('prazo', 'Prazo', 'dia'), c('concluida_em', 'Conclusão', 'momento'), c('fora_do_prazo', 'Fora do prazo', 'simnao'), c('nota', 'Melhor nota', 'percentual'), c('tentativas', 'Tentativas', 'numero')] },
  'matriculas-trilha': { titulo: 'Matrículas em trilhas', sub: 'Uma linha por aluno em cada trilha.', funcao: 'rel_matriculas_trilha', chave: 'id', periodo: 'Matrícula', filtros: TODOS, situacoes: SITUACAO, detalhe: { tipo: 'matriculas', filtro: 'aluno', campo: 'aluno_id' }, colunas: [c('aluno', 'Aluno'), c('email', 'E-mail'), c('trilha', 'Trilha'), c('origem', 'Origem', 'origem'), c('situacao', 'Situação', 'jornada'), c('percentual', 'Progresso', 'percentual'), c('criada_em', 'Matrícula', 'momento'), c('prazo', 'Prazo', 'dia'), c('concluida_em', 'Conclusão', 'momento'), c('fora_do_prazo', 'Fora do prazo', 'simnao')] },
  tentativas: { titulo: 'Tentativas', sub: 'Cada avaliação enviada, com a nota.', funcao: 'rel_tentativas', chave: 'id', periodo: 'Envio', filtros: TODOS, situacoes: RESULTADO, colunas: [c('aluno', 'Aluno'), c('email', 'E-mail'), c('curso', 'Curso'), c('numero', 'Tentativa', 'numero'), c('enviada_em', 'Enviada em', 'momento'), c('nota', 'Nota', 'percentual'), c('nota_minima', 'Nota mínima', 'percentual'), c('resultado', 'Resultado', 'resultado')] },
  bloqueados: { titulo: 'Alunos bloqueados', sub: 'Quem usou todas as tentativas e não atingiu a nota.', funcao: 'rel_bloqueados', chave: 'matricula_id', filtros: ['curso', 'trilha', 'categoria', 'aluno'], colunas: [c('aluno', 'Aluno'), c('email', 'E-mail'), c('curso', 'Curso'), c('tentativas', 'Tentativas', 'numero'), c('melhor_nota', 'Melhor nota', 'percentual')] },
  questoes: { titulo: 'Questões com mais erros', sub: 'Do maior para o menor índice de erro.', funcao: 'rel_questoes', chave: 'questao', periodo: 'Envio', filtros: SEM_SITUACAO, colunas: [c('curso', 'Curso'), c('enunciado', 'Questão'), c('respostas', 'Respostas', 'numero'), c('erros', 'Erros', 'numero'), c('taxa_erro', 'Índice de erro', 'percentual')] },
} satisfies Record<string, Relatorio>;
export type TipoDeRelatorio = keyof typeof RELATORIOS;
export const relatorioDe = (t: string): Relatorio | null => (Object.hasOwn(RELATORIOS, t) ? RELATORIOS[t as TipoDeRelatorio] : null);

const VALE: Record<Filtro, (v: string, r: Relatorio) => boolean> = {
  inicio: diaValido, fim: diaValido, curso: numero, trilha: numero, categoria: numero,
  aluno: (v) => /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/.test(v), situacao: (v, r) => Object.hasOwn(r.situacoes ?? {}, v),
};
function numero(v: string) { return /^[1-9]\d{0,14}$/.test(v); }
function diaValido(v: string) { return /^(19|20)\d{2}-\d{2}-\d{2}$/.test(v) && !Number.isNaN(Date.parse(v)) && new Date(v).toISOString().startsWith(v); }
/** Só o que este relatório aceita e o que tem forma válida. O resto do endereço é ignorado. */
export const filtrosDe = (r: Relatorio, q: Record<string, string>): Partial<Record<Filtro, string>> => Object.fromEntries(r.filtros.flatMap((f) => (q[f] && VALE[f](q[f], r) ? [[f, q[f]]] : [])));

const TEXTOS: Partial<Record<Formato, Record<string, string>>> = { jornada: SITUACAO, curso: SITUACAO_DO_CURSO, prazo: SITUACAO_DO_PRAZO, resultado: RESULTADO, origem: ORIGEM };
/** Valor pronto para o CSV: número continua número, para a planilha somar. */
export function valorDe(l: Linha, col: Coluna, momento: (v: string) => string): Celula {
  const v = l[col.chave];
  if (v === null || v === undefined) return '';
  const t = TEXTOS[col.formato];
  if (t) return t[String(v)] ?? String(v);
  if (col.formato === 'dia') return String(v).split('-').reverse().join('/');
  if (col.formato === 'momento') return momento(String(v));
  if (col.formato === 'percentual') return Math.floor(Number(v) * 10 + 1e-9) / 10;
  return typeof v === 'number' || typeof v === 'boolean' ? v : String(v);
}
