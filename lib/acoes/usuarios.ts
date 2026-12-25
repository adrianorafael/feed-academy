'use server';
import { randomInt } from 'node:crypto';
import { z } from 'zod';
import { Email, Nome, Uuid } from '@/lib/dominio/campos';
import { ErroParaAPessoa, ok } from '@/lib/erros';
import { registro } from '@/lib/registro';
import { clienteAdmin } from '@/lib/supabase/admin';
import { agir, type Resposta } from './resposta';

const Dados = z.object({ nome: Nome, email: Email, perfis: z.array(z.enum(['administrador', 'produtor', 'aluno'])).min(1, 'Escolha ao menos um perfil.') });
/** Sem letras que se confundem. 16 de 54 símbolos passam de 90 bits. */
const LETRAS = 'abcdefghijkmnpqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const provisoria = () => Array.from({ length: 16 }, () => LETRAS[randomInt(LETRAS.length)]).join('').replace(/(.{4})(?=.)/g, '$1-');
/** Barra também no Auth: a conta desativada nem renova o token. */
const BARRADA = '876000h';
function doAuth(error: { code?: string | undefined } | null) {
  if (!error) return;
  if (error.code === 'email_exists') throw new ErroParaAPessoa('Já existe uma conta com este e-mail.', 'email_exists');
  throw Object.assign(new Error('Falha no Auth'), { code: error.code });
}

export async function criarUsuario(entrada: unknown): Promise<Resposta<{ senha: string }>> {
  return agir(['administrador'], async ({ db }) => {
    const d = Dados.parse(entrada);
    const admin = clienteAdmin();
    const senha = provisoria();
    const { data, error } = await admin.auth.admin.createUser({ email: d.email, password: senha, email_confirm: true });
    doAuth(error);
    const id = data.user!.id;
    try { ok(await db.rpc('salvar_usuario', { p_id: id, p_nome: d.nome, p_perfis: d.perfis, p_ativo: true })); } catch (e) { await admin.auth.admin.deleteUser(id); throw e; }
    return { senha };
  });
}
export async function editarUsuario(entrada: unknown): Promise<Resposta> {
  return agir(['administrador'], async ({ db }) => {
    const d = Dados.extend({ id: Uuid, ativo: z.boolean() }).parse(entrada);
    const antes = ok(await db.from('perfis').select('email').eq('id', d.id).single()) as { email: string };
    const admin = clienteAdmin();
    if (antes.email !== d.email) doAuth((await admin.auth.admin.updateUserById(d.id, { email: d.email, email_confirm: true })).error);
    // O banco decide primeiro, com a regra do último Administrador; o Auth acompanha.
    ok(await db.rpc('salvar_usuario', { p_id: d.id, p_nome: d.nome, p_perfis: d.perfis, p_ativo: d.ativo }));
    doAuth((await admin.auth.admin.updateUserById(d.id, { ban_duration: d.ativo ? 'none' : BARRADA })).error);
  });
}
export async function gerarSenhaProvisoria(id: unknown): Promise<Resposta<{ senha: string }>> {
  return agir(['administrador'], async ({ db, eu }) => {
    const alvo = Uuid.parse(id);
    if (alvo === eu.id) throw new ErroParaAPessoa('Troque a própria senha em Minha conta.', 'propria');
    const senha = provisoria();
    doAuth((await clienteAdmin().auth.admin.updateUserById(alvo, { password: senha })).error);
    ok(await db.rpc('marcar_senha_provisoria', { p_id: alvo }));
    return { senha };
  });
}
export async function excluirUsuario(id: unknown): Promise<Resposta> {
  return agir(['administrador'], async ({ db }) => {
    const alvo = Uuid.parse(id);
    ok(await db.rpc('excluir_usuario', { p_id: alvo }));
    const { error } = await clienteAdmin().auth.admin.deleteUser(alvo);
    // Sem perfil a conta já não entra. Só sobra o e-mail ocupado no Auth.
    if (error) registro.erro('conta_sem_perfil_no_auth', { codigo: error.code ?? 'sem_codigo', conta: alvo });
  });
}
