'use client';
import { useId, useRef, useState } from 'react';
import { Botao, Icone } from '@/components/ui';
import { enviarArquivo, type Destino } from './enviar';

/** Botão de envio com andamento e erro. Avisa quem usa quando começa e termina. */
export function CampoDeArquivo({ rotulo, aceita, destino, temArquivo, aoEnviar, aoTirar, ajuda, aoOcupar }: { rotulo: string; aceita: string; destino: Destino; temArquivo: boolean; aoEnviar: (id: string, nome: string) => void; aoTirar?: () => void; ajuda?: string; aoOcupar?: (sim: boolean) => void }) {
  const ref = useRef<HTMLInputElement>(null);
  const id = useId();
  const [andamento, setAndamento] = useState<number | null>(null);
  const [erro, setErro] = useState('');
  const enviar = async (a: File) => {
    setErro(''); setAndamento(0); aoOcupar?.(true);
    const r = await enviarArquivo(a, destino, setAndamento);
    setAndamento(null); aoOcupar?.(false);
    if ('erro' in r) setErro(r.erro); else aoEnviar(r.id, a.name);
  };
  return (
    <div className="campo"><label className="campo-rotulo" htmlFor={id}>{rotulo}</label>
      <input ref={ref} id={id} type="file" className="visualmente-oculto" tabIndex={-1} accept={aceita} onChange={(e) => { const a = e.target.files?.[0]; e.target.value = ''; if (a) void enviar(a); }} />
      <div className="acoes"><Botao icone="enviar" carregando={andamento !== null} aria-label={`${temArquivo ? 'Trocar' : 'Escolher'} arquivo: ${rotulo}`} onClick={() => ref.current?.click()}>{andamento !== null ? andamento < 100 ? `Enviando, ${andamento}%` : 'Conferindo' : temArquivo ? 'Trocar arquivo' : 'Escolher arquivo'}</Botao>{temArquivo && aoTirar && andamento === null && <Botao tipo="terciario" onClick={aoTirar}>Tirar</Botao>}</div>
      {erro ? <p className="erro-campo" role="alert"><Icone nome="erro" tamanho={16} />{erro}</p> : ajuda && <p className="ajuda">{ajuda}</p>}
    </div>
  );
}
