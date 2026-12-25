import { useEffect } from 'react';

/** Avisa antes de fechar a aba ou seguir um link com mudança por salvar. */
export function useAvisoAoSair(mudou: boolean) {
  useEffect(() => {
    if (!mudou) return;
    const fechar = (e: BeforeUnloadEvent) => e.preventDefault();
    const clicar = (e: MouseEvent) => {
      const a = (e.target as HTMLElement).closest?.('a[href]');
      if (!a || a.getAttribute('target') === '_blank' || e.ctrlKey || e.metaKey) return;
      if (!confirm('Há mudanças que não foram salvas. Sair mesmo assim?')) { e.preventDefault(); e.stopPropagation(); }
    };
    addEventListener('beforeunload', fechar); document.addEventListener('click', clicar, true);
    return () => { removeEventListener('beforeunload', fechar); document.removeEventListener('click', clicar, true); };
  }, [mudou]);
}
