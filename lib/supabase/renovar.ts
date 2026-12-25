/** Renova a sessão em cada página. Não decide acesso: isso é de `exigirSessao`. */
import { createServerClient, type CookieOptions } from '@supabase/ssr';
import type { NextRequest } from 'next/server';
import { env } from '@/lib/env';

export async function renovarSessao(request: NextRequest) {
  const saida: { cookies: { name: string; value: string; options: CookieOptions }[]; cabecalhos: Record<string, string> } = { cookies: [], cabecalhos: {} };
  const supabase = createServerClient(env.supabaseUrl, env.chavePublica, {
    cookies: {
      getAll: () => request.cookies.getAll(),
      setAll(novos, cabecalhos) {
        // Na requisição, para esta mesma página ler o token novo; na resposta, para o navegador.
        for (const { name, value } of novos) request.cookies.set(name, value);
        saida.cookies.push(...novos);
        Object.assign(saida.cabecalhos, cabecalhos);
      },
    },
  });
  // Nada entre criar o cliente e getClaims(): é ele que renova.
  try { await supabase.auth.getClaims(); } catch { /* sem rede: a página confere de novo */ }
  return saida;
}
