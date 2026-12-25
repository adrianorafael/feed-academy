import 'server-only';
import { headers } from 'next/headers';
import { notFound, redirect } from 'next/navigation';
import { cache } from 'react';
import { caminhoSeguro } from './caminho';
import { ok } from './erros';
import { clienteDaPessoa } from './supabase/servidor';

export type Perfil = 'administrador' | 'produtor' | 'aluno';
export type Eu = { id: string; nome: string; email: string; trocar_senha: boolean; perfis: Perfil[] };

/** Token conferido e conta ainda ativa, a cada requisição. O perfil vem do banco, nunca do token. */
export const lerSessao = cache(async () => {
  const db = await clienteDaPessoa();
  const { data } = await db.auth.getClaims();
  if (!data?.claims) return null;
  const eu = ok(await db.rpc('minha_conta')) as Eu | null;
  return eu ? { db, eu } : null;
});
/** Sem sessão, manda entrar e guarda a volta. Com senha provisória, manda trocar. */
export async function exigirSessao(o: { comSenhaProvisoria?: boolean } = {}) {
  const s = await lerSessao();
  if (!s) {
    const volta = caminhoSeguro((await headers()).get('x-academy-caminho'));
    redirect(volta === '/' ? '/entrar' : `/entrar?volta=${encodeURIComponent(volta)}`);
  }
  if (s.eu.trocar_senha && !o.comSenhaProvisoria) redirect('/trocar-senha');
  return s;
}
/** Quem não tem o perfil recebe a resposta de página inexistente. */
export async function exigirPerfil(...perfis: Perfil[]) {
  const s = await exigirSessao();
  if (!perfis.some((p) => s.eu.perfis.includes(p))) notFound();
  return s;
}
/** A primeira tela de cada perfil. */
export const inicioDe = (eu: Eu) => (eu.perfis.includes('aluno') ? '/' : eu.perfis.includes('administrador') ? '/administracao' : '/producao');
