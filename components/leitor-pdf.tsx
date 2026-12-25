'use client';
/** PDF desenhado na própria página, também no celular, onde o navegador não mostra PDF embutido. */
import type { PDFDocumentProxy, PDFDocumentLoadingTask, PDFWorker, RenderTask } from 'pdfjs-dist';
import { useEffect, useEffectEvent, useRef, useState } from 'react';
import { plural } from '@/lib/formatos';
import { Botao, Icone } from './ui';

type Fonte = { url: string; dados?: undefined } | { url?: undefined; dados: Uint8Array };
let pronto: Promise<{ pdfjs: typeof import('pdfjs-dist'); worker: PDFWorker }> | null = null;
/** Só baixa o pdf.js quando há PDF na página. A versão `legacy` atende navegador de celular mais antigo. */
const carregar = () => (pronto ??= import('pdfjs-dist/legacy/build/pdf.mjs').then((m) => {
  const pdfjs = m as unknown as typeof import('pdfjs-dist');
  // O leitor é nosso e vai em cada pedido. Se fosse do documento, fechar um derrubaria os outros e a prévia seguinte.
  const worker = pdfjs.PDFWorker.create({ port: new Worker(new URL('pdfjs-dist/legacy/build/pdf.worker.mjs', import.meta.url), { type: 'module' }) });
  return { pdfjs, worker };
}).catch((e: unknown) => { pronto = null; throw e; }));

export function LeitorPdf({ titulo, deitado, url, dados }: { titulo: string; deitado?: boolean } & Fonte) {
  const [doc, setDoc] = useState<PDFDocumentProxy | null>(null);
  const [falhou, setFalhou] = useState(false);
  // Até a primeira página sair, a caixa já tem a altura provável: a tela não pula.
  const [desenhou, setDesenhou] = useState(false);
  const [vez, setVez] = useState(0);
  useEffect(() => {
    let vale = true;
    let tarefa: PDFDocumentLoadingTask | undefined;
    void (async () => {
      try {
        const { pdfjs, worker } = await carregar();
        if (!vale) return;
        tarefa = pdfjs.getDocument({ worker, ...(url ? { url } : { data: dados!.slice() }), cMapUrl: '/pdfjs/cmaps/', cMapPacked: true, standardFontDataUrl: '/pdfjs/standard_fonts/', wasmUrl: '/pdfjs/wasm/', iccUrl: '/pdfjs/iccs/', enableXfa: false });
        const d = await tarefa.promise;
        if (vale) { setDoc(d); setFalhou(false); }
      } catch { if (vale) setFalhou(true); }
    })();
    return () => { vale = false; void tarefa?.destroy(); };
  }, [url, dados, vez]);
  return (
    <section className="leitor-pdf" aria-label={titulo}>
      <header><span className="fila"><Icone nome="pdf" /><span className="min-w-0"><strong className="font-medium quebra">{titulo}</strong>{doc && <span className="sec t-legenda block">{plural(doc.numPages, 'página', 'páginas')}</span>}</span></span>
        {url && <span className="acoes"><a className="botao botao--terciario" href={url} target="_blank" rel="noopener"><Icone nome="fora" /><span>Abrir</span></a><a className="botao botao--terciario" href={`${url}${url.includes('?') ? '&' : '?'}baixar=1`}><Icone nome="baixar" /><span>Baixar</span></a></span>}</header>
      {falhou ? <div className="pilha-p items-start p-4"><p role="alert">Não conseguimos mostrar este documento.</p><Botao icone="recarregar" onClick={() => { setFalhou(false); setVez((n) => n + 1); }}>Tentar de novo</Botao></div>
        : <div className={`folhas ${desenhou ? '' : deitado ? 'reserva-deitada' : 'reserva'}`} tabIndex={0} role="group" aria-label={`Páginas de ${titulo}`}>{doc ? Array.from({ length: doc.numPages }, (_, i) => <Folha key={`${doc.fingerprints[0]}-${i}`} doc={doc} numero={i + 1} aoDesenhar={() => setDesenhou(true)} />) : <p className="fila sec p-3" role="status"><Icone nome="girando" className="gira" tamanho={16} />Abrindo o documento</p>}</div>}
    </section>
  );
}
/** Desenha quando chega perto da tela e apaga quando se afasta: celular tem pouca memória para telas de desenho. */
function Folha({ doc, numero, aoDesenhar }: { doc: PDFDocumentProxy; numero: number; aoDesenhar: () => void }) {
  const tela = useRef<HTMLCanvasElement>(null);
  const [texto, setTexto] = useState('');
  const avisar = useEffectEvent(aoDesenhar);
  useEffect(() => {
    const c = tela.current!;
    let tarefa: RenderTask | undefined;
    let visivel = false;
    const desenhar = async () => {
      const p = await doc.getPage(numero);
      const base = p.getViewport({ scale: 1 });
      const v = p.getViewport({ scale: Math.min(3, (c.clientWidth / base.width) * Math.min(devicePixelRatio, 2)) });
      if (!visivel) return;
      c.width = v.width; c.height = v.height;
      tarefa = p.render({ canvas: c, viewport: v });
      await tarefa.promise;
      avisar();
      const t = await p.getTextContent();
      setTexto(t.items.map((i) => ('str' in i ? i.str + (i.hasEOL ? ' ' : '') : '')).join('').slice(0, 20_000));
    };
    const olho = new IntersectionObserver(([e]) => {
      if (e!.isIntersecting === visivel) return;
      visivel = e!.isIntersecting;
      // A altura fica: sem ela a rolagem pularia.
      if (visivel) void desenhar().catch(() => {}); else { tarefa?.cancel(); c.style.minHeight = `${c.clientHeight}px`; c.width = 0; }
    }, { rootMargin: '800px 0px' });
    olho.observe(c);
    return () => { visivel = false; olho.disconnect(); tarefa?.cancel(); };
  }, [doc, numero]);
  return <div><canvas ref={tela} className="folha" role="img" aria-label={`Página ${numero}`} /><p className="visualmente-oculto">{texto}</p></div>;
}
