import Link from 'next/link';
import { Icone } from './ui';

export type LinhaDoIndice = { id: number; titulo: string; feito: boolean };
/** Índice do curso. Sem `base`, só mostra os títulos: é o que vê quem ainda não se matriculou. */
export function Indice({ linhas, base, atual, avaliacao }: { linhas: LinhaDoIndice[]; base: string | null; atual?: number | 'avaliacao'; avaliacao: { feita: boolean; liberada: boolean } | null }) {
  return (
    <nav className="cartao indice" aria-label="Índice do curso"><ol>
      {linhas.map((l, i) => { const dentro = <><Icone nome={l.feito ? 'ok' : 'livro'} tamanho={16} className={l.feito ? 'feito' : ''} /><span className="min-w-0 quebra">{i + 1}. {l.titulo}{l.feito && <span className="visualmente-oculto">, concluído</span>}</span></>; return <li key={l.id}>{base ? <Link href={`${base}/conteudos/${l.id}`} aria-current={atual === l.id ? 'page' : undefined}>{dentro}</Link> : <span>{dentro}</span>}</li>; })}
      {avaliacao && <li>{(() => { const dentro = <><Icone nome={avaliacao.feita ? 'ok' : avaliacao.liberada ? 'avaliacao' : 'cadeado'} tamanho={16} className={avaliacao.feita ? 'feito' : ''} /><span>Avaliação final{!avaliacao.liberada && !avaliacao.feita && <span className="visualmente-oculto">, liberada depois dos conteúdos</span>}</span></>; return base ? <Link href={`${base}/avaliacao`} aria-current={atual === 'avaliacao' ? 'page' : undefined}>{dentro}</Link> : <span>{dentro}</span>; })()}</li>}
    </ol></nav>
  );
}
