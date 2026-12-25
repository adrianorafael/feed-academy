'use client';
import { useState } from 'react';
import { Botao, BotaoLink, Dialogo, Etiqueta, Icone } from '@/components/ui';
import { enviarAvaliacao } from '@/lib/acoes/jornada';
import { tentativasRestantes, type EstadoDaAvaliacao, type QuestaoAberta, type ResultadoDoEnvio } from '@/lib/dominio/avaliacao';
import { nota, plural } from '@/lib/formatos';
import { Aviso, useEnvio } from './formulario';

export type Respostas = Record<string, string[]>;
/** Seleção única usa botão de rádio; múltipla, caixa de marcar. O texto diz qual é. */
export function Questoes({ questoes, respostas, aoMudar, numero = 1 }: { questoes: QuestaoAberta[]; respostas: Respostas; aoMudar: (r: Respostas) => void; numero?: number }) {
  return questoes.map((q, i) => {
    const marcadas = respostas[q.id] ?? [];
    return (
      <fieldset key={q.id} className="questao" id={`questao-${i + numero}`}>
        <legend>{i + numero}. {q.enunciado}</legend>
        <p className="t-legenda sec">{q.tipo === 'unica' ? 'Marque uma alternativa' : 'Marque todas as corretas'}, {plural(q.pontos, 'ponto', 'pontos')}</p>
        {q.alternativas.map((a) => <label key={a.id} className="alternativa">
          <input type={q.tipo === 'unica' ? 'radio' : 'checkbox'} name={q.id} checked={marcadas.includes(a.id)} onChange={(e) => aoMudar({ ...respostas, [q.id]: q.tipo === 'unica' ? [a.id] : e.target.checked ? [...marcadas, a.id] : marcadas.filter((x) => x !== a.id) })} /><span className="min-w-0">{a.texto}</span></label>)}
      </fieldset>
    );
  });
}

export function Avaliacao({ curso, estado, prova }: { curso: number; estado: EstadoDaAvaliacao; prova: { versao: number; questoes: QuestaoAberta[] } | null }) {
  // A prova aberta fica com a versão com que começou: a página atualiza por baixo e nada do que foi marcado some.
  const [aberta, setAberta] = useState<typeof prova>(null);
  const [respostas, setRespostas] = useState<Respostas>({});
  const [confirmar, setConfirmar] = useState(false);
  const [resultado, setResultado] = useState<ResultadoDoEnvio | null>(null);
  const e = useEnvio();
  const base = `/cursos/${curso}`;
  const semResposta = aberta?.questoes.filter((q) => !respostas[q.id]?.length).length ?? 0;
  const enviar = () => { setConfirmar(false); e.enviar(() => enviarAvaliacao(curso, aberta!.versao, respostas), (r) => { setResultado(r.resultado); setAberta(null); setRespostas({}); scrollTo({ top: 0 }); }); };

  if (resultado) return (
    <section className="cartao corpo pilha" role="status">
      <div className="fila"><Icone nome={resultado.aprovado === false ? 'erro' : 'ok'} tamanho={24} /><h2 className="t-titulo-3">{resultado.aprovado === null ? 'Avaliação enviada' : resultado.aprovado ? 'Você foi aprovado' : 'Você não atingiu a nota mínima'}</h2></div>
      <dl className="ficha"><dt>Sua nota</dt><dd><strong>{nota(resultado.nota)}</strong></dd>{resultado.nota_minima !== null && <><dt>Nota mínima</dt><dd>{nota(resultado.nota_minima)}</dd></>}{resultado.aprovado === false && <><dt>Tentativas restantes</dt><dd>{tentativasRestantes(resultado.restantes)}</dd></>}</dl>
      {resultado.curso_concluido && <p>Você concluiu o curso.</p>}
      {resultado.aprovado === false && resultado.restantes === 0 && <p>Suas tentativas acabaram. Fale com um Administrador se precisar de mais.</p>}
      <div className="acoes">{resultado.certificado && <BotaoLink tipo="primario" icone="certificado" href={`/certificados/${resultado.certificado}`}>Ver certificado</BotaoLink>}{resultado.aprovado === false && resultado.restantes !== 0 && <Botao tipo="primario" onClick={() => setResultado(null)}>Tentar de novo</Botao>}<BotaoLink href={base}>Voltar ao curso</BotaoLink></div>
    </section>
  );
  if (aberta) return (
    <form className="pilha pagina-de-conteudo" onSubmit={(ev) => { ev.preventDefault(); setConfirmar(true); }}>
      <Questoes questoes={aberta.questoes} respostas={respostas} aoMudar={setRespostas} />
      <Aviso texto={e.geral} />
      <div className="acoes"><Botao tipo="primario" type="submit" icone="certo" carregando={e.fazendo}>Enviar avaliação</Botao><span className="sec" aria-live="polite">{semResposta ? plural(semResposta, 'questão sem resposta', 'questões sem resposta') : 'Todas respondidas'}</span></div>
      {confirmar && <Dialogo titulo="Enviar a avaliação?" aoFechar={() => setConfirmar(false)}><div className="pilha"><p>{semResposta ? `Você deixou ${plural(semResposta, 'questão', 'questões')} sem resposta, que ${semResposta === 1 ? 'conta' : 'contam'} como erro. ` : ''}Depois de enviar, não dá para mudar as respostas.</p><div className="botoes acoes"><Botao onClick={() => setConfirmar(false)}>Voltar às questões</Botao><Botao tipo="primario" onClick={enviar}>Enviar</Botao></div></div></Dialogo>}
    </form>
  );
  const cumpriu = estado.aprovado || (estado.nota_minima === null && estado.enviadas > 0);
  return (
    <section className="cartao corpo pilha">
      {cumpriu ? <span><Etiqueta tom="sucesso" icone="ok">{estado.aprovado ? 'Aprovado' : 'Enviada'}</Etiqueta></span> : estado.bloqueado ? <span><Etiqueta tom="critico" icone="cadeado">Tentativas esgotadas</Etiqueta></span> : null}
      {estado.instrucoes && <p className="linhas">{estado.instrucoes}</p>}
      <dl className="ficha"><dt>Questões</dt><dd>{estado.questoes}</dd><dt>Nota mínima</dt><dd>{estado.nota_minima === null ? 'Não há. Basta enviar.' : nota(estado.nota_minima)}</dd>
        {!cumpriu && <><dt>Tentativas restantes</dt><dd>{estado.liberada ? tentativasRestantes(estado.restantes) : estado.nota_minima === null ? '1' : estado.limite === null ? 'ilimitadas' : estado.limite}</dd></>}
        {estado.enviadas > 0 && <><dt>Tentativas feitas</dt><dd>{estado.enviadas}</dd><dt>Melhor nota</dt><dd>{nota(estado.melhor ?? 0)}</dd></>}</dl>
      {!estado.liberada && !cumpriu && <p className="fila"><Icone nome="cadeado" />Conclua todos os conteúdos para liberar a avaliação.</p>}
      {estado.bloqueado && <p>Você usou todas as tentativas. Um Administrador pode conceder outras.</p>}
      <div className="acoes">{prova && <Botao tipo="primario" icone="avaliacao" onClick={() => { setAberta(prova); scrollTo({ top: 0 }); }}>{estado.enviadas ? 'Nova tentativa' : 'Começar avaliação'}</Botao>}<BotaoLink href={base}>Voltar ao curso</BotaoLink></div>
    </section>
  );
}
