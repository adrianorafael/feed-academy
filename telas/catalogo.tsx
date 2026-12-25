'use client';
import Link from 'next/link';
import { useState } from 'react';
import { SelecaoSimples } from '@/components/campos';
import { Filtros } from '@/components/filtros';
import { useRecado } from '@/components/moldura';
import { Botao, BotaoIcone, Texto } from '@/components/ui';
import { excluirFiltro, salvarFiltro } from '@/lib/acoes/jornada';
import { enderecoDosFiltros, type Categoria, type Filtros as F } from '@/lib/dominio/catalogo';
import { Confirmar, Formulario } from './formulario';

export function FiltrosDoCatalogo({ f, categorias, salvos }: { f: F; categorias: Categoria[]; salvos: { id: number; nome: string; filtros: F }[] }) {
  const avisar = useRecado();
  const [categoria, setCategoria] = useState(f.categoria ?? '');
  const [salvando, setSalvando] = useState(false);
  const [nome, setNome] = useState('');
  const [excluindo, setExcluindo] = useState<{ id: number; nome: string } | null>(null);
  const daCategoria = categorias.filter((c) => c.pai_id !== null && (!categoria || c.pai_id === Number(categoria)));
  const nomeDe = (id: number | null) => categorias.find((c) => c.id === id)?.nome ?? '';
  const aqui = enderecoDosFiltros(f);
  const algum = aqui !== '/';
  return (
    <div className="pilha">
      <Filtros acao="/" rotulo="Filtrar">
        {f.busca && <input type="hidden" name="busca" value={f.busca} />}
        <SelecaoSimples rotulo="Tipo" name="tipo" vazio="Cursos e trilhas" opcoes={[['curso', 'Cursos'], ['trilha', 'Trilhas']]} defaultValue={f.tipo ?? ''} />
        <SelecaoSimples rotulo="Categoria" name="categoria" vazio="Todas" opcoes={categorias.filter((c) => c.pai_id === null).map((c) => [String(c.id), c.nome] as const)} value={categoria} onChange={(e) => setCategoria(e.target.value)} />
        <SelecaoSimples key={categoria} rotulo="Subcategoria" name="subcategoria" vazio="Todas" opcoes={daCategoria.map((c) => [String(c.id), categoria ? c.nome : `${nomeDe(c.pai_id)}: ${c.nome}`] as const)} defaultValue={daCategoria.some((c) => String(c.id) === f.subcategoria) ? f.subcategoria : ''} />
        <fieldset className="grupo-de-opcoes"><legend className="visualmente-oculto">Mostrar</legend>
          <label className="opcao"><input type="checkbox" name="matriculados" value="1" defaultChecked={!!f.matriculados} />Meus cursos e trilhas</label>
          <label className="opcao"><input type="checkbox" name="atribuidos" value="1" defaultChecked={!!f.atribuidos} />Atribuídos a mim</label>
          <label className="opcao"><input type="checkbox" name="ocultar" value="1" defaultChecked={!!f.ocultar} />Ocultar concluídos</label>
        </fieldset>
      </Filtros>
      {(salvos.length > 0 || algum) && <div className="etiquetas">
        {salvos.length > 0 && <span className="sec t-legenda">Filtros salvos:</span>}
        {salvos.map((s) => { const para = enderecoDosFiltros(s.filtros); return <span key={s.id} className="chip"><Link href={para} aria-current={para === aqui ? 'true' : undefined}>{s.nome}</Link><BotaoIcone icone="fechar" rotulo={`Excluir o filtro ${s.nome}`} onClick={() => setExcluindo(s)} /></span>; })}
        {algum && <><Botao tipo="terciario" icone="salvo" onClick={() => { setNome(''); setSalvando(true); }}>Salvar estes filtros</Botao><Link href="/" className="link-texto">Limpar</Link></>}
      </div>}
      {salvando && <Formulario titulo="Salvar filtros" campos={['nome']} aoFechar={() => setSalvando(false)} enviar={() => salvarFiltro(nome, f)} aoConcluir={() => avisar('Filtro salvo.')}>{() => <Texto rotulo="Nome do filtro" maxLength={60} autoComplete="off" value={nome} onValor={setNome} />}</Formulario>}
      {excluindo && <Confirmar titulo="Excluir filtro" botao="Excluir" aoFechar={() => setExcluindo(null)} acao={() => excluirFiltro(excluindo.id)} aoConcluir={() => avisar('Filtro excluído.')}><p>O filtro <strong>{excluindo.nome}</strong> sai da sua lista. Os cursos não mudam.</p></Confirmar>}
    </div>
  );
}
