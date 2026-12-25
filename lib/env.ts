/** Único lugar que lê process.env. Falta de variável derruba a subida com o nome dela, sem valor. */
import { z } from 'zod';

const bruto = process.env;
const Esquema = z.object({
  /** Endereço público, sem barra no fim. Na Vercel, sem APP_URL, vale o domínio de produção. */
  APP_URL: z.url({ protocol: /^https?$/ }).transform((v) => v.replace(/\/+$/, '')),
  NEXT_PUBLIC_SUPABASE_URL: z.url({ protocol: /^https?$/ }),
  NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: z.string().min(1),
  SUPABASE_SECRET_KEY: z.string().regex(/^(sb_secret_|eyJ)/),
});
const r = Esquema.safeParse({
  ...bruto,
  APP_URL: bruto.APP_URL || (bruto.VERCEL_ENV === 'preview' && bruto.VERCEL_BRANCH_URL ? `https://${bruto.VERCEL_BRANCH_URL}` : bruto.VERCEL_PROJECT_PRODUCTION_URL ? `https://${bruto.VERCEL_PROJECT_PRODUCTION_URL}` : undefined),
});
if (!r.success) throw new Error(`Configuração incompleta: ${r.error.issues.map((i) => i.path.join('.')).join(', ')}. Veja o .env.example.`);

export const env = {
  dev: bruto.NODE_ENV === 'development',
  urlBase: r.data.APP_URL,
  supabaseUrl: r.data.NEXT_PUBLIC_SUPABASE_URL.replace(/\/+$/, ''),
  chavePublica: r.data.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY,
  /** Ignora a RLS. Só lib/supabase/admin.ts usa. */
  chaveSecreta: r.data.SUPABASE_SECRET_KEY,
  cabecalhoDoIp: bruto.VERCEL ? 'x-vercel-forwarded-for' : null,
};
