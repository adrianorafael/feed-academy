'use client';
import type { Editor, JSONContent } from '@tiptap/core';
import { EditorContent, useEditor, useEditorState } from '@tiptap/react';
import StarterKit from '@tiptap/starter-kit';
import { useEffect, useRef, useState, type KeyboardEvent as TeclaDoReact } from 'react';
import { Botao, Dialogo, Icone, Texto, type NomeDoIcone } from '@/components/ui';
import { linkSeguro, type Documento } from '@/lib/dominio/blocos';

/** Texto formatado. Guarda o JSON do documento, nunca HTML. */
export function EditorDeTexto({ inicial, rotulo, aoMudar }: { inicial: Documento; rotulo: string; aoMudar: (d: Documento) => void }) {
  const [link, setLink] = useState<string | null>(null);
  const editor = useEditor({
    // Os limites espelham lib/dominio/blocos.ts: tipo novo aqui precisa existir lá.
    extensions: [StarterKit.configure({ heading: { levels: [2, 3, 4] }, link: { openOnClick: false, autolink: true, defaultProtocol: 'https', isAllowedUri: (u) => linkSeguro(u) } })],
    content: inicial as JSONContent, injectCSS: false, immediatelyRender: false, shouldRerenderOnTransaction: false,
    editorProps: {
      attributes: { class: 'editor-texto conteudo-artigo', role: 'textbox', 'aria-multiline': 'true', 'aria-label': rotulo, spellcheck: 'true' },
      // Estilo de fora não entra, e a CSP reclamaria dele.
      transformPastedHTML: (h) => h.replace(/\sstyle\s*=\s*("[^"]*"|'[^']*')/gi, ''),
    },
    onUpdate: ({ editor: e }) => aoMudar(e.getJSON() as Documento),
  });
  if (!editor) return <div className="editor-caixa"><div className="editor-texto sec" aria-busy="true">Abrindo o editor</div></div>;
  return (
    <div className="editor-caixa">
      <Barra editor={editor} aoPedirLink={() => setLink(String(editor.getAttributes('link').href ?? ''))} />
      <EditorContent editor={editor} />
      {link !== null && <DialogoDeLink inicial={link} aoFechar={() => { setLink(null); editor.commands.focus(); }} aoSalvar={(href) => {
        const c = editor.chain().focus().extendMarkRange('link');
        if (!href) c.unsetLink().run();
        else if (editor.state.selection.empty && !editor.isActive('link')) c.insertContent({ type: 'text', text: href.replace(/^mailto:/, ''), marks: [{ type: 'link', attrs: { href } }] }).run();
        else c.setLink({ href }).run();
      }} />}
    </div>
  );
}
function DialogoDeLink({ inicial, aoFechar, aoSalvar }: { inicial: string; aoFechar: () => void; aoSalvar: (url: string) => void }) {
  const [url, setUrl] = useState(inicial);
  const [erro, setErro] = useState('');
  return (
    <Dialogo titulo={inicial ? 'Mudar o link' : 'Criar link'} aoFechar={aoFechar}>
      <form className="pilha" onSubmit={(e) => {
        e.preventDefault(); e.stopPropagation();
        const t = url.trim();
        const u = /^[\w-]+(\.[\w-]+)+([/?#:]|$)/.test(t) ? `https://${t}` : /^[^\s@/:]+@[^\s@]+\.[^\s@]+$/.test(t) ? `mailto:${t}` : t;
        if (u && !linkSeguro(u)) { setErro('Use um endereço que comece com https://.'); return; }
        aoFechar(); aoSalvar(u);
      }}>
        <Texto rotulo="Endereço" inputMode="url" autoComplete="off" maxLength={2000} value={url} onValor={setUrl} erro={erro || undefined} />
        <div className="botoes acoes"><Botao onClick={aoFechar}>Cancelar</Botao>{inicial && <Botao onClick={() => { aoFechar(); aoSalvar(''); }}>Tirar o link</Botao>}<Botao tipo="primario" type="submit">Aplicar</Botao></div>
      </form>
    </Dialogo>
  );
}
function Ferramenta({ icone, rotulo, ativa, desligada, fazer }: { icone: NomeDoIcone; rotulo: string; ativa?: boolean; desligada?: boolean; fazer: () => void }) {
  // mousedown sem efeito: o texto continua selecionado.
  return <button type="button" className="ferramenta" aria-label={rotulo} title={rotulo} {...(ativa !== undefined ? { 'aria-pressed': ativa } : {})} disabled={desligada} onMouseDown={(e) => e.preventDefault()} onClick={fazer}><Icone nome={icone} /></button>;
}
function Barra({ editor, aoPedirLink }: { editor: Editor; aoPedirLink: () => void }) {
  const s = useEditorState({ editor, selector: ({ editor: e }) => ({ estilo: e.isActive('heading') ? String(e.getAttributes('heading').level) : 'p', b: e.isActive('bold'), i: e.isActive('italic'), u: e.isActive('underline'), s: e.isActive('strike'), l: e.isActive('link'), ul: e.isActive('bulletList'), ol: e.isActive('orderedList'), q: e.isActive('blockquote'), desfaz: e.can().undo(), refaz: e.can().redo() }) });
  const c = () => editor.chain().focus();
  // Uma parada de Tab para a barra toda; dentro dela, setas, Home e End.
  const barra = useRef<HTMLDivElement>(null);
  const itens = () => [...(barra.current?.querySelectorAll<HTMLElement>('button:not(:disabled), select') ?? [])];
  const parar = (em: Element) => { for (const i of itens()) i.tabIndex = i === em ? 0 : -1; };
  useEffect(() => { const l = itens(); if (l.filter((i) => i.tabIndex === 0).length !== 1) parar(l[0]!); });
  const andar = (e: TeclaDoReact) => {
    const l = itens(), i = l.indexOf(e.target as HTMLElement);
    const j = { ArrowRight: (i + 1) % l.length, ArrowLeft: (i - 1 + l.length) % l.length, Home: 0, End: l.length - 1 }[e.key];
    if (j === undefined || i < 0) return;
    e.preventDefault(); l[j]!.focus();
  };
  return (
    <div className="editor-barra" role="toolbar" aria-label="Formatação" ref={barra} onKeyDown={andar} onFocus={(e) => parar(e.target)}><div className="ferramentas">
      <select className="ferramenta" aria-label="Estilo do texto" value={s.estilo} onChange={(e) => { const v = e.target.value; if (v === 'p') c().setParagraph().run(); else c().setHeading({ level: Number(v) as 2 }).run(); }}><option value="p">Texto</option><option value="2">Título</option><option value="3">Subtítulo</option><option value="4">Título menor</option></select>
      <span className="risco" />
      <Ferramenta icone="negrito" rotulo="Negrito" ativa={s.b} fazer={() => c().toggleBold().run()} />
      <Ferramenta icone="italico" rotulo="Itálico" ativa={s.i} fazer={() => c().toggleItalic().run()} />
      <Ferramenta icone="sublinhado" rotulo="Sublinhado" ativa={s.u} fazer={() => c().toggleUnderline().run()} />
      <Ferramenta icone="riscado" rotulo="Riscado" ativa={s.s} fazer={() => c().toggleStrike().run()} />
      <Ferramenta icone="elo" rotulo="Link" ativa={s.l} fazer={aoPedirLink} />
      <span className="risco" />
      <Ferramenta icone="lista" rotulo="Lista" ativa={s.ul} fazer={() => c().toggleBulletList().run()} />
      <Ferramenta icone="numerada" rotulo="Lista numerada" ativa={s.ol} fazer={() => c().toggleOrderedList().run()} />
      <Ferramenta icone="citacao" rotulo="Citação" ativa={s.q} fazer={() => c().toggleBlockquote().run()} />
      <Ferramenta icone="regua" rotulo="Linha divisória" fazer={() => c().setHorizontalRule().run()} />
      <span className="risco" />
      <Ferramenta icone="desfazer" rotulo="Desfazer" desligada={!s.desfaz} fazer={() => c().undo().run()} />
      <Ferramenta icone="refazer" rotulo="Refazer" desligada={!s.refaz} fazer={() => c().redo().run()} />
    </div></div>
  );
}
