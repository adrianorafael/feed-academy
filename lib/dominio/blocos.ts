/**
 * Blocos de uma página de conteúdo. O texto é o JSON do editor, conferido nó a
 * nó: o que não está na lista não grava e não aparece. Nunca há HTML cru.
 */
import { z } from 'zod';

const uuid = z.string().regex(/^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/);
/** http, https, mailto e caminho deste site. `javascript:` e parentes ficam de fora. */
export const linkSeguro = (v: unknown): v is string => typeof v === 'string' && v.length <= 2000 && (/^\/(?![/\\])/.test(v) || (URL.canParse(v) && ['http:', 'https:', 'mailto:'].includes(new URL(v).protocol)));

export type Marca = { type: 'bold' | 'italic' | 'underline' | 'strike' | 'code' } | { type: 'link'; attrs: { href: string } };
export type No = { type: string; text?: string | undefined; attrs?: { level?: number | undefined; start?: number | undefined } | undefined; marks?: Marca[] | undefined; content?: No[] | undefined };
const Marca = z.union([
  z.object({ type: z.enum(['bold', 'italic', 'underline', 'strike', 'code']) }),
  z.object({ type: z.literal('link'), attrs: z.object({ href: z.string().refine(linkSeguro) }) }),
]);
const TIPOS = ['paragraph', 'heading', 'bulletList', 'orderedList', 'listItem', 'blockquote', 'hardBreak', 'horizontalRule', 'codeBlock', 'text'] as const;
const No: z.ZodType<No> = z.lazy(() => z.object({
  type: z.enum(TIPOS), text: z.string().max(100_000).optional(),
  attrs: z.object({ level: z.number().int().min(2).max(4).optional(), start: z.number().int().min(0).max(1_000_000).optional() }).nullish().transform((v) => v ?? undefined),
  marks: z.array(Marca).max(6).optional(), content: z.array(No).max(5000).optional(),
}));
const Documento = z.object({ type: z.literal('doc'), content: z.array(No).max(5000).default([]) });
export type Documento = z.infer<typeof Documento>;

const base = { id: uuid };
const lado = z.number().int().min(1).max(100_000).optional();
export const Bloco = z.discriminatedUnion('tipo', [
  z.object({ ...base, tipo: z.literal('texto'), doc: Documento }),
  z.object({ ...base, tipo: z.literal('video'), conta: z.string().regex(/^customer-[a-z0-9]{1,40}$/).nullable(), video: z.string().regex(/^[0-9a-f]{32}$/), titulo: z.string().trim().max(160) }),
  z.object({ ...base, tipo: z.literal('imagem'), arquivo: uuid, alternativo: z.string().trim().max(500), legenda: z.string().trim().max(300),
    // Em pixels. Reservam o lugar da imagem: sem eles, a página pula quando ela chega.
    largura: lado, altura: lado }),
  z.object({ ...base, tipo: z.literal('pdf'), arquivo: uuid, titulo: z.string().trim().max(160) }),
]);
export type Bloco = z.infer<typeof Bloco>;
export const Blocos = z.array(Bloco).max(200);
/** Leitura tolerante: bloco estranho some e o resto da página abre. */
export const lerBlocos = (v: unknown): Bloco[] => (Array.isArray(v) ? v.flatMap((b) => { const r = Bloco.safeParse(b); return r.success ? [r.data] : []; }) : []);

/**
 * O vídeo do Stream a partir do que a pessoa colar: endereço do player, da
 * página do vídeo, código de incorporação ou só o identificador.
 */
export function lerVideo(texto: string): { conta: string | null; video: string } | null {
  const t = texto.trim();
  if (/^[0-9a-f]{32}$/i.test(t)) return { conta: null, video: t.toLowerCase() };
  const m = /https:\/\/([a-z0-9.-]+)\/(?:embed\/)?([0-9a-f]{32})(?![0-9a-f])/i.exec(t);
  if (!m) return null;
  const casa = m[1]!.toLowerCase();
  const conta = /^(customer-[a-z0-9]{1,40})\.cloudflarestream\.com$/.exec(casa)?.[1] ?? null;
  return conta || ['iframe.cloudflarestream.com', 'watch.cloudflarestream.com', 'iframe.videodelivery.net', 'watch.videodelivery.net', 'videodelivery.net'].includes(casa) ? { conta, video: m[2]!.toLowerCase() } : null;
}
/** Endereço do player, montado só aqui e só com partes conferidas. */
export const enderecoDoVideo = (b: { conta: string | null; video: string }) => `https://${b.conta ?? 'iframe'}.cloudflarestream.com/${b.video}${b.conta ? '/iframe' : ''}`;
