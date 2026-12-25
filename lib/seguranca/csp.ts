/** CSP com nonce por requisição. Bloqueia fora do `next dev`, onde o Next precisa de eval. */
export const cabecalhoCsp = (dev: boolean) => (dev ? 'content-security-policy-report-only' : 'content-security-policy');

export const gerarNonce = (): string => btoa(String.fromCharCode(...crypto.getRandomValues(new Uint8Array(16))));

/** Imagens e PDFs vêm do Storage por URL assinada; vídeos, do player do Cloudflare Stream. */
export function montarCsp(nonce: string, supabase: string): string {
  const s = new URL(supabase).origin;
  return ["default-src 'self'", `script-src 'self' 'nonce-${nonce}' 'strict-dynamic'`, `style-src 'self' 'nonce-${nonce}'`, `img-src 'self' data: blob: ${s}`, "font-src 'self' data:",
    `connect-src 'self' ${s}`, 'frame-src https://*.cloudflarestream.com', "worker-src 'self' blob:", "object-src 'none'", "base-uri 'self'", "form-action 'self'", "frame-ancestors 'none'"].join('; ');
}
