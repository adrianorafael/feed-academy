import 'server-only';
import { createHash } from 'node:crypto';
import { headers } from 'next/headers';
import { ok } from './erros';
import { chaveDoIp, ipDoCliente } from './seguranca/ip';
import { clienteAdmin } from './supabase/admin';

/** Conta no banco, que todas as instâncias dividem. A chave vai em resumo: tem IP ou e-mail dentro. */
export const dentroDoLimite = async (chave: string, maximo: number, janelaSeg: number): Promise<boolean> =>
  ok(await clienteAdmin().rpc('dentro_do_limite', { p_chave: createHash('sha256').update(chave).digest('hex'), p_maximo: maximo, p_janela_seg: janelaSeg })) as boolean;
export async function ipDaVez(): Promise<string> { const ip = ipDoCliente(await headers()); return ip ? chaveDoIp(ip) : 'desconhecido'; }
