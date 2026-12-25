'use client';
/** NavLateral e BarraSuperior (Figma 10:695 e 39:2347), com a navegação de cada perfil. */
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { createContext, use, useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import { PERFIL } from '@/lib/dominio/situacao';
import type { Eu } from '@/lib/sessao';
import { Avatar, BotaoIcone, focarTitulo, Icone, type NomeDoIcone } from './ui';

type Item = [href: string, texto: string, icone: NomeDoIcone];
const Recado = createContext<(texto: string) => void>(() => {});
/** Mostra um recado curto no canto, lido pelo leitor de tela. */
export const useRecado = () => use(Recado);

function trocarTema() {
  const h = document.documentElement;
  const escuro = h.dataset.tema ? h.dataset.tema === 'escuro' : matchMedia('(prefers-color-scheme: dark)').matches;
  h.dataset.tema = escuro ? 'claro' : 'escuro';
  document.cookie = `feed-academy-tema=${h.dataset.tema}; path=/; max-age=31536000; samesite=lax`;
}

export function Moldura({ eu, sair, children }: { eu: Eu; sair: () => Promise<void>; children: ReactNode }) {
  const caminho = usePathname();
  const router = useRouter();
  const [gaveta, setGaveta] = useState(false);
  const [recado, setRecado] = useState<{ texto: string; n: number } | null>(null);
  const busca = useRef<HTMLInputElement>(null);
  const nav = useRef<HTMLElement>(null);
  const botaoDoMenu = useRef<HTMLButtonElement>(null);
  const avisar = useCallback((texto: string) => setRecado((r) => ({ texto, n: (r?.n ?? 0) + 1 })), []);
  const tem = (p: Eu['perfis'][number]) => eu.perfis.includes(p);
  const grupos: Item[][] = [
    ...(tem('aluno') ? [[['/', 'Catálogo', 'livro'], ['/meu-aprendizado', 'Meu aprendizado', 'curso']] as Item[]] : []),
    ...(tem('produtor') ? [[['/producao', 'Produção', 'editar']] as Item[]] : []),
    ...(tem('administrador') ? [
      [['/administracao', 'Visão geral', 'painel'], ['/administracao/relatorios', 'Relatórios', 'grafico']] as Item[],
      [['/administracao/cursos', 'Cursos', 'curso'], ['/administracao/trilhas', 'Trilhas', 'trilha'], ['/administracao/categorias', 'Categorias', 'categorias'], ['/administracao/atribuicoes', 'Atribuições', 'prazo'], ['/administracao/usuarios', 'Usuários', 'pessoas']] as Item[],
    ] : []),
  ];
  // `/` é o catálogo, e as páginas de curso e trilha do Aluno moram nele.
  const atual = (href: string) => (href === '/' ? caminho === '/' || /^\/(cursos|trilhas)\//.test(caminho) : href === '/administracao' ? caminho === href : caminho.startsWith(href) || (href === '/producao' && caminho.startsWith('/producao'))) ? 'page' as const : undefined;

  useEffect(() => {
    const tecla = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setGaveta(false);
      // No editor, Ctrl K é o atalho de link.
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k' && busca.current && !(e.target as HTMLElement).closest('[contenteditable=true], dialog')) { e.preventDefault(); busca.current?.focus(); busca.current?.select(); }
    };
    document.addEventListener('keydown', tecla);
    return () => document.removeEventListener('keydown', tecla);
  }, []);
  // No papel, sempre as cores claras.
  useEffect(() => {
    const h = document.documentElement;
    let tema: string | undefined;
    const antes = () => { tema = h.dataset.tema; h.dataset.tema = 'claro'; };
    const depois = () => { if (tema) h.dataset.tema = tema; else delete h.dataset.tema; };
    addEventListener('beforeprint', antes); addEventListener('afterprint', depois);
    return () => { removeEventListener('beforeprint', antes); removeEventListener('afterprint', depois); };
  }, []);
  useEffect(() => { if (!recado) return; const t = setTimeout(() => setRecado(null), 6_000); return () => clearTimeout(t); }, [recado]);
  useEffect(() => {
    if (!gaveta) return;
    const botao = botaoDoMenu.current;
    const larga = matchMedia('(min-width: 1024px)');
    const fechar = () => setGaveta(false);
    nav.current?.querySelector('a')?.focus();
    larga.addEventListener('change', fechar);
    return () => { larga.removeEventListener('change', fechar); botao?.focus(); };
  }, [gaveta]);
  // Quem estava com o foco saiu da página: o foco vai para o título, e não se perde.
  useEffect(() => {
    let ultimo: Element | null = null;
    const marcar = () => { ultimo = document.activeElement; };
    const olhar = new MutationObserver(() => {
      if (!ultimo || ultimo.isConnected) return;
      if (document.activeElement === document.body) focarTitulo();
      ultimo = document.activeElement === document.body ? ultimo : document.activeElement;
    });
    document.addEventListener('focusin', marcar); document.addEventListener('click', marcar, true);
    olhar.observe(document.body, { childList: true, subtree: true });
    return () => { document.removeEventListener('focusin', marcar); document.removeEventListener('click', marcar, true); olhar.disconnect(); };
  }, []);

  return (
    <Recado value={avisar}>
      <div className="app">
        <a href="#conteudo" className="ir-para-conteudo" inert={gaveta}>Ir para o conteúdo</a>
        <nav className="nav" aria-label="Principal" data-aberta={gaveta ? 'sim' : 'nao'} ref={nav}>
          {/* eslint-disable-next-line @next/next/no-img-element -- SVG estático; next/image injeta style e a CSP barra */}
          <Link href="/" className="marca" onClick={() => setGaveta(false)}><img src="/marca/logotipo-horizontal-negativo.svg" alt="Feed Academy, início" width="152" height="24" /></Link>
          <div className="flex flex-col gap-0.5">
            {grupos.map((g, i) => (
              <div key={i} className="contents">
                {i > 0 && <hr />}
                {g.map(([href, t, icone]) => <Link key={href} href={href} className="nav-item" aria-current={atual(href)} onClick={() => setGaveta(false)}><Icone nome={icone} />{t}</Link>)}
              </div>
            ))}
          </div>
          <div className="pe">
            <Link href="/minha-conta" onClick={() => setGaveta(false)}><Avatar nome={eu.nome} /><span className="min-w-0 t-legenda"><strong className="t-corpo-m truncate">{eu.nome}</strong>{eu.perfis.map((p) => PERFIL[p]).join(', ')}</span></Link>
            <button type="button" className="nav-item !px-2 border-0 bg-transparent cursor-pointer" aria-label="Sair" title="Sair" onClick={() => void sair()}><Icone nome="sair" /></button>
          </div>
        </nav>
        {gaveta && <button type="button" className="veu" aria-label="Fechar o menu" onClick={() => setGaveta(false)} />}
        <div className="min-w-0" inert={gaveta}>
          <header className="barra">
            <span className="so-estreito"><BotaoIcone ref={botaoDoMenu} icone="menu" rotulo="Abrir o menu" aria-expanded={gaveta} onClick={() => setGaveta(true)} /></span>
            {tem('aluno') && <form role="search" action="/" className="min-w-0" onSubmit={(e) => { e.preventDefault(); const t = busca.current?.value.trim() ?? ''; router.push(t ? `/?busca=${encodeURIComponent(t)}` : '/'); }}>
              <label className="controle"><Icone nome="busca" /><input ref={busca} type="search" name="busca" maxLength={160} className="campo-embutido w-full" placeholder="Buscar cursos e trilhas" aria-label="Buscar cursos e trilhas" /><kbd className="so-largo">Ctrl K</kbd></label>
            </form>}
            <div className="fim">
              <BotaoIcone icone="lua" rotulo="Trocar entre claro e escuro" onClick={trocarTema} />
            </div>
          </header>
          <main id="conteudo" className="miolo">{children}</main>
        </div>
        <div role="status" aria-live="polite">{recado && <div className="recado" key={recado.n}><span>{recado.texto}</span><button type="button" className="border-0 bg-transparent text-inherit cursor-pointer p-1" aria-label="Fechar o recado" onClick={() => setRecado(null)}><Icone nome="fechar" tamanho={16} /></button></div>}</div>
      </div>
    </Recado>
  );
}
