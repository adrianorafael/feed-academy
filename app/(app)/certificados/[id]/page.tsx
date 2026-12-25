import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { LeitorPdf } from '@/components/leitor-pdf';
import { Cabecalho, Copiar, Migalhas } from '@/components/ui';
import { mostrarCodigo } from '@/lib/dominio/certificado';
import { env } from '@/lib/env';
import { ok } from '@/lib/erros';
import { horas, quando } from '@/lib/formatos';
import { uuidDe } from '@/lib/pagina';
import { exigirPerfil } from '@/lib/sessao';

export const metadata: Metadata = { title: 'Certificado' };
export default async function Pagina({ params }: { params: Promise<{ id: string }> }) {
  const { db, eu } = await exigirPerfil('aluno', 'administrador');
  const c = ok(await db.from('certificados').select('id, codigo, aluno_id, aluno_nome, curso_titulo, carga_horaria, concluido_em').eq('id', uuidDe((await params).id)).maybeSingle()) as { id: string; codigo: string; aluno_id: string; aluno_nome: string; curso_titulo: string; carga_horaria: number; concluido_em: string } | null;
  if (!c) notFound();
  const endereco = `${env.urlBase}/validar-certificado/${c.codigo}`;
  return (<>
    <Migalhas itens={[c.aluno_id === eu.id ? ['/meu-aprendizado', 'Meu aprendizado'] : ['/administracao/relatorios/certificados', 'Certificados']]} atual="Certificado" />
    <Cabecalho titulo="Certificado" sub={c.curso_titulo} />
    <div className="duas">
      <LeitorPdf deitado titulo={`Certificado de ${c.aluno_nome}`} url={`/certificados/${c.id}/pdf`} />
      <aside className="cartao corpo pilha"><dl className="ficha"><dt>Aluno</dt><dd>{c.aluno_nome}</dd><dt>Carga horária</dt><dd>{horas(c.carga_horaria)}</dd><dt>Conclusão</dt><dd>{quando(c.concluido_em)}</dd><dt>Código</dt><dd className="mono">{mostrarCodigo(c.codigo)}</dd></dl><p className="sec">Quem receber este certificado pode conferir se ele é verdadeiro no endereço de validação.</p><span><Copiar texto={endereco} rotulo="Copiar endereço de validação" /></span></aside>
    </div>
  </>);
}
