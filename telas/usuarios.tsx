'use client';
import { useState } from 'react';
import { useRecado } from '@/components/moldura';
import { Botao, Cabecalho, Copiar, Dialogo, Etiqueta, Icone, Marcar, Menu, Texto } from '@/components/ui';
import { criarUsuario, editarUsuario, excluirUsuario, gerarSenhaProvisoria } from '@/lib/acoes/usuarios';
import { PERFIL } from '@/lib/dominio/situacao';
import { Confirmar, Formulario } from './formulario';

export type Usuario = { id: string; nome: string; email: string; ativo: boolean; trocar_senha: boolean; perfis: string[] };
const PERFIS: [string, string][] = [['aluno', 'Faz cursos, trilhas e avaliações.'], ['produtor', 'Edita conteúdos e avaliação dos cursos atribuídos a ele.'], ['administrador', 'Configura tudo, cuida das pessoas e vê os relatórios.']];

export function NovoUsuario() {
  const [aberto, setAberto] = useState(false);
  const [criado, setCriado] = useState<{ email: string; senha: string } | null>(null);
  return (<>
    <Cabecalho titulo="Usuários" sub="Só quem está cadastrado e ativo entra no Feed Academy."><Botao tipo="primario" icone="novo" onClick={() => setAberto(true)}>Cadastrar usuário</Botao></Cabecalho>
    {aberto && <Dados usuario={null} aoFechar={() => setAberto(false)} aoCriar={setCriado} />}
    {criado && <SenhaProvisoria {...criado} aoFechar={() => setCriado(null)} />}
  </>);
}
function Dados({ usuario, aoFechar, aoCriar }: { usuario: Usuario | null; aoFechar: () => void; aoCriar?: (r: { email: string; senha: string }) => void }) {
  const avisar = useRecado();
  const [v, setV] = useState({ nome: usuario?.nome ?? '', email: usuario?.email ?? '', perfis: usuario?.perfis ?? ['aluno'], ativo: usuario?.ativo ?? true });
  return (
    <Formulario<{ senha?: string }> titulo={usuario ? `Editar ${usuario.nome}` : 'Cadastrar usuário'} campos={['nome', 'email', 'perfis']} aoFechar={aoFechar} enviar={() => (usuario ? editarUsuario({ id: usuario.id, ...v }) : criarUsuario(v))} aoConcluir={(r) => { if (r.senha) aoCriar?.({ email: v.email, senha: r.senha }); else avisar('Usuário salvo.'); }}>{(erro) => (<>
      <Texto rotulo="Nome" ajuda="Sai assim no certificado." maxLength={120} autoComplete="off" value={v.nome} onValor={(nome) => setV({ ...v, nome })} erro={erro('nome')} />
      <Texto rotulo="E-mail" type="email" maxLength={254} autoComplete="off" value={v.email} onValor={(email) => setV({ ...v, email })} erro={erro('email')} />
      <fieldset className="grupo-campos pilha-p"><legend>Perfis</legend>{PERFIS.map(([p, ajuda]) => <Marcar key={p} rotulo={PERFIL[p]!} ajuda={ajuda} marcado={v.perfis.includes(p)} onValor={(s) => setV({ ...v, perfis: s ? [...v.perfis, p] : v.perfis.filter((x) => x !== p) })} />)}{erro('perfis') && <p className="erro-campo" role="alert"><Icone nome="erro" tamanho={16} />{erro('perfis')}</p>}</fieldset>
      {usuario && <Marcar rotulo="Conta ativa" ajuda="Desativada, perde o acesso na hora. O histórico e os certificados continuam guardados." marcado={v.ativo} onValor={(ativo) => setV({ ...v, ativo })} />}
    </>)}</Formulario>
  );
}
function SenhaProvisoria({ email, senha, aoFechar }: { email: string; senha: string; aoFechar: () => void }) {
  return <Dialogo titulo="Senha provisória" aoFechar={aoFechar}><div className="pilha"><p>Entregue esta senha a <strong>{email}</strong> por um canal seguro. No primeiro acesso, a pessoa cria a própria.</p><div className="fila justify-between cartao p-3"><code className="mono t-corpo-g" data-senha>{senha}</code><Copiar texto={senha} /></div><p className="sec">Ela aparece só agora. Se perder, gere outra.</p><div className="botoes acoes"><Botao tipo="primario" onClick={aoFechar}>Já guardei</Botao></div></div></Dialogo>;
}
export function TabelaDeUsuarios({ usuarios, eu }: { usuarios: Usuario[]; eu: string }) {
  const avisar = useRecado();
  const [acao, setAcao] = useState<{ tipo: 'editar' | 'senha' | 'excluir'; u: Usuario } | null>(null);
  const [senha, setSenha] = useState<{ email: string; senha: string } | null>(null);
  const fechar = () => setAcao(null);
  return (<>
    <div className="cartao tabela-caixa"><table className="tabela responsiva"><thead><tr><th scope="col">Nome</th><th scope="col">E-mail</th><th scope="col">Perfis</th><th scope="col">Situação</th><th scope="col"><span className="visualmente-oculto">Ações</span></th></tr></thead>
      <tbody>{usuarios.map((u) => <tr key={u.id}><td data-r="Nome"><strong className="font-medium quebra">{u.nome}</strong>{u.id === eu && <span className="sec">&nbsp;(você)</span>}</td><td data-r="E-mail"><span className="quebra">{u.email}</span></td><td data-r="Perfis">{u.perfis.map((p) => PERFIL[p]).join(', ')}</td>
        <td data-r="Situação">{!u.ativo ? <Etiqueta tom="neutro" icone="cadeado">Desativado</Etiqueta> : u.trocar_senha ? <Etiqueta tom="alerta" icone="chave">Senha provisória</Etiqueta> : <Etiqueta tom="sucesso" icone="ok">Ativo</Etiqueta>}</td>
        <td className="dir"><Menu rotulo={`Ações de ${u.nome}`}>{(f) => (<>
          <button type="button" onClick={() => { f(); setAcao({ tipo: 'editar', u }); }}><Icone nome="editar" />Editar</button>
          {u.id !== eu && <><button type="button" onClick={() => { f(); setAcao({ tipo: 'senha', u }); }}><Icone nome="chave" />Gerar senha provisória</button><button type="button" onClick={() => { f(); setAcao({ tipo: 'excluir', u }); }}><Icone nome="lixo" />Excluir</button></>}</>)}</Menu></td></tr>)}</tbody></table></div>
    {acao?.tipo === 'editar' && <Dados usuario={acao.u} aoFechar={fechar} />}
    {acao?.tipo === 'senha' && <Formulario<{ senha: string }> titulo="Gerar senha provisória" botao="Gerar senha" aoFechar={fechar} enviar={() => gerarSenhaProvisoria(acao.u.id)} aoConcluir={(r) => setSenha({ email: acao.u.email, senha: r.senha })}>{() => <p>A senha atual de <strong>{acao.u.nome}</strong> deixa de valer e as sessões abertas são encerradas.</p>}</Formulario>}
    {acao?.tipo === 'excluir' && <Confirmar titulo="Excluir usuário" botao="Excluir usuário" aoFechar={fechar} acao={() => excluirUsuario(acao.u.id)} aoConcluir={() => avisar('Usuário excluído.')}><p>A conta de <strong>{acao.u.nome}</strong> é apagada e não volta. Quem já tem matrícula ou outro histórico não pode ser excluído, só desativado.</p></Confirmar>}
    {senha && <SenhaProvisoria {...senha} aoFechar={() => setSenha(null)} />}
  </>);
}
