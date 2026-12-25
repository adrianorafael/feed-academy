import { confirmarEnvio, prepararEnvio } from '@/lib/acoes/conteudos';
import { LIMITE_IMAGEM, LIMITE_PDF } from '@/lib/dominio/arquivo';
import { tentar } from './tentar';

export type Destino = { curso: number | null; trilha: number | null; uso: 'capa' | 'conteudo' | 'certificado' };
/** O navegador envia direto ao Storage, com o andamento. O servidor confere o arquivo no fim. */
export async function enviarArquivo(a: File, destino: Destino, andamento: (porcento: number) => void): Promise<{ id: string } | { erro: string }> {
  const pdf = a.type === 'application/pdf';
  if (!pdf && !['image/jpeg', 'image/png', ...(destino.uso === 'certificado' ? [] : ['image/webp'])].includes(a.type)) return { erro: destino.uso === 'certificado' ? 'Use uma imagem JPG ou PNG.' : destino.uso === 'capa' ? 'Use uma imagem JPG, PNG ou WebP.' : 'Este formato não é aceito.' };
  if (a.size > (pdf ? LIMITE_PDF : LIMITE_IMAGEM)) return { erro: pdf ? 'O PDF pode ter até 50 MB.' : 'A imagem pode ter até 5 MB.' };
  const p = await tentar(prepararEnvio({ ...destino, mime: a.type, nome: a.name, tamanho: a.size }));
  if (!p.ok) return { erro: p.erro };
  const chegou = await new Promise<boolean>((fim) => {
    const x = new XMLHttpRequest();
    x.open('PUT', p.url);
    x.setRequestHeader('content-type', a.type);
    x.upload.onprogress = (e) => { if (e.lengthComputable) andamento(Math.round((e.loaded * 100) / e.total)); };
    x.onload = () => fim(x.status >= 200 && x.status < 300);
    x.onerror = x.onabort = () => fim(false);
    x.send(a);
  });
  if (!chegou) return { erro: 'O envio foi interrompido. Confira a conexão e tente de novo.' };
  const c = await tentar(confirmarEnvio(p.id));
  return c.ok ? { id: p.id } : { erro: c.erro };
}
