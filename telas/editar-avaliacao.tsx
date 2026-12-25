'use client';
import { useState } from 'react';
import { useRecado } from '@/components/moldura';
import { Area, Botao, BotaoIcone, Campo, Icone, Marcar, Segmentos, Texto } from '@/components/ui';
import { excluirAvaliacao, salvarAvaliacao } from '@/lib/acoes/conteudos';
import { problemaDaQuestao, type Questao } from '@/lib/dominio/avaliacao';
import { numeroDe } from '@/lib/dominio/campos';
import { plural } from '@/lib/formatos';
import { Aviso, Confirmar, useEnvio } from './formulario';
import { useAvisoAoSair } from './sair-sem-salvar';

type Gravada = { instrucoes: string; nota_minima: number | null; limite_tentativas: number | null; questoes: Questao[]; versao: number };
type EmEdicao = Omit<Questao, 'pontos'> & { pontos: string };
const alternativa = () => ({ id: crypto.randomUUID(), texto: '', correta: false });
const questao = (): EmEdicao => ({ id: crypto.randomUUID(), enunciado: '', tipo: 'unica', pontos: '1', alternativas: [alternativa(), alternativa()] });

export function EditarAvaliacao({ curso, gravada }: { curso: number; gravada: Gravada | null }) {
  const avisar = useRecado();
  const e = useEnvio(['minima']);
  const [instrucoes, setInstrucoes] = useState(gravada?.instrucoes ?? '');
  const [exige, setExige] = useState(gravada?.nota_minima != null);
  const [minima, setMinima] = useState(gravada?.nota_minima != null ? String(gravada.nota_minima).replace('.', ',') : '70');
  const [modo, setModo] = useState<'numero' | 'ilimitado'>(gravada && gravada.nota_minima !== null && gravada.limite_tentativas === null ? 'ilimitado' : 'numero');
  const [limite, setLimite] = useState(String(gravada?.limite_tentativas ?? 3));
  const [questoes, setQuestoes] = useState<EmEdicao[]>(() => gravada?.questoes.map((q) => ({ ...q, pontos: String(q.pontos).replace('.', ',') })) ?? [questao()]);
  const [versao, setVersao] = useState(gravada?.versao ?? null);
  const [mudou, setMudou] = useState(false);
  const [conferir, setConferir] = useState(false);
  const [excluindo, setExcluindo] = useState(false);
  useAvisoAoSair(mudou);
  const mexer = (l: EmEdicao[]) => { setQuestoes(l); setMudou(true); };
  const mudar = (id: string, m: Partial<EmEdicao>) => mexer(questoes.map((q) => (q.id === id ? { ...q, ...m } : q)));
  const mover = (i: number, d: -1 | 1) => { const l = [...questoes]; [l[i], l[i + d]] = [l[i + d]!, l[i]!]; mexer(l); };
  const prontas = questoes.map((q) => ({ ...q, pontos: numeroDe(q.pontos) }));
  const problemas = prontas.map(problemaDaQuestao);
  const total = prontas.reduce((n, q) => n + (q.pontos > 0 ? q.pontos : 0), 0);
  const salvar = () => {
    setConferir(true);
    const ruim = problemas.findIndex(Boolean);
    if (ruim >= 0) { document.getElementById(`q-${questoes[ruim]!.id}`)?.scrollIntoView({ block: 'center' }); return; }
    e.enviar(() => salvarAvaliacao({ curso, instrucoes, minima: exige ? numeroDe(minima) : null, limite: exige ? (modo === 'ilimitado' ? 'ilimitado' : limite.trim()) : null, questoes: prontas, versao }), (r) => { setVersao(r.versao); setMudou(false); setConferir(false); avisar('Avaliação salva.'); });
  };
  return (
    <form className="pilha" noValidate onSubmit={(ev) => { ev.preventDefault(); if (!e.fazendo) salvar(); }}>
      <section className="cartao corpo pilha" aria-label="Regras">
        <Area rotulo="Instruções (opcional)" rows={3} maxLength={4000} value={instrucoes} onValor={(v) => { setInstrucoes(v); setMudou(true); }} />
        <Marcar rotulo="Exigir nota mínima" ajuda={exige ? 'O aluno conclui o curso quando atinge a nota.' : 'Sem nota mínima, o aluno conclui o curso ao enviar. O envio é um só.'} marcado={exige} onValor={(v) => { setExige(v); setMudou(true); }} />
        {exige && <div className="grade-campos">
          <Texto rotulo="Nota mínima, em %" inputMode="decimal" maxLength={6} value={minima} onValor={(v) => { setMinima(v); setMudou(true); }} erro={e.doCampo('minima')} />
          <div className="campo"><span className="campo-rotulo">Limite de tentativas</span><div className="acoes"><Segmentos rotulo="Limite de tentativas" opcoes={[['numero', 'Com limite'], ['ilimitado', 'Ilimitadas']]} valor={modo} onValor={(v) => { setModo(v as typeof modo); setMudou(true); }} />{modo === 'numero' && <input className="controle !w-20" inputMode="numeric" maxLength={3} aria-label="Número de tentativas" value={limite} onChange={(ev) => { setLimite(ev.target.value); setMudou(true); }} />}</div></div>
        </div>}
      </section>
      <p className="sec">{plural(questoes.length, 'questão', 'questões')}, {total.toLocaleString('pt-BR')} {total === 1 ? 'ponto' : 'pontos'} no total. Na seleção múltipla, só pontua quem marca todas as corretas e nenhuma errada.</p>
      {questoes.map((q, i) => <section key={q.id} id={`q-${q.id}`} className="bloco-em-edicao" aria-label={`Questão ${i + 1}`}>
        <header><h2 className="t-titulo-4">Questão {i + 1}</h2><span className="fila"><BotaoIcone icone="sobe" rotulo={`Subir a questão ${i + 1}`} disabled={i === 0} onClick={() => mover(i, -1)} /><BotaoIcone icone="desce" rotulo={`Descer a questão ${i + 1}`} disabled={i === questoes.length - 1} onClick={() => mover(i, 1)} /><BotaoIcone icone="lixo" rotulo={`Excluir a questão ${i + 1}`} disabled={questoes.length === 1} onClick={() => mexer(questoes.filter((x) => x.id !== q.id))} /></span></header>
        <Area rotulo="Enunciado" rows={2} maxLength={4000} value={q.enunciado} onValor={(enunciado) => mudar(q.id, { enunciado })} />
        <div className="acoes items-end"><div className="campo"><span className="campo-rotulo">Tipo</span><Segmentos rotulo={`Tipo da questão ${i + 1}`} opcoes={[['unica', 'Seleção única'], ['multipla', 'Seleção múltipla']]} valor={q.tipo} onValor={(t) => { const primeira = q.alternativas.findIndex((a) => a.correta); mudar(q.id, { tipo: t as Questao['tipo'], ...(t === 'unica' ? { alternativas: q.alternativas.map((a, k) => ({ ...a, correta: k === primeira })) } : {}) }); }} /></div>
          <Campo rotulo="Pontos">{(a) => <input className="controle !w-24" inputMode="decimal" maxLength={7} {...a} value={q.pontos} onChange={(ev) => mudar(q.id, { pontos: ev.target.value })} />}</Campo></div>
        <fieldset className="pilha-p border-0 p-0 m-0 min-w-0"><legend className="campo-rotulo mb-1">Alternativas. Marque {q.tipo === 'unica' ? 'a correta' : 'todas as corretas'}.</legend>
          {q.alternativas.map((a, k) => <div key={a.id} className="alternativa-em-edicao">
            <input type={q.tipo === 'unica' ? 'radio' : 'checkbox'} name={`correta-${q.id}`} checked={a.correta} aria-label={`Alternativa ${k + 1} é correta`} onChange={(ev) => mudar(q.id, { alternativas: q.alternativas.map((x) => (x.id === a.id ? { ...x, correta: ev.target.checked } : q.tipo === 'unica' ? { ...x, correta: false } : x)) })} />
            <input className="controle" maxLength={1000} aria-label={`Texto da alternativa ${k + 1}`} value={a.texto} onChange={(ev) => mudar(q.id, { alternativas: q.alternativas.map((x) => (x.id === a.id ? { ...x, texto: ev.target.value } : x)) })} />
            <BotaoIcone icone="fechar" rotulo={`Tirar a alternativa ${k + 1}`} disabled={q.alternativas.length <= 2} onClick={() => mudar(q.id, { alternativas: q.alternativas.filter((x) => x.id !== a.id) })} />
          </div>)}
        </fieldset>
        <span><Botao tipo="terciario" icone="novo" disabled={q.alternativas.length >= 10} onClick={() => mudar(q.id, { alternativas: [...q.alternativas, alternativa()] })}>Alternativa</Botao></span>
        {conferir && problemas[i] && <p className="erro-campo" role="alert"><Icone nome="erro" tamanho={16} />{problemas[i]}</p>}
      </section>)}
      <span><Botao icone="novo" disabled={questoes.length >= 200} onClick={() => mexer([...questoes, questao()])}>Acrescentar questão</Botao></span>
      <Aviso texto={e.geral} />
      <div className="barra-de-salvar"><span className="sec" role="status">{mudou ? 'Há mudanças por salvar' : versao ? 'Tudo salvo' : ''}</span><span className="acoes">{versao && <Botao icone="lixo" onClick={() => setExcluindo(true)}>Excluir avaliação</Botao>}<Botao tipo="primario" type="submit" carregando={e.fazendo}>Salvar avaliação</Botao></span></div>
      {excluindo && <Confirmar titulo="Excluir avaliação" botao="Excluir avaliação" aoFechar={() => setExcluindo(false)} acao={() => excluirAvaliacao(curso)} aoConcluir={() => { setVersao(null); setMudou(false); avisar('Avaliação excluída.'); }}><p>O curso fica sem avaliação e deixa de dar certificado a quem ainda não concluiu. Quem já fez todos os conteúdos passa a ter o curso concluído. As tentativas e os certificados continuam no histórico.</p></Confirmar>}
    </form>
  );
}
