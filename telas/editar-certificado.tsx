'use client';
import { useEffect, useRef, useState } from 'react';
import { LeitorPdf } from '@/components/leitor-pdf';
import { useRecado } from '@/components/moldura';
import { Area, Botao, Campo, Texto } from '@/components/ui';
import { previaDoCertificado, salvarLayout } from '@/lib/acoes/administracao';
import { CAMPOS, type Layout } from '@/lib/dominio/certificado';
import { CampoDeArquivo } from './campo-de-arquivo';
import { Aviso, useEnvio } from './formulario';
import { useAvisoAoSair } from './sair-sem-salvar';
import { tentar } from './tentar';

export function EditarCertificado({ curso, inicial }: { curso: number; inicial: Layout }) {
  const avisar = useRecado();
  const e = useEnvio(['texto']);
  const [l, setL] = useState(inicial);
  const [mudou, setMudou] = useState(false);
  const [previa, setPrevia] = useState<{ dados: Uint8Array } | { erro: string } | null>(null);
  const texto = useRef<HTMLDivElement>(null);
  const m = (x: Partial<Layout>) => { setL((v) => ({ ...v, ...x })); setMudou(true); };
  useAvisoAoSair(mudou);
  // Espera a pessoa parar de digitar. Resposta velha não passa na frente da nova.
  useEffect(() => {
    let vale = true;
    const t = setTimeout(async () => { const r = await tentar(previaDoCertificado(curso, l)); if (vale) setPrevia(r.ok ? { dados: Uint8Array.from(atob(r.pdf), (c) => c.charCodeAt(0)) } : { erro: r.erro }); }, 700);
    return () => { vale = false; clearTimeout(t); };
  }, [curso, l]);
  const inserir = (campo: string) => {
    const a = texto.current?.querySelector('textarea');
    const de = a?.selectionStart ?? l.texto.length, ate = a?.selectionEnd ?? de, novo = `{{${campo}}}`;
    m({ texto: l.texto.slice(0, de) + novo + l.texto.slice(ate) });
    requestAnimationFrame(() => { a?.focus(); a?.setSelectionRange(de + novo.length, de + novo.length); });
  };
  const imagem = (campo: 'fundo' | 'logo' | 'assinatura', rotulo: string, ajuda: string) => <CampoDeArquivo rotulo={rotulo} aceita="image/jpeg,image/png" ajuda={ajuda} destino={{ curso, trilha: null, uso: 'certificado' }} temArquivo={!!l[campo]} aoEnviar={(id) => m({ [campo]: id })} aoTirar={() => m({ [campo]: null })} />;
  const cor = (campo: 'cor_texto' | 'cor_destaque', rotulo: string) => <Campo rotulo={rotulo}>{(a) => <input type="color" className="controle cor" value={l[campo]} onChange={(ev) => m({ [campo]: ev.target.value })} {...a} />}</Campo>;
  return (
    <form className="pilha" noValidate onSubmit={(ev) => { ev.preventDefault(); if (!e.fazendo) e.enviar(() => salvarLayout(curso, l), () => { setMudou(false); avisar('Certificado salvo. Vale para os próximos emitidos.'); }); }}>
      <div className="metades">
        <section className="cartao corpo pilha" aria-label="Layout">
          <Texto rotulo="Título" maxLength={120} value={l.titulo} onValor={(titulo) => m({ titulo })} />
          <div ref={texto} className="pilha-p"><Area rotulo="Texto" rows={5} maxLength={1000} value={l.texto} onValor={(v) => m({ texto: v })} erro={e.doCampo('texto')} />
            <div className="etiquetas"><span className="sec t-legenda">Inserir:</span>{Object.entries(CAMPOS).map(([c, nome]) => <Botao key={c} tipo="terciario" onClick={() => inserir(c)}>{nome}</Botao>)}</div></div>
          <Texto rotulo="Rodapé (opcional)" ajuda="O código e o endereço de validação saem sempre no fim da página." maxLength={300} value={l.rodape} onValor={(rodape) => m({ rodape })} />
          <div className="grade-campos"><Texto rotulo="Quem assina (opcional)" maxLength={120} value={l.assinante} onValor={(assinante) => m({ assinante })} /><Texto rotulo="Cargo (opcional)" maxLength={120} value={l.cargo} onValor={(cargo) => m({ cargo })} /></div>
          {imagem('assinatura', 'Imagem da assinatura', 'PNG com fundo transparente fica melhor.')}
          {imagem('logo', 'Logotipo', 'Fica no alto, ao centro.')}
          {imagem('fundo', 'Fundo', 'Ocupa a página inteira, em A4 deitado. Sem fundo, sai uma moldura.')}
          <div className="fila gap-6">{cor('cor_destaque', 'Cor do título')}{cor('cor_texto', 'Cor do texto')}</div>
        </section>
        <section className="pilha" aria-label="Prévia"><h2 className="t-titulo-4">Prévia com dados de exemplo</h2>
          {previa && 'erro' in previa ? <Aviso texto={previa.erro} /> : previa ? <LeitorPdf deitado titulo="Prévia do certificado" dados={previa.dados} /> : <div className="esqueleto previa-certificado" role="status"><span className="visualmente-oculto">Montando a prévia</span></div>}</section>
      </div>
      <Aviso texto={e.geral} />
      <div className="barra-de-salvar"><span className="sec" role="status">{mudou ? 'Há mudanças por salvar' : 'Tudo salvo'}</span><Botao tipo="primario" type="submit" carregando={e.fazendo}>Salvar certificado</Botao></div>
    </form>
  );
}
