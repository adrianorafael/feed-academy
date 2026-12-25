'use client';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { useRecado } from '@/components/moldura';
import { Botao, BotaoIcone, BotaoLink, Icone, Texto, Vazio, type NomeDoIcone } from '@/components/ui';
import { excluirConteudo, ordenarConteudos, salvarConteudo } from '@/lib/acoes/conteudos';
import { enderecoDoVideo, lerVideo, type Bloco, type Documento } from '@/lib/dominio/blocos';
import { CampoDeArquivo } from './campo-de-arquivo';
import { EditorDeTexto } from './editor-de-texto';
import { Aviso, Confirmar, useEnvio } from './formulario';
import { useAvisoAoSair } from './sair-sem-salvar';

type Linha = { id: number; titulo: string; ordem: number };
export function ListaDeConteudos({ curso, linhas, publicado }: { curso: number; linhas: Linha[]; publicado: boolean }) {
  const avisar = useRecado();
  const e = useEnvio();
  const [excluindo, setExcluindo] = useState<Linha | null>(null);
  const mover = (i: number, d: -1 | 1) => { const ids = linhas.map((l) => l.id); [ids[i], ids[i + d]] = [ids[i + d]!, ids[i]!]; e.enviar(() => ordenarConteudos(curso, ids), () => avisar('Ordem salva.')); };
  const base = `/producao/cursos/${curso}/conteudos`;
  if (!linhas.length) return <Vazio icone="livro" titulo="Nenhum conteúdo ainda"><p className="sec">O curso precisa de ao menos um para ser publicado.</p><BotaoLink tipo="primario" icone="novo" href={`${base}/novo`}>Criar conteúdo</BotaoLink></Vazio>;
  return (<>
    <Aviso texto={e.geral} />
    <div className="cartao"><ol className="lista">{linhas.map((l, i) => <li key={l.id} className="linha">
      <Link className="titulo-link cresce" href={`${base}/${l.id}`}>{i + 1}. {l.titulo}</Link>
      <BotaoIcone icone="sobe" rotulo={`Subir ${l.titulo}`} disabled={i === 0 || e.fazendo} onClick={() => mover(i, -1)} /><BotaoIcone icone="desce" rotulo={`Descer ${l.titulo}`} disabled={i === linhas.length - 1 || e.fazendo} onClick={() => mover(i, 1)} />
      <BotaoIcone icone="lixo" rotulo={`Excluir ${l.titulo}`} onClick={() => setExcluindo(l)} />
    </li>)}</ol></div>
    {excluindo && <Confirmar titulo="Excluir conteúdo" botao="Excluir conteúdo" aoFechar={() => setExcluindo(null)} acao={() => excluirConteudo(excluindo.id)} aoConcluir={() => avisar('Conteúdo excluído.')}><p><strong>{excluindo.titulo}</strong> sai do curso e não volta. Quem já concluiu o curso continua com ele concluído.{publicado && ' O curso está publicado: a mudança vale na hora.'}</p></Confirmar>}
  </>);
}

const TIPOS: [Bloco['tipo'], string, NomeDoIcone][] = [['texto', 'Texto', 'texto'], ['video', 'Vídeo', 'video'], ['imagem', 'Imagem', 'imagem'], ['pdf', 'PDF', 'pdf']];
/** Enquanto se edita, o bloco pode estar incompleto. Só completo ele grava. */
type EmEdicao = { id: string; tipo: Bloco['tipo']; doc: Documento; conta: string | null; video: string; colado: string; arquivo: string; nome: string; titulo: string; alternativo: string; legenda: string; largura?: number | undefined; altura?: number | undefined };
const novo = (tipo: Bloco['tipo']): EmEdicao => ({ id: crypto.randomUUID(), tipo, doc: { type: 'doc', content: [{ type: 'paragraph' }] }, conta: null, video: '', colado: '', arquivo: '', nome: '', titulo: '', alternativo: '', legenda: '' });
const abrir = (b: Bloco, nomes: Record<string, string>): EmEdicao => ({ ...novo(b.tipo), ...b, ...(b.tipo === 'video' ? { colado: enderecoDoVideo(b) } : {}), ...('arquivo' in b ? { nome: nomes[b.arquivo] ?? '' } : {}) });
function fechar(b: EmEdicao): Bloco | string {
  const { id, titulo, alternativo, legenda, arquivo, largura, altura } = b;
  switch (b.tipo) {
    case 'texto': return { id, tipo: 'texto', doc: b.doc };
    case 'video': return b.video ? { id, tipo: 'video', conta: b.conta, video: b.video, titulo } : 'Cole o endereço de um vídeo do Cloudflare Stream.';
    case 'imagem': return arquivo ? { id, tipo: 'imagem', arquivo, alternativo, legenda, largura, altura } : 'Escolha a imagem.';
    case 'pdf': return arquivo ? { id, tipo: 'pdf', arquivo, titulo } : 'Escolha o PDF.';
  }
}

export function EditarConteudo({ curso, conteudo, nomes }: { curso: number; conteudo: { id: number; titulo: string; blocos: Bloco[]; versao: number } | null; nomes: Record<string, string> }) {
  const router = useRouter();
  const avisar = useRecado();
  const e = useEnvio(['titulo']);
  const [titulo, setTitulo] = useState(conteudo?.titulo ?? '');
  const [blocos, setBlocos] = useState<EmEdicao[]>(() => (conteudo ? conteudo.blocos.map((b) => abrir(b, nomes)) : [novo('texto')]));
  const [versao, setVersao] = useState(conteudo?.versao ?? null);
  const [mudou, setMudou] = useState(false);
  const [faltas, setFaltas] = useState<Record<string, string>>({});
  const [enviando, setEnviando] = useState(0);
  useAvisoAoSair(mudou);
  const mexer = (l: EmEdicao[]) => { setBlocos(l); setMudou(true); };
  const mudar = (id: string, m: Partial<EmEdicao>) => { setBlocos((l) => l.map((b) => (b.id === id ? { ...b, ...m } : b))); setMudou(true); setFaltas((f) => Object.fromEntries(Object.entries(f).filter(([k]) => k !== id))); };
  const mover = (i: number, d: -1 | 1) => { const l = [...blocos]; [l[i], l[i + d]] = [l[i + d]!, l[i]!]; mexer(l); };
  const salvar = () => {
    const prontos = blocos.map((b) => [b.id, fechar(b)] as const);
    const f = Object.fromEntries(prontos.filter((p): p is [string, string] => typeof p[1] === 'string'));
    setFaltas(f);
    const primeira = Object.keys(f)[0];
    if (primeira) { document.getElementById(`bloco-${primeira}`)?.scrollIntoView({ block: 'center' }); return; }
    e.enviar(() => salvarConteudo({ curso, id: conteudo?.id ?? null, titulo, blocos: prontos.map((p) => p[1]), versao }), (r) => {
      setVersao(r.versao); setMudou(false); avisar('Conteúdo salvo.');
      if (!conteudo) router.replace(`/producao/cursos/${curso}/conteudos/${r.id}`);
    });
  };
  return (
    <form className="pilha" noValidate onSubmit={(ev) => { ev.preventDefault(); if (!e.fazendo && !enviando) salvar(); }}>
      <Texto rotulo="Título" maxLength={160} autoComplete="off" value={titulo} onValor={(v) => { setTitulo(v); setMudou(true); }} erro={e.doCampo('titulo')} />
      {blocos.map((b, i) => { const [, nome, icone] = TIPOS.find(([t]) => t === b.tipo)!; const nome1 = `${nome}, bloco ${i + 1}`; return (
        <section key={b.id} id={`bloco-${b.id}`} className="bloco-em-edicao" aria-label={nome1}>
          <header><span className="fila sec"><Icone nome={icone} />{nome}</span><span className="fila"><BotaoIcone icone="sobe" rotulo={`Subir: ${nome1}`} disabled={i === 0} onClick={() => mover(i, -1)} /><BotaoIcone icone="desce" rotulo={`Descer: ${nome1}`} disabled={i === blocos.length - 1} onClick={() => mover(i, 1)} /><BotaoIcone icone="lixo" rotulo={`Tirar: ${nome1}`} onClick={() => mexer(blocos.filter((x) => x.id !== b.id))} /></span></header>
          {b.tipo === 'texto' && <EditorDeTexto inicial={b.doc} rotulo={nome1} aoMudar={(doc) => mudar(b.id, { doc })} />}
          {b.tipo === 'video' && <>
            <Texto rotulo="Endereço ou código do vídeo" ajuda="Copie do painel do Cloudflare Stream. Vale o endereço, o código de incorporação ou o identificador." autoComplete="off" value={b.colado} erro={faltas[b.id] ?? (b.colado && !b.video ? 'Não reconhecemos um vídeo do Cloudflare Stream aqui.' : undefined)} onValor={(colado) => { const v = lerVideo(colado); mudar(b.id, { colado, conta: v?.conta ?? null, video: v?.video ?? '' }); }} />
            <Texto rotulo="Título do vídeo" ajuda="O leitor de tela lê este título." maxLength={160} value={b.titulo} onValor={(v) => mudar(b.id, { titulo: v })} />
            {b.video && <iframe className="video" src={enderecoDoVideo(b)} title={b.titulo || 'Vídeo'} loading="lazy" allow="fullscreen" />}</>}
          {b.tipo === 'imagem' && <>
            {/* eslint-disable-next-line @next/next/no-img-element -- o endereço confere o acesso e redireciona; next/image injeta style e a CSP barra */}
            {b.arquivo && <figure className="figura"><img src={`/arquivos/${b.arquivo}`} alt="" onLoad={(ev) => { const { naturalWidth: largura, naturalHeight: altura } = ev.currentTarget; if (largura && altura) setBlocos((l) => l.map((x) => (x.id === b.id ? { ...x, largura, altura } : x))); }} /></figure>}
            <CampoDeArquivo rotulo="Imagem" aceita="image/jpeg,image/png,image/webp" ajuda="JPG, PNG ou WebP, até 5 MB." destino={{ curso, trilha: null, uso: 'conteudo' }} temArquivo={!!b.arquivo} aoOcupar={(s) => setEnviando((n) => n + (s ? 1 : -1))} aoEnviar={(arquivo, n) => mudar(b.id, { arquivo, nome: n })} />
            {faltas[b.id] && <p className="erro-campo" role="alert"><Icone nome="erro" tamanho={16} />{faltas[b.id]}</p>}
            <Texto rotulo="Descrição da imagem" ajuda="O que ela mostra, para quem não a vê. Se for só enfeite, deixe vazio." maxLength={500} value={b.alternativo} onValor={(v) => mudar(b.id, { alternativo: v })} />
            <Texto rotulo="Legenda (opcional)" maxLength={300} value={b.legenda} onValor={(v) => mudar(b.id, { legenda: v })} /></>}
          {b.tipo === 'pdf' && <>
            {b.arquivo && <p className="fila"><Icone nome="pdf" /><a className="link-texto quebra" href={`/arquivos/${b.arquivo}`} target="_blank" rel="noopener">{b.nome || 'Abrir PDF'}</a></p>}
            <CampoDeArquivo rotulo="PDF" aceita="application/pdf" ajuda="Até 50 MB. O aluno lê na própria página." destino={{ curso, trilha: null, uso: 'conteudo' }} temArquivo={!!b.arquivo} aoOcupar={(s) => setEnviando((n) => n + (s ? 1 : -1))} aoEnviar={(arquivo, n) => mudar(b.id, { arquivo, nome: n, titulo: b.titulo || n.replace(/\.pdf$/i, '').slice(0, 160) })} />
            {faltas[b.id] && <p className="erro-campo" role="alert"><Icone nome="erro" tamanho={16} />{faltas[b.id]}</p>}
            <Texto rotulo="Título do documento" maxLength={160} value={b.titulo} onValor={(v) => mudar(b.id, { titulo: v })} /></>}
        </section>); })}
      <div className="acoes" role="group" aria-label="Acrescentar bloco"><span className="sec">Acrescentar:</span>{TIPOS.map(([t, nome, icone]) => <Botao key={t} icone={icone} disabled={blocos.length >= 200} onClick={() => mexer([...blocos, novo(t)])}>{nome}</Botao>)}</div>
      <Aviso texto={e.geral} />
      <div className="barra-de-salvar"><span className="sec" role="status">{enviando ? 'Enviando arquivo' : mudou ? 'Há mudanças por salvar' : conteudo ? 'Tudo salvo' : ''}</span><span className="acoes">{conteudo && <BotaoLink icone="olho" href={`/producao/cursos/${curso}/pre-visualizar/${conteudo.id}`}>Pré-visualizar</BotaoLink>}<Botao tipo="primario" type="submit" carregando={e.fazendo} disabled={enviando > 0}>Salvar</Botao></span></div>
    </form>
  );
}
