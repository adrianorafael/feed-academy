/**
 * Cria o primeiro Administrador, com senha provisória que ele troca ao entrar.
 * Rodar de novo não muda nada se já houver um Administrador ativo.
 * Uso: npm run db:seed (lê .env.local)
 */
import { createClient } from '@supabase/supabase-js';

const { NEXT_PUBLIC_SUPABASE_URL: url, SUPABASE_SECRET_KEY: chave, ADMIN_EMAIL: email, ADMIN_NOME: nome, ADMIN_SENHA_INICIAL: password } = process.env;
const faltam = Object.entries({ NEXT_PUBLIC_SUPABASE_URL: url, SUPABASE_SECRET_KEY: chave, ADMIN_EMAIL: email, ADMIN_NOME: nome, ADMIN_SENHA_INICIAL: password }).filter(([, v]) => !v).map(([k]) => k);
if (faltam.length) { console.error(`Faltam no .env.local: ${faltam.join(', ')}.`); process.exit(1); }
if (password.length < 12) { console.error('ADMIN_SENHA_INICIAL precisa de 12 caracteres ou mais.'); process.exit(1); }
const db = createClient(url, chave, { auth: { persistSession: false, autoRefreshToken: false } });
const ok = ({ data, error }, passo) => { if (error) { console.error(`Falhou em ${passo}: ${error.code ?? error.message}`); process.exit(1); } return data; };

const admins = ok(await db.from('perfis').select('id, papeis_usuario!inner(perfil)').eq('ativo', true).eq('papeis_usuario.perfil', 'administrador').limit(1), 'ler os Administradores');
if (admins.length) { console.log('Já existe um Administrador ativo. Nada mudou.'); process.exit(0); }
const { user } = ok(await db.auth.admin.createUser({ email, password, email_confirm: true }), 'criar a conta');
ok(await db.from('perfis').insert({ id: user.id, nome, email: email.trim().toLowerCase() }), 'criar o perfil');
ok(await db.from('papeis_usuario').insert({ usuario_id: user.id, perfil: 'administrador' }), 'dar o perfil de Administrador');
console.log('Administrador criado. Entre com a senha inicial, troque-a e apague as variáveis ADMIN_*.');
