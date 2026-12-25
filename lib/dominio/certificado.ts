import { z } from 'zod';

const cor = z.string().regex(/^#[0-9a-fA-F]{6}$/);
const arquivo = z.string().regex(/^[0-9a-f-]{36}$/).nullable();
export const Layout = z.object({
  fundo: arquivo, logo: arquivo, assinatura: arquivo,
  titulo: z.string().trim().max(120), texto: z.string().trim().min(1).max(1000), rodape: z.string().trim().max(300),
  assinante: z.string().trim().max(120), cargo: z.string().trim().max(120), cor_texto: cor, cor_destaque: cor,
});
export type Layout = z.infer<typeof Layout>;
export type Dados = { aluno: string; curso: string; carga_horaria: string; data: string; codigo: string };
export const CAMPOS: Record<keyof Dados, string> = { aluno: 'Nome do aluno', curso: 'Curso', carga_horaria: 'Carga horária', data: 'Data de conclusão', codigo: 'Código de validação' };

/** Troca `{{campo}}` pelo valor. Campo desconhecido fica como está, para a pessoa ver o erro na prévia. */
export const preencher = (texto: string, d: Dados): string => texto.replace(/\{\{\s*(\w+)\s*\}\}/g, (tudo, c: string) => (c in CAMPOS ? d[c as keyof Dados] : tudo));
export const camposDesconhecidos = (texto: string): string[] => [...texto.matchAll(/\{\{\s*([^}]*?)\s*\}\}/g)].map((m) => m[1]!).filter((c) => !(c in CAMPOS));

/** `A1B2C3D4-...`: quatro grupos de oito, mais fácil de ler e digitar. */
export const mostrarCodigo = (c: string) => c.toUpperCase().match(/.{1,8}/g)?.join('-') ?? '';
export function lerCodigo(v: string): string | null { const c = v.replace(/[\s-]/g, '').toLowerCase(); return /^[0-9a-f]{32}$/.test(c) ? c : null; }
