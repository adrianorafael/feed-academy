'use server';
/** Entrar, sair, recuperar e trocar a senha. */
import { redirect } from 'next/navigation';
import { caminhoSeguro } from '@/lib/caminho';
import { Email, Senha } from '@/lib/dominio/campos';
import { ok } from '@/lib/erros';
import { dentroDoLimite, ipDaVez } from '@/lib/limite';
import { codigoDoErro, registro } from '@/lib/registro';
import { inicioDe, lerSessao, type Eu } from '@/lib/sessao';
import { clienteAvulso } from '@/lib/supabase/admin';
import { clienteDaPessoa } from '@/lib/supabase/servidor';

export type EstadoDoFormulario = { erro?: string; campo?: string; feito?: boolean; email?: string };
const MUITAS = 'Foram muitas tentativas. Espere 15 minutos e tente de novo.';
const RECUSA = 'E-mail ou senha não conferem, ou a conta está desativada.';
const FALHA = 'Algo deu errado do nosso lado. Tente de novo.';
const texto = (f: FormData, n: string) => { const v = f.get(n); return typeof v === 'string' ? v.slice(0, 1000) : ''; };
/** As duas senhas iguais e dentro da regra, ou o erro no campo certo. */
function novaSenha(f: FormData): { senha: string } | EstadoDoFormulario {
  const r = Senha.safeParse(texto(f, 'senha'));
  if (!r.success) return { erro: r.error.issues[0]!.message, campo: 'senha' };
  return r.data === texto(f, 'repetida') ? { senha: r.data } : { erro: 'As duas senhas precisam ser iguais.', campo: 'repetida' };
}
async function seguro(fazer: () => Promise<EstadoDoFormulario | { ir: string }>): Promise<EstadoDoFormulario> {
  let r;
  try { r = await fazer(); } catch (e) { registro.erro('conta_falhou', { codigo: codigoDoErro(e) }); return { erro: FALHA }; }
  if ('ir' in r) redirect(r.ir);
  return r;
}

export async function entrar(_: EstadoDoFormulario, f: FormData): Promise<EstadoDoFormulario> {
  const email = Email.safeParse(texto(f, 'email'));
  if (!email.success) return { erro: 'Confira o e-mail.', campo: 'email', email: texto(f, 'email') };
  const volta = caminhoSeguro(texto(f, 'volta'));
  return seguro(async () => {
    // Por endereço de rede e por conta: um não protege do outro.
    if (!(await dentroDoLimite(`entrar:ip:${await ipDaVez()}`, 40, 900)) || !(await dentroDoLimite(`entrar:conta:${email.data}`, 10, 900))) return { erro: MUITAS, email: email.data };
    const db = await clienteDaPessoa();
    const { error } = await db.auth.signInWithPassword({ email: email.data, password: texto(f, 'senha') });
    if (error) {
      if (!['invalid_credentials', 'user_banned', 'email_not_confirmed', 'validation_failed'].includes(error.code ?? '')) registro.erro('entrar_falhou', { codigo: error.code ?? 'sem_codigo' });
      return error.status === 429 ? { erro: MUITAS, email: email.data } : { erro: RECUSA, email: email.data };
    }
    const eu = ok(await db.rpc('minha_conta')) as Eu | null;
    if (!eu) { await db.auth.signOut({ scope: 'local' }); return { erro: RECUSA, email: email.data }; }
    return { ir: eu.trocar_senha ? '/trocar-senha' : volta === '/' ? inicioDe(eu) : volta };
  });
}

export async function sair(): Promise<void> {
  const db = await clienteDaPessoa();
  await db.auth.signOut({ scope: 'local' });
  redirect('/entrar');
}

/** A resposta é sempre a mesma, para não revelar quem tem conta. */
export async function pedirRecuperacao(_: EstadoDoFormulario, f: FormData): Promise<EstadoDoFormulario> {
  const email = Email.safeParse(texto(f, 'email'));
  if (!email.success) return { erro: 'Confira o e-mail.', campo: 'email', email: texto(f, 'email') };
  return seguro(async () => {
    if (!(await dentroDoLimite(`recuperar:ip:${await ipDaVez()}`, 10, 900))) return { erro: MUITAS, email: email.data };
    if (await dentroDoLimite(`recuperar:conta:${email.data}`, 3, 900)) {
      const { error } = await clienteAvulso().auth.resetPasswordForEmail(email.data);
      if (error) registro.erro('recuperacao_nao_enviada', { codigo: error.code ?? 'sem_codigo' });
    }
    return { feito: true, email: email.data };
  });
}

/** O código do e-mail só é gasto aqui, no envio: abrir o link, como fazem os leitores de e-mail, não o consome. */
export async function redefinirSenha(_: EstadoDoFormulario, f: FormData): Promise<EstadoDoFormulario> {
  const s = novaSenha(f);
  if (!('senha' in s)) return s;
  const codigo = texto(f, 'codigo');
  return seguro(async () => {
    if (!(await dentroDoLimite(`redefinir:ip:${await ipDaVez()}`, 20, 900))) return { erro: MUITAS };
    const vencido = { erro: 'Este link venceu ou já foi usado. Peça outro na tela de recuperação.' };
    if (!/^[\w-]{20,200}$/.test(codigo)) return vencido;
    const db = await clienteDaPessoa();
    if ((await db.auth.verifyOtp({ type: 'recovery', token_hash: codigo })).error) return vencido;
    const eu = ok(await db.rpc('minha_conta')) as Eu | null;
    const { error } = eu ? await db.auth.updateUser({ password: s.senha }) : { error: null };
    // Igual à atual: a pessoa já sabe a senha, e o link já foi gasto.
    if (!eu || (error && error.code !== 'same_password')) { await db.auth.signOut({ scope: 'local' }); return eu ? { erro: 'Não conseguimos gravar a senha. Peça outro link e tente de novo.' } : vencido; }
    await db.auth.signOut({ scope: 'others' });
    return { ir: error && eu.trocar_senha ? '/trocar-senha' : inicioDe(eu) };
  });
}

/** Primeiro acesso: quem chega aqui acabou de entrar com a senha provisória. */
export async function trocarSenhaProvisoria(_: EstadoDoFormulario, f: FormData): Promise<EstadoDoFormulario> {
  const s = novaSenha(f);
  if (!('senha' in s)) return s;
  return seguro(async () => {
    const sessao = await lerSessao();
    if (!sessao) return { ir: '/entrar' };
    if (!sessao.eu.trocar_senha) return { ir: inicioDe(sessao.eu) };
    return (await gravar(sessao.db, s.senha)) ?? { ir: inicioDe(sessao.eu) };
  });
}
export async function trocarMinhaSenha(_: EstadoDoFormulario, f: FormData): Promise<EstadoDoFormulario> {
  const s = novaSenha(f);
  if (!('senha' in s)) return s;
  return seguro(async () => {
    const sessao = await lerSessao();
    if (!sessao) return { ir: '/entrar' };
    if (!(await dentroDoLimite(`trocar:${sessao.eu.id}`, 10, 900))) return { erro: MUITAS };
    const avulso = clienteAvulso();
    if ((await avulso.auth.signInWithPassword({ email: sessao.eu.email, password: texto(f, 'atual') })).error) return { erro: 'A senha atual não confere.', campo: 'atual' };
    await avulso.auth.signOut({ scope: 'local' });
    return (await gravar(sessao.db, s.senha)) ?? { feito: true };
  });
}
/** Grava e encerra as outras sessões. Devolve o erro, se houver. */
async function gravar(db: Awaited<ReturnType<typeof clienteDaPessoa>>, senha: string): Promise<EstadoDoFormulario | null> {
  const { error } = await db.auth.updateUser({ password: senha });
  if (error) return error.code === 'same_password' ? { erro: 'Escolha uma senha diferente da atual.', campo: 'senha' } : error.code === 'weak_password' ? { erro: 'Esta senha é fraca. Escolha outra.', campo: 'senha' } : { erro: FALHA };
  await db.auth.signOut({ scope: 'others' });
  return null;
}
