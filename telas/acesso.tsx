'use client';
import Link from 'next/link';
import { useActionState, type ReactNode } from 'react';
import { Botao, Campo, Faixa } from '@/components/ui';
import type { EstadoDoFormulario } from '@/lib/acoes/conta';
import { SENHA_MINIMA } from '@/lib/dominio/campos';

type Acao = (e: EstadoDoFormulario, f: FormData) => Promise<EstadoDoFormulario>;
function Quadro({ titulo, sub, children }: { titulo: string; sub: string; children: ReactNode }) {
  return (
    <div className="acesso">
      {/* eslint-disable-next-line @next/next/no-img-element -- SVG estático; next/image injeta style e a CSP barra */}
      <div className="acesso-marca"><img src="/marca/logotipo-horizontal-negativo.svg" alt="Feed Academy" width="219" height="32" /></div>
      <main className="acesso-conteudo"><div className="acesso-formulario"><div className="pilha-p"><h1 className="t-titulo-1">{titulo}</h1><p className="sec">{sub}</p></div>{children}</div></main>
      <div className="acesso-rodape"><Link className="link-rodape" href="/politica-de-privacidade">Política de Privacidade</Link></div>
    </div>
  );
}
const Erro = ({ e, campos }: { e: EstadoDoFormulario; campos: string[] }) => (e.erro && !campos.includes(e.campo ?? '') ? <Faixa tom="critico" icone="erro"><span role="alert">{e.erro}</span></Faixa> : null);
const do_ = (e: EstadoDoFormulario, c: string) => (e.campo === c ? e.erro : undefined);

export function Entrar({ acao, volta }: { acao: Acao; volta: string }) {
  const [e, enviar, indo] = useActionState(acao, {});
  return (
    <Quadro titulo="Entrar" sub="Use o e-mail e a senha da sua conta. Quem cria as contas é o Administrador.">
      <form action={enviar} className="pilha">
        <input type="hidden" name="volta" value={volta} />
        <Erro e={e} campos={['email']} />
        <Campo rotulo="E-mail" erro={do_(e, 'email')}>{(a) => <input className="controle" name="email" type="email" autoComplete="username" maxLength={254} required autoFocus defaultValue={e.email} {...a} />}</Campo>
        <Campo rotulo="Senha">{(a) => <input className="controle" name="senha" type="password" autoComplete="current-password" maxLength={200} required {...a} />}</Campo>
        <Botao tipo="primario" type="submit" carregando={indo}>Entrar</Botao>
        <Link href="/recuperar-acesso" className="link-acesso">Esqueci minha senha</Link>
      </form>
    </Quadro>
  );
}
export function RecuperarAcesso({ acao }: { acao: Acao }) {
  const [e, enviar, indo] = useActionState(acao, {});
  if (e.feito) return <Quadro titulo="Confira seu e-mail" sub={`Se ${e.email} tiver conta, um link para criar outra senha chega em instantes. Ele vale por uma hora.`}><Link href="/entrar" className="link-acesso">Voltar para a entrada</Link></Quadro>;
  return (
    <Quadro titulo="Recuperar o acesso" sub="Mandamos um link para você criar outra senha.">
      <form action={enviar} className="pilha">
        <Erro e={e} campos={['email']} />
        <Campo rotulo="E-mail" erro={do_(e, 'email')}>{(a) => <input className="controle" name="email" type="email" autoComplete="username" maxLength={254} required autoFocus defaultValue={e.email} {...a} />}</Campo>
        <Botao tipo="primario" type="submit" carregando={indo}>Enviar link</Botao>
        <Link href="/entrar" className="link-acesso">Voltar para a entrada</Link>
      </form>
    </Quadro>
  );
}
const NovaSenha = ({ e }: { e: EstadoDoFormulario }) => (<>
  <Campo rotulo="Nova senha" erro={do_(e, 'senha')} ajuda={`${SENHA_MINIMA} caracteres ou mais. Uma frase funciona bem.`}>{(a) => <input className="controle" name="senha" type="password" autoComplete="new-password" minLength={SENHA_MINIMA} maxLength={72} required {...a} />}</Campo>
  <Campo rotulo="Repita a nova senha" erro={do_(e, 'repetida')}>{(a) => <input className="controle" name="repetida" type="password" autoComplete="new-password" maxLength={72} required {...a} />}</Campo>
</>);
export function CriarSenha({ acao, codigo, sair }: { acao: Acao; codigo?: string; sair?: () => Promise<void> }) {
  const [e, enviar, indo] = useActionState(acao, {});
  return (
    <Quadro titulo="Crie sua senha" sub={codigo ? 'Depois de salvar, você já entra no Feed Academy.' : 'Você entrou com uma senha provisória. Crie a sua para continuar.'}>
      <form action={enviar} className="pilha" noValidate>
        {codigo && <input type="hidden" name="codigo" value={codigo} />}
        <Erro e={e} campos={['senha', 'repetida']} /> {/* scan-secrets:allow */}
        <NovaSenha e={e} />
        <Botao tipo="primario" type="submit" carregando={indo}>Salvar senha</Botao>
      </form>
      {sair ? <form action={sair}><button type="submit" className="link-acesso">Sair</button></form> : <Link href="/recuperar-acesso" className="link-acesso">Pedir outro link</Link>}
    </Quadro>
  );
}
export function MinhaSenha({ acao }: { acao: Acao }) {
  const [e, enviar, indo] = useActionState(acao, {});
  return (
    <form action={enviar} className="pilha" noValidate>
      {e.feito && <Faixa tom="sucesso" icone="ok"><span role="status">Senha trocada. As outras sessões foram encerradas.</span></Faixa>}
      <Erro e={e} campos={['atual', 'senha', 'repetida']} /> {/* scan-secrets:allow */}
      <Campo rotulo="Senha atual" erro={do_(e, 'atual')}>{(a) => <input className="controle" name="atual" type="password" autoComplete="current-password" maxLength={200} required {...a} />}</Campo>
      <NovaSenha e={e} />
      <Botao tipo="primario" type="submit" className="self-start" carregando={indo}>Trocar senha</Botao>
    </form>
  );
}
