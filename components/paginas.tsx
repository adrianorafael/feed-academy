import { BotaoLink } from './ui';

/** Anterior e próxima, com o total. Fica fora de ui.tsx porque `href` é função: só vale entre componentes de servidor. */
export function Paginas({ pagina, porPagina, total, href }: { pagina: number; porPagina: number; total: number; href: (n: number) => string }) {
  const ultima = Math.max(1, Math.ceil(total / porPagina));
  if (total <= porPagina && pagina === 1) return null;
  return (
    <nav className="acoes justify-between" aria-label="Páginas">
      <span className="sec num">Página {pagina} de {ultima}, {total.toLocaleString('pt-BR')} no total</span>
      <span className="acoes">{pagina > 1 && <BotaoLink icone="seta-esquerda" href={href(pagina - 1)}>Anterior</BotaoLink>}{pagina < ultima && <BotaoLink icone="seta-direita" href={href(pagina + 1)}>Próxima</BotaoLink>}</span>
    </nav>
  );
}
