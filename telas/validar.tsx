'use client';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { Botao, Texto } from '@/components/ui';
import { lerCodigo } from '@/lib/dominio/certificado';

export function ValidarCodigo() {
  const router = useRouter();
  const [v, setV] = useState('');
  const [erro, setErro] = useState('');
  return <form className="pilha" onSubmit={(e) => { e.preventDefault(); const c = lerCodigo(v); if (c) router.push(`/validar-certificado/${c}`); else setErro('Confira o código: são 32 letras e números, em quatro grupos de oito.'); }}><Texto rotulo="Código de validação" ajuda="Está no fim do certificado." autoComplete="off" autoCapitalize="characters" spellCheck={false} maxLength={60} value={v} onValor={setV} erro={erro || undefined} /><Botao tipo="primario" type="submit" className="self-start">Validar</Botao></form>;
}
