'use client';
import { useRouter } from 'next/navigation';
import { useId, useState } from 'react';
import { EtiquetaDoPrazo } from '@/components/situacao';
import { useRecado } from '@/components/moldura';
import { Botao, Icone, Menu, Texto } from '@/components/ui';
import { alterarPrazo, atribuir, cancelarAtribuicao, concederTentativas } from '@/lib/acoes/administracao';
import { simples } from '@/lib/dominio/catalogo';
import { dataSimples, plural } from '@/lib/formatos';
import { Aviso, Confirmar, Formulario, useEnvio } from './formulario';

export type Atribuicao = { id: number; aluno: string; email: string; tipo: string; titulo: string; prazo: string | null; situacao: string };
export function TabelaDeAtribuicoes({ linhas }: { linhas: Atribuicao[] }) {
  const avisar = useRecado();
  const [prazo, setPrazo] = useState<{ a: Atribuicao; v: string } | null>(null);
  const [cancelando, setCancelando] = useState<Atribuicao | null>(null);
  return (<>
    <div className="cartao tabela-caixa"><table className="tabela responsiva"><thead><tr><th scope="col">Aluno</th><th scope="col">Curso ou trilha</th><th scope="col">Prazo</th><th scope="col">Situação</th><th scope="col"><span className="visualmente-oculto">Ações</span></th></tr></thead>
      <tbody>{linhas.map((a) => <tr key={a.id}><td data-r="Aluno"><span className="quebra">{a.aluno}</span></td><td data-r={a.tipo === 'curso' ? 'Curso' : 'Trilha'}><span className="quebra">{a.titulo}</span></td><td data-r="Prazo">{a.prazo ? dataSimples(a.prazo) : 'Sem prazo'}</td><td data-r="Situação"><EtiquetaDoPrazo s={a.situacao} /></td>
        <td className="dir">{['a_vencer', 'atrasada', 'sem_prazo'].includes(a.situacao) && <Menu rotulo={`Ações: ${a.titulo}, ${a.aluno}`}>{(f) => <><button type="button" onClick={() => { f(); setPrazo({ a, v: a.prazo ?? '' }); }}><Icone nome="prazo" />Mudar prazo</button><button type="button" onClick={() => { f(); setCancelando(a); }}><Icone nome="fechar" />Cancelar atribuição</button></>}</Menu>}</td></tr>)}</tbody></table></div>
    {prazo && <Formulario titulo="Mudar prazo" aoFechar={() => setPrazo(null)} enviar={() => alterarPrazo(prazo.a.id, prazo.v || null)} aoConcluir={() => avisar('Prazo salvo.')}>{() => <><p>{prazo.a.titulo}, {prazo.a.aluno}.</p><Texto rotulo="Prazo" type="date" ajuda="Deixe vazio para tirar o prazo." value={prazo.v} onValor={(v) => setPrazo({ ...prazo, v })} /></>}</Formulario>}
    {cancelando && <Confirmar titulo="Cancelar atribuição" botao="Cancelar atribuição" aoFechar={() => setCancelando(null)} acao={() => cancelarAtribuicao(cancelando.id)} aoConcluir={() => avisar('Atribuição cancelada.')}><p><strong>{cancelando.titulo}</strong> deixa de ser exigido de <strong>{cancelando.aluno}</strong>. Se a pessoa não se matriculou por conta própria, sai da lista dela. O progresso fica guardado.</p></Confirmar>}
  </>);
}

type Opcao = { id: string; nome: string; extra?: string };
/** Lista com busca. "Marcar todos" age só sobre o que a busca mostra. */
function Escolher({ titulo, opcoes, valor, aoMudar }: { titulo: string; opcoes: Opcao[]; valor: Set<string>; aoMudar: (v: Set<string>) => void }) {
  const [busca, setBusca] = useState('');
  const id = useId();
  const visiveis = opcoes.filter((o) => simples(`${o.nome} ${o.extra ?? ''}`).includes(simples(busca.trim())));
  const todas = visiveis.length > 0 && visiveis.every((o) => valor.has(o.id));
  const mudar = (ids: string[], sim: boolean) => { const n = new Set(valor); for (const i of ids) if (sim) n.add(i); else n.delete(i); aoMudar(n); };
  return (
    <section className="cartao corpo pilha-p" aria-labelledby={id}><div className="fila justify-between"><h2 id={id} className="t-titulo-4">{titulo}</h2><span className="sec" aria-live="polite">{plural(valor.size, 'marcado', 'marcados')}</span></div>
      {opcoes.length ? <><input type="search" className="controle" placeholder="Buscar" aria-label={`Buscar em ${titulo.toLowerCase()}`} value={busca} onChange={(e) => setBusca(e.target.value)} />
        {visiveis.length ? <div className="escolhas"><label className="opcao font-medium"><input type="checkbox" checked={todas} onChange={(e) => mudar(visiveis.map((o) => o.id), e.target.checked)} />{busca.trim() ? `Marcar os ${visiveis.length} encontrados` : 'Marcar todos'}</label>{visiveis.map((o) => <label key={o.id} className="opcao"><input type="checkbox" checked={valor.has(o.id)} onChange={(e) => mudar([o.id], e.target.checked)} /><span className="min-w-0 quebra">{o.nome}{o.extra && <span className="sec"> {o.extra}</span>}</span></label>)}</div> : <p className="sec">Nada encontrado.</p>}</> : <p className="sec">Nada disponível.</p>}
    </section>
  );
}
export function NovaAtribuicao({ alunos, cursos, trilhas }: { alunos: Opcao[]; cursos: Opcao[]; trilhas: Opcao[] }) {
  const router = useRouter();
  const avisar = useRecado();
  const e = useEnvio();
  const [a, setA] = useState(new Set<string>()), [c, setC] = useState(new Set<string>()), [t, setT] = useState(new Set<string>());
  const [prazo, setPrazo] = useState('');
  const total = a.size * (c.size + t.size);
  return (
    <form className="pilha" noValidate onSubmit={(ev) => { ev.preventDefault(); if (e.fazendo) return; e.enviar(() => atribuir({ alunos: [...a], cursos: [...c].map(Number), trilhas: [...t].map(Number), prazo: prazo || null }), (r) => {
      avisar([r.feitas && plural(r.feitas, 'atribuição feita', 'atribuições feitas'), r.atualizadas && plural(r.atualizadas, 'já existia e teve o prazo atualizado', 'já existiam e tiveram o prazo atualizado'), r.concluidas && plural(r.concluidas, 'ficou de fora por já estar concluída', 'ficaram de fora por já estarem concluídas')].filter(Boolean).join('. ') + '.');
      router.push('/administracao/atribuicoes'); }); }}>
      <div className="metades"><Escolher titulo="Alunos" opcoes={alunos} valor={a} aoMudar={setA} /><div className="pilha"><Escolher titulo="Cursos" opcoes={cursos} valor={c} aoMudar={setC} /><Escolher titulo="Trilhas" opcoes={trilhas} valor={t} aoMudar={setT} /></div></div>
      <Texto classe="max-w-60" rotulo="Prazo (opcional)" type="date" value={prazo} onValor={setPrazo} />
      <Aviso texto={e.geral} />
      <div className="barra-de-salvar"><span className="sec" role="status">{total ? plural(total, 'atribuição', 'atribuições') : 'Marque alunos e cursos ou trilhas'}</span><Botao tipo="primario" type="submit" carregando={e.fazendo}>Atribuir</Botao></div>
    </form>
  );
}
export function Conceder({ matricula, aluno, curso }: { matricula: number; aluno: string; curso: string }) {
  const avisar = useRecado();
  const [aberto, setAberto] = useState(false);
  const [n, setN] = useState('1');
  return (<><Botao onClick={() => setAberto(true)}>Conceder tentativas<span className="visualmente-oculto"> a {aluno} em {curso}</span></Botao>
    {aberto && <Formulario titulo="Conceder tentativas" botao="Conceder" aoFechar={() => setAberto(false)} enviar={() => concederTentativas(matricula, n.trim() ? Number(n) : NaN)} aoConcluir={() => avisar('Tentativas concedidas.')}>{() => <><p><strong>{aluno}</strong> poderá refazer a avaliação de <strong>{curso}</strong>. Fica registrado quem concedeu, quando e quantas.</p><Texto rotulo="Quantas" inputMode="numeric" maxLength={3} value={n} onValor={setN} /></>}</Formulario>}</>);
}
