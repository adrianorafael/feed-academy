/** CSP por requisição, caixa da URL e renovação da sessão. Não é barreira de autorização. */
import { NextResponse, type NextRequest } from 'next/server';
import { env } from '@/lib/env';
import { cabecalhoCsp, gerarNonce, montarCsp } from '@/lib/seguranca/csp';
import { renovarSessao } from '@/lib/supabase/renovar';

export async function proxy(request: NextRequest) {
  const { pathname, search } = request.nextUrl;
  if (request.method === 'GET' && !pathname.includes('%') && pathname !== pathname.toLowerCase()) {
    const u = request.nextUrl.clone();
    u.pathname = pathname.toLowerCase();
    return NextResponse.redirect(u, 308);
  }
  const csp = montarCsp(gerarNonce(), env.supabaseUrl);
  const sessao = await renovarSessao(request);
  const h = new Headers(request.headers);
  h.set(cabecalhoCsp(env.dev), csp);
  h.set('x-academy-caminho', pathname + search);
  const r = NextResponse.next({ request: { headers: h } });
  for (const { name, value, options } of sessao.cookies) r.cookies.set(name, value, options);
  for (const [k, v] of Object.entries(sessao.cabecalhos)) r.headers.set(k, v);
  r.headers.set(cabecalhoCsp(env.dev), csp);
  return r;
}
export const config = { matcher: ['/((?!_next/static/[\\w./~-]+$|_next/image$|apple-icon\\.png$|icon\\.svg$|fontes/[\\w.-]+$|marca/[\\w.-]+$|pdfjs/[\\w./-]+$).*)'] };
