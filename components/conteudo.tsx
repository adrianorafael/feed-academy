import type { ReactNode } from 'react';
import { enderecoDoVideo, linkSeguro, type Bloco, type No } from '@/lib/dominio/blocos';
import { LeitorPdf } from './leitor-pdf';

function marcar(n: No): ReactNode {
  return (n.marks ?? []).reduce<ReactNode>((dentro, m) => {
    switch (m.type) {
      case 'bold': return <strong>{dentro}</strong>;
      case 'italic': return <em>{dentro}</em>;
      case 'underline': return <u>{dentro}</u>;
      case 'strike': return <s>{dentro}</s>;
      case 'code': return <code>{dentro}</code>;
      case 'link': return linkSeguro(m.attrs.href) ? (m.attrs.href.startsWith('/') ? <a href={m.attrs.href}>{dentro}</a> : <a href={m.attrs.href} target="_blank" rel="noopener noreferrer">{dentro}</a>) : dentro;
    }
  }, n.text ?? '');
}
/** O JSON do editor vira elementos do React, nó a nó. Nunca há HTML cru. */
function No({ n }: { n: No }): ReactNode {
  const dentro = n.content?.map((c, i) => <No key={i} n={c} />);
  switch (n.type) {
    case 'text': return marcar(n);
    case 'paragraph': return <p>{dentro ?? <br />}</p>;
    case 'heading': { const T = (['h2', 'h3', 'h4'] as const)[(n.attrs?.level ?? 2) - 2] ?? 'h4'; return <T>{dentro}</T>; }
    case 'bulletList': return <ul>{dentro}</ul>;
    case 'orderedList': return <ol start={n.attrs?.start ?? 1}>{dentro}</ol>;
    case 'listItem': return <li>{dentro}</li>;
    case 'blockquote': return <blockquote>{dentro}</blockquote>;
    case 'codeBlock': return <pre tabIndex={0}><code>{dentro}</code></pre>;
    case 'hardBreak': return <br />;
    case 'horizontalRule': return <hr />;
    default: return null;
  }
}
export function Blocos({ blocos, nomes }: { blocos: readonly Bloco[]; nomes: Record<string, string> }) {
  if (!blocos.length) return <p className="sec">Esta página ainda não tem conteúdo.</p>;
  return blocos.map((b) => {
    switch (b.tipo) {
      case 'texto': return <div key={b.id} className="conteudo-artigo">{b.doc.content.map((n, i) => <No key={i} n={n} />)}</div>;
      case 'video': return <iframe key={b.id} className="video" src={enderecoDoVideo(b)} title={b.titulo || 'Vídeo'} loading="lazy" allow="accelerometer; encrypted-media; picture-in-picture; fullscreen" allowFullScreen />;
      // eslint-disable-next-line @next/next/no-img-element -- o endereço confere o acesso e redireciona; next/image injeta style e a CSP barra
      case 'imagem': return <figure key={b.id} className="figura"><img src={`/arquivos/${b.arquivo}`} alt={b.alternativo} width={b.largura} height={b.altura} loading="lazy" />{b.legenda && <figcaption className="t-legenda sec">{b.legenda}</figcaption>}</figure>;
      case 'pdf': return <LeitorPdf key={b.id} url={`/arquivos/${b.arquivo}`} titulo={b.titulo || nomes[b.arquivo] || 'Documento'} />;
    }
  });
}
