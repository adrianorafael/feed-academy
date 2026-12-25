import 'server-only';
import { createServerClient } from '@supabase/ssr';
import { cookies } from 'next/headers';
import { env } from '@/lib/env';

/** Cliente da pessoa: chave publicável e os cookies dela. A RLS vale. */
export async function clienteDaPessoa() {
  const loja = await cookies();
  return createServerClient(env.supabaseUrl, env.chavePublica, {
    cookies: {
      getAll: () => loja.getAll(),
      setAll(novos) {
        // Página não grava cookie e o Next lança; quem renova é o proxy.
        try { for (const { name, value, options } of novos) loja.set(name, value, options); } catch { /* página */ }
      },
    },
  });
}
