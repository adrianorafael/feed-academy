import { RESULTADO, SITUACAO, SITUACAO_DO_CURSO, SITUACAO_DO_PRAZO, PRAZO_PROXIMO, diasAte, textoDoPrazo, type Situacao, type SituacaoDoCurso } from '@/lib/dominio/situacao';
import { dataSimples } from '@/lib/formatos';
import { Etiqueta } from './ui';

const JORNADA = { nao_iniciado: ['neutro', 'relogio'], em_andamento: ['informacao', 'video'], concluido: ['sucesso', 'ok'], atrasado: ['critico', 'atencao'] } as const;
export const EtiquetaDaJornada = ({ s }: { s: Situacao }) => <Etiqueta tom={JORNADA[s][0]} icone={JORNADA[s][1]}>{SITUACAO[s]}</Etiqueta>;
const CURSO = { rascunho: ['alerta', 'editar'], publicado: ['sucesso', 'ok'], inativo: ['neutro', 'cadeado'] } as const;
export const EtiquetaDoCurso = ({ s }: { s: SituacaoDoCurso }) => <Etiqueta tom={CURSO[s][0]} icone={CURSO[s][1]}>{SITUACAO_DO_CURSO[s]}</Etiqueta>;
const PRAZO: Record<string, readonly ['neutro' | 'critico' | 'sucesso' | 'alerta' | 'informacao', 'prazo' | 'atencao' | 'ok' | 'fechar']> = { a_vencer: ['informacao', 'prazo'], atrasada: ['critico', 'atencao'], sem_prazo: ['neutro', 'prazo'], concluida: ['sucesso', 'ok'], concluida_fora: ['alerta', 'ok'], cancelada: ['neutro', 'fechar'] };
export const EtiquetaDoPrazo = ({ s }: { s: string }) => <Etiqueta tom={PRAZO[s]?.[0] ?? 'neutro'} icone={PRAZO[s]?.[1] ?? 'prazo'}>{SITUACAO_DO_PRAZO[s] ?? s}</Etiqueta>;
export const EtiquetaDoResultado = ({ r }: { r: string }) => <Etiqueta tom={r === 'aprovado' ? 'sucesso' : r === 'reprovado' ? 'critico' : 'neutro'} icone={r === 'aprovado' ? 'ok' : r === 'reprovado' ? 'erro' : 'certo'}>{RESULTADO[r] ?? r}</Etiqueta>;
/** O prazo de quem ainda não concluiu: vermelho se venceu, âmbar se vence em até uma semana. */
export function PrazoEmAberto({ prazo, hoje }: { prazo: string; hoje: string }) {
  const d = diasAte(prazo, hoje);
  return <Etiqueta tom={d < 0 ? 'critico' : d <= PRAZO_PROXIMO ? 'alerta' : 'neutro'} icone={d < 0 ? 'atencao' : 'prazo'}>{textoDoPrazo(prazo, hoje)}, {dataSimples(prazo)}</Etiqueta>;
}
