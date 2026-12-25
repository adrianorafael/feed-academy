'use client';
import { useState, useTransition, type ReactNode } from 'react';
import { Botao, Dialogo, Faixa } from '@/components/ui';
import type { Resposta } from '@/lib/acoes/resposta';
import { tentar } from './tentar';

type Erro = { erro: string; campo?: string } | null;
/** Envia, guarda o erro e diz se está em andamento. */
export function useEnvio(campos: readonly string[] = []) {
  const [erro, setErro] = useState<Erro>(null);
  const [fazendo, comecar] = useTransition();
  return {
    fazendo, setErro,
    enviar: <T extends object>(acao: () => Promise<Resposta<T>>, depois?: (r: { ok: true } & T) => void) => comecar(async () => { const r = await tentar(acao()); if (r.ok) { setErro(null); depois?.(r); } else setErro(r); }),
    doCampo: (c: string) => (erro?.campo === c ? erro.erro : undefined),
    geral: erro && !campos.includes(erro.campo ?? '') ? erro.erro : null,
  };
}
export const Aviso = ({ texto }: { texto: string | null }) => (texto ? <Faixa tom="critico" icone="erro"><span role="alert">{texto}</span></Faixa> : null);

/** Formulário em diálogo: envia, mostra o erro no campo certo e fecha. */
export function Formulario<T extends object>({ titulo, botao = 'Salvar', campos = [], enviar, aoConcluir, aoFechar, children, largo }: { titulo: string; botao?: string; campos?: readonly string[]; enviar: () => Promise<Resposta<T>>; aoConcluir?: (r: { ok: true } & T) => void; aoFechar: () => void; children: (erro: (campo: string) => string | undefined) => ReactNode; largo?: boolean }) {
  const e = useEnvio(campos);
  return (
    <Dialogo titulo={titulo} aoFechar={aoFechar} {...(largo ? { largo } : {})}>
      <form className="pilha" noValidate onSubmit={(ev) => { ev.preventDefault(); ev.stopPropagation(); if (!e.fazendo) e.enviar(enviar, (r) => { aoFechar(); aoConcluir?.(r); }); }}>
        <Aviso texto={e.geral} />
        {children(e.doCampo)}
        <div className="botoes acoes"><Botao onClick={aoFechar}>Cancelar</Botao><Botao tipo="primario" type="submit" carregando={e.fazendo}>{botao}</Botao></div>
      </form>
    </Dialogo>
  );
}
/** Ação que não tem volta pede confirmação, dizendo o que vai acontecer. */
export function Confirmar({ titulo, botao, acao, aoConcluir, aoFechar, children }: { titulo: string; botao: string; acao: () => Promise<Resposta>; aoConcluir?: () => void; aoFechar: () => void; children: ReactNode }) {
  const e = useEnvio();
  return (
    <Dialogo titulo={titulo} aoFechar={aoFechar}>
      <div className="pilha"><Aviso texto={e.geral} />{children}
        <div className="botoes acoes"><Botao onClick={aoFechar}>Voltar</Botao><Botao tipo="critico" carregando={e.fazendo} onClick={() => e.enviar(acao, () => { aoFechar(); aoConcluir?.(); })}>{botao}</Botao></div></div>
    </Dialogo>
  );
}
