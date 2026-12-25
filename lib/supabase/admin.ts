import 'server-only';
import { createClient } from '@supabase/supabase-js';
import { env } from '@/lib/env';

const semSessao = { auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false } };
/** IGNORA a RLS. Só para contas do Auth, Storage, limite de taxa e validação pública, sempre depois de conferir quem pede. */
export const clienteAdmin = () => createClient(env.supabaseUrl, env.chaveSecreta, semSessao);
/** Chave publicável sem cookies: para conferir uma senha ou pedir recuperação sem mexer na sessão. */
export const clienteAvulso = () => createClient(env.supabaseUrl, env.chavePublica, semSessao);
