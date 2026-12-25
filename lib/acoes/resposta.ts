import 'server-only';
import { revalidatePath } from 'next/cache';
import { ZodError } from 'zod';
import { ErroParaAPessoa } from '@/lib/erros';
import { codigoDoErro, registro } from '@/lib/registro';
import { lerSessao, type Perfil } from '@/lib/sessao';

export type Resposta<T extends object = object> = ({ ok: true } & T) | { ok: false; erro: string; campo?: string };
type Sessao = NonNullable<Awaited<ReturnType<typeof lerSessao>>>;

/** Toda ação passa por aqui: confere sessão e perfil, traduz o erro e nunca derruba a tela, com o que a pessoa digitou. */
export async function agir<T extends object = object>(perfis: Perfil[], fazer: (s: Sessao) => Promise<T | void>, o: { semAtualizar?: boolean } = {}): Promise<Resposta<T>> {
  try {
    const s = await lerSessao();
    if (!s || s.eu.trocar_senha) return { ok: false, erro: 'Sua sessão terminou. Entre de novo em outra aba e repita aqui.' };
    if (!perfis.some((p) => s.eu.perfis.includes(p))) return { ok: false, erro: 'Você não tem permissão para isto.' };
    const r = await fazer(s);
    if (!o.semAtualizar) revalidatePath('/', 'layout');
    return { ok: true, ...(r ?? ({} as T)) };
  } catch (e) {
    if (e instanceof ErroParaAPessoa) return { ok: false, erro: e.message };
    if (e instanceof ZodError) { const p = e.issues[0]; return { ok: false, erro: p?.message ?? 'Confira os dados.', ...(typeof p?.path[0] === 'string' ? { campo: p.path[0] } : {}) }; }
    registro.erro('acao_falhou', { codigo: codigoDoErro(e) });
    return { ok: false, erro: 'Algo deu errado do nosso lado. Nada foi gravado. Tente de novo.' };
  }
}
