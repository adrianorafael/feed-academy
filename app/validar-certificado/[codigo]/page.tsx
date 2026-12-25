import type { Metadata } from 'next';
import { Publica } from '@/components/publica';
import { BotaoLink, Cabecalho, Faixa } from '@/components/ui';
import { lerCodigo } from '@/lib/dominio/certificado';
import { ok } from '@/lib/erros';
import { quando } from '@/lib/formatos';
import { dentroDoLimite, ipDaVez } from '@/lib/limite';
import { clienteAdmin } from '@/lib/supabase/admin';

export const metadata: Metadata = { title: 'Validar certificado' };
/** Só nome, curso e data. O código tem 128 bits sorteados: não se chega a outro tentando. */
export default async function Pagina({ params }: { params: Promise<{ codigo: string }> }) {
  const codigo = lerCodigo((await params).codigo);
  const cabe = await dentroDoLimite(`validar:${await ipDaVez()}`, 60, 600);
  const [c] = codigo && cabe ? ok(await clienteAdmin().rpc('validar_certificado', { p_codigo: codigo })) as { aluno: string; curso: string; data: string }[] : [];
  return (
    <Publica>
      <Cabecalho titulo="Validar certificado" />
      {!cabe ? <Faixa tom="alerta" icone="atencao"><span>Foram muitas consultas seguidas. Espere dez minutos e tente de novo.</span></Faixa>
        : c ? <><Faixa tom="sucesso" icone="ok"><strong>Certificado válido</strong></Faixa><section className="cartao corpo"><dl className="ficha"><dt>Aluno</dt><dd>{c.aluno}</dd><dt>Curso</dt><dd>{c.curso}</dd><dt>Conclusão</dt><dd>{quando(c.data)}</dd></dl></section></>
          : <Faixa tom="critico" icone="erro"><span>Nenhum certificado tem este código. Confira se ele foi copiado inteiro.</span></Faixa>}
      <span><BotaoLink href="/validar-certificado">Validar outro código</BotaoLink></span>
    </Publica>
  );
}
