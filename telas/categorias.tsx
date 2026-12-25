'use client';
import { useState } from 'react';
import { useRecado } from '@/components/moldura';
import { Botao, BotaoIcone, Cabecalho, Selecao, Texto, Vazio } from '@/components/ui';
import { excluirCategoria, salvarCategoria } from '@/lib/acoes/catalogo';
import type { Categoria } from '@/lib/dominio/catalogo';
import { Confirmar, Formulario } from './formulario';

export function Categorias({ categorias }: { categorias: Categoria[] }) {
  const avisar = useRecado();
  const [editando, setEditando] = useState<{ id: number | null; nome: string; pai: number | null } | null>(null);
  const [excluindo, setExcluindo] = useState<Categoria | null>(null);
  const raizes = categorias.filter((c) => c.pai_id === null);
  const filhas = (id: number) => categorias.filter((c) => c.pai_id === id);
  const temFilhas = editando?.id != null && filhas(editando.id).length > 0;
  const botoes = (c: Categoria) => <><BotaoIcone icone="editar" rotulo={`Editar ${c.nome}`} onClick={() => setEditando({ id: c.id, nome: c.nome, pai: c.pai_id })} /><BotaoIcone icone="lixo" rotulo={`Excluir ${c.nome}`} onClick={() => setExcluindo(c)} /></>;
  return (<>
    <Cabecalho titulo="Categorias" sub="Organizam o catálogo em dois níveis: categoria e subcategoria."><Botao tipo="primario" icone="novo" onClick={() => setEditando({ id: null, nome: '', pai: null })}>Criar categoria</Botao></Cabecalho>
    {raizes.length ? raizes.map((r) => <section key={r.id} className="cartao" aria-label={r.nome}><header><h2 className="t-titulo-4 cresce">{r.nome}</h2><span className="fila"><Botao tipo="terciario" icone="novo" onClick={() => setEditando({ id: null, nome: '', pai: r.id })}>Subcategoria<span className="visualmente-oculto"> em {r.nome}</span></Botao>{botoes(r)}</span></header>
      {filhas(r.id).length ? <ul className="lista">{filhas(r.id).map((c) => <li key={c.id} className="linha"><span className="cresce quebra">{c.nome}</span>{botoes(c)}</li>)}</ul> : <p className="corpo sec">Sem subcategorias.</p>}</section>)
      : <Vazio icone="categorias" titulo="Nenhuma categoria ainda"><p className="sec">Crie a primeira para organizar o catálogo.</p></Vazio>}
    {editando && <Formulario titulo={editando.id ? 'Editar categoria' : editando.pai ? 'Criar subcategoria' : 'Criar categoria'} campos={['nome']} aoFechar={() => setEditando(null)} enviar={() => salvarCategoria(editando)} aoConcluir={() => avisar('Categoria salva.')}>{(erro) => (<>
      <Texto rotulo="Nome" maxLength={80} autoComplete="off" value={editando.nome} onValor={(nome) => setEditando({ ...editando, nome })} erro={erro('nome')} />
      <Selecao rotulo="Dentro de" vazio="Nenhuma, é uma categoria" opcoes={raizes.filter((r) => r.id !== editando.id).map((r) => [String(r.id), r.nome] as const)} value={editando.pai ?? ''} disabled={temFilhas} {...(temFilhas ? { ajuda: 'Ela tem subcategorias, por isso não pode virar uma.' } : {})} onValor={(v) => setEditando({ ...editando, pai: v ? Number(v) : null })} /></>)}</Formulario>}
    {excluindo && <Confirmar titulo="Excluir categoria" botao="Excluir categoria" aoFechar={() => setExcluindo(null)} acao={() => excluirCategoria(excluindo.id)} aoConcluir={() => avisar('Categoria excluída.')}><p><strong>{excluindo.nome}</strong> {filhas(excluindo.id).length ? 'e as subcategorias dela saem do catálogo.' : 'sai do catálogo.'} Os cursos e as trilhas continuam, só perdem este vínculo.</p></Confirmar>}
  </>);
}
