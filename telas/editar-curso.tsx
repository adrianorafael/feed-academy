'use client';
import { useRouter } from 'next/navigation';
import { useState, type ReactNode } from 'react';
import { Capa } from '@/components/cartao-curso';
import { useRecado } from '@/components/moldura';
import { Area, Botao, BotaoIcone, Selecao, Texto, type Opcao } from '@/components/ui';
import { excluirCurso, excluirTrilha, salvarCurso, salvarTrilha } from '@/lib/acoes/catalogo';
import { tirarCapa } from '@/lib/acoes/conteudos';
import { numeroDe } from '@/lib/dominio/campos';
import type { Categoria } from '@/lib/dominio/catalogo';
import { SITUACAO_DO_CURSO, type SituacaoDoCurso } from '@/lib/dominio/situacao';
import { CampoDeArquivo } from './campo-de-arquivo';
import { Aviso, Confirmar, useEnvio } from './formulario';
import { useAvisoAoSair } from './sair-sem-salvar';

const AJUDA: Record<SituacaoDoCurso, string> = { rascunho: 'Só quem administra e produz vê.', publicado: 'Aparece no catálogo e aceita matrícula.', inativo: 'Sai do catálogo e não aceita matrícula. Quem já está matriculado pode terminar.' };
const alternar = <T,>(l: T[], v: T, sim: boolean) => (sim ? [...l, v] : l.filter((x) => x !== v));
function Categorias({ categorias, valor, aoMudar }: { categorias: Categoria[]; valor: number[]; aoMudar: (l: number[]) => void }) {
  const marca = (c: Categoria, filha = false) => <label key={c.id} className={`opcao ${filha ? 'filha' : ''}`}><input type="checkbox" checked={valor.includes(c.id)} onChange={(e) => aoMudar(alternar(valor, c.id, e.target.checked))} />{c.nome}</label>;
  return <fieldset className="campo border-0 p-0 m-0"><legend className="campo-rotulo mb-1">Categorias</legend>{categorias.length ? <div className="escolhas">{categorias.filter((c) => c.pai_id === null).map((r) => <div key={r.id}>{marca(r)}{categorias.filter((c) => c.pai_id === r.id).map((c) => marca(c, true))}</div>)}</div> : <p className="sec">Nenhuma categoria criada.</p>}</fieldset>;
}
/** O que curso e trilha têm em comum: dados, capa, salvar e excluir. */
function Ficha({ tipo, id, capa, salvo, mudou, situacao, aoSituacao, titulo, aoTitulo, descricao, aoDescricao, e, enviar, meio, lado }: { tipo: 'curso' | 'trilha'; id: number | null; capa: string | null; salvo: string; mudou: boolean; situacao: SituacaoDoCurso; aoSituacao: (s: SituacaoDoCurso) => void; titulo: string; aoTitulo: (v: string) => void; descricao: string; aoDescricao: (v: string) => void; e: ReturnType<typeof useEnvio>; enviar: () => void; meio: ReactNode; lado: ReactNode }) {
  const router = useRouter();
  const avisar = useRecado();
  const daCapa = useEnvio();
  const [excluindo, setExcluindo] = useState(false);
  const curso = tipo === 'curso';
  useAvisoAoSair(mudou);
  return (
    <form className="pilha" noValidate onSubmit={(ev) => { ev.preventDefault(); if (!e.fazendo) enviar(); }}>
      <div className="duas">
        <section className="cartao corpo pilha" aria-label="Dados">
          <Texto rotulo="Título" maxLength={160} autoComplete="off" value={titulo} onValor={aoTitulo} erro={e.doCampo('titulo')} />
          <Area rotulo="Descrição" rows={4} maxLength={2000} value={descricao} onValor={aoDescricao} erro={e.doCampo('descricao')} />
          {meio}
        </section>
        <div className="pilha">
          <section className="cartao corpo pilha" aria-label="Publicação"><Selecao rotulo="Situação" opcoes={(Object.entries(SITUACAO_DO_CURSO) as Opcao[]).filter(([v]) => id || !curso || v !== 'publicado')} value={situacao} onValor={(v) => aoSituacao(v as SituacaoDoCurso)} ajuda={id || !curso ? AJUDA[situacao] : 'Para publicar, crie o curso e escreva ao menos um conteúdo.'} />{lado}</section>
          {id && <section className="cartao corpo pilha" aria-label="Capa"><Capa id={capa} tipo={tipo} /><Aviso texto={daCapa.geral} /><CampoDeArquivo rotulo="Imagem de capa" aceita="image/jpeg,image/png,image/webp" ajuda="JPG, PNG ou WebP, até 5 MB. Fica melhor na proporção 16 por 9." destino={{ curso: curso ? id : null, trilha: curso ? null : id, uso: 'capa' }} temArquivo={!!capa} aoEnviar={() => { router.refresh(); avisar('Capa trocada.'); }} aoTirar={() => daCapa.enviar(() => tirarCapa({ curso: curso ? id : null, trilha: curso ? null : id }), () => avisar('Capa retirada.'))} /></section>}
        </div>
      </div>
      <Aviso texto={e.geral} />
      <div className="barra-de-salvar"><span className="sec" role="status">{mudou ? 'Há mudanças por salvar' : salvo}</span><span className="acoes">{id && <Botao icone="lixo" onClick={() => setExcluindo(true)}>Excluir</Botao>}<Botao tipo="primario" type="submit" carregando={e.fazendo}>{id ? 'Salvar' : curso ? 'Criar curso' : 'Criar trilha'}</Botao></span></div>
      {excluindo && id && <Confirmar titulo={curso ? 'Excluir curso' : 'Excluir trilha'} botao={curso ? 'Excluir curso' : 'Excluir trilha'} aoFechar={() => setExcluindo(false)} acao={() => (curso ? excluirCurso(id) : excluirTrilha(id))} aoConcluir={() => { avisar(curso ? 'Curso excluído.' : 'Trilha excluída.'); router.push(`/administracao/${tipo}s`); }}><p><strong>{titulo}</strong> {curso ? 'é apagado com os conteúdos e a avaliação, e não volta. Curso com matrícula ou dentro de uma trilha não pode ser excluído, só inativado.' : 'é apagada e não volta. Os cursos dela continuam. Trilha com matrícula não pode ser excluída, só inativada.'}</p></Confirmar>}
    </form>
  );
}
export function EditarCurso({ curso, categorias, produtores }: { curso: { id: number; titulo: string; descricao: string; carga_horaria: number; situacao: SituacaoDoCurso; capa_id: string | null; categorias: number[]; produtores: string[] } | null; categorias: Categoria[]; produtores: { id: string; nome: string; ativo: boolean }[] }) {
  const router = useRouter();
  const avisar = useRecado();
  const e = useEnvio(['titulo', 'descricao', 'carga']);
  const [v, setV] = useState({ titulo: curso?.titulo ?? '', descricao: curso?.descricao ?? '', carga: curso ? String(curso.carga_horaria).replace('.', ',') : '', situacao: curso?.situacao ?? ('rascunho' as SituacaoDoCurso), categorias: curso?.categorias ?? [], produtores: curso?.produtores ?? [] });
  const [mudou, setMudou] = useState(false);
  const m = (x: Partial<typeof v>) => { setV({ ...v, ...x }); setMudou(true); };
  return <Ficha tipo="curso" id={curso?.id ?? null} capa={curso?.capa_id ?? null} salvo={curso ? 'Tudo salvo' : ''} mudou={mudou} situacao={v.situacao} aoSituacao={(situacao) => m({ situacao })} titulo={v.titulo} aoTitulo={(titulo) => m({ titulo })} descricao={v.descricao} aoDescricao={(descricao) => m({ descricao })} e={e}
    enviar={() => e.enviar(() => salvarCurso({ id: curso?.id ?? null, ...v, carga: numeroDe(v.carga) }), (r) => { setMudou(false); avisar(curso ? 'Curso salvo.' : 'Curso criado. Agora escreva os conteúdos.'); if (!curso) router.push(`/producao/cursos/${r.id}`); })}
    meio={<><Texto classe="max-w-60" rotulo="Carga horária, em horas" inputMode="decimal" maxLength={7} value={v.carga} onValor={(carga) => m({ carga })} erro={e.doCampo('carga')} /><Categorias categorias={categorias} valor={v.categorias} aoMudar={(l) => m({ categorias: l })} /></>}
    lado={<fieldset className="campo border-0 p-0 m-0"><legend className="campo-rotulo mb-1">Produtores</legend>{produtores.length ? <div className="escolhas">{produtores.map((p) => <label key={p.id} className="opcao"><input type="checkbox" checked={v.produtores.includes(p.id)} onChange={(ev) => m({ produtores: alternar(v.produtores, p.id, ev.target.checked) })} />{p.nome}{!p.ativo && ' (desativado)'}</label>)}</div> : <p className="sec">Ninguém tem o perfil Produtor.</p>}</fieldset>} />;
}
export function EditarTrilha({ trilha, categorias, cursos }: { trilha: { id: number; titulo: string; descricao: string; situacao: SituacaoDoCurso; capa_id: string | null; categorias: number[]; cursos: number[] } | null; categorias: Categoria[]; cursos: { id: number; titulo: string; situacao: SituacaoDoCurso }[] }) {
  const router = useRouter();
  const avisar = useRecado();
  const e = useEnvio(['titulo', 'descricao']);
  const [v, setV] = useState({ titulo: trilha?.titulo ?? '', descricao: trilha?.descricao ?? '', situacao: trilha?.situacao ?? ('rascunho' as SituacaoDoCurso), categorias: trilha?.categorias ?? [], cursos: trilha?.cursos ?? [] });
  const [mudou, setMudou] = useState(false);
  const m = (x: Partial<typeof v>) => { setV({ ...v, ...x }); setMudou(true); };
  const mover = (i: number, d: -1 | 1) => { const l = [...v.cursos]; [l[i], l[i + d]] = [l[i + d]!, l[i]!]; m({ cursos: l }); };
  return <Ficha tipo="trilha" id={trilha?.id ?? null} capa={trilha?.capa_id ?? null} salvo={trilha ? 'Tudo salvo' : ''} mudou={mudou} situacao={v.situacao} aoSituacao={(situacao) => m({ situacao })} titulo={v.titulo} aoTitulo={(titulo) => m({ titulo })} descricao={v.descricao} aoDescricao={(descricao) => m({ descricao })} e={e}
    enviar={() => e.enviar(() => salvarTrilha({ id: trilha?.id ?? null, ...v }), (r) => { setMudou(false); avisar(trilha ? 'Trilha salva.' : 'Trilha criada.'); if (!trilha) router.push(`/administracao/trilhas/${r.id}`); })}
    meio={<>
      <div className="pilha-p"><h2 className="t-titulo-4">Cursos, em ordem</h2>
        {v.cursos.length ? <ol className="lista cartao">{v.cursos.map((id, i) => { const c = cursos.find((x) => x.id === id); const nome = c?.titulo ?? 'Curso'; return <li key={id} className="linha"><span className="cresce quebra">{i + 1}. {nome}{c && c.situacao !== 'publicado' && <span className="sec"> ({SITUACAO_DO_CURSO[c.situacao].toLowerCase()})</span>}</span><BotaoIcone icone="sobe" rotulo={`Subir ${nome}`} disabled={i === 0} onClick={() => mover(i, -1)} /><BotaoIcone icone="desce" rotulo={`Descer ${nome}`} disabled={i === v.cursos.length - 1} onClick={() => mover(i, 1)} /><BotaoIcone icone="fechar" rotulo={`Tirar ${nome}`} onClick={() => m({ cursos: v.cursos.filter((x) => x !== id) })} /></li>; })}</ol> : <p className="sec">Nenhum curso ainda. Para publicar, a trilha precisa de ao menos um, já publicado.</p>}
        <Selecao rotulo="Acrescentar curso" vazio="Escolha um curso" opcoes={cursos.filter((c) => !v.cursos.includes(c.id)).map((c) => [String(c.id), c.situacao === 'publicado' ? c.titulo : `${c.titulo} (${SITUACAO_DO_CURSO[c.situacao].toLowerCase()})`] as const)} value="" onValor={(x) => { if (x) m({ cursos: [...v.cursos, Number(x)] }); }} />
      </div>
      <Categorias categorias={categorias} valor={v.categorias} aoMudar={(l) => m({ categorias: l })} /></>}
    lado={null} />;
}
