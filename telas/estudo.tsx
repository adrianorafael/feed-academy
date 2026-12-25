'use client';
import { useRouter } from 'next/navigation';
import { useEffect } from 'react';
import { useRecado } from '@/components/moldura';
import { Botao, BotaoLink, Icone } from '@/components/ui';
import { abrirConteudo, concluirConteudo, matricular } from '@/lib/acoes/jornada';
import { Aviso, useEnvio } from './formulario';

export function Matricular({ tipo, id }: { tipo: 'curso' | 'trilha'; id: number }) {
  const avisar = useRecado();
  const e = useEnvio();
  return <div className="pilha-p items-start"><Botao tipo="primario" icone="novo" carregando={e.fazendo} onClick={() => e.enviar(() => matricular(tipo, id), () => avisar('Matrícula feita.'))}>{tipo === 'curso' ? 'Matricular no curso' : 'Matricular na trilha'}</Botao><Aviso texto={e.geral} /></div>;
}

/** Anota onde a pessoa parou. Roda no navegador: a pré-carga do link não conta como visita. */
export function Visita({ conteudo }: { conteudo: number }) {
  useEffect(() => { void abrirConteudo(conteudo).catch(() => {}); }, [conteudo]);
  return null;
}

export type Navegacao = { anterior: string | null; proxima: string | null; curso: string };
export function PeDoConteudo({ id, feito, nav, avaliacao }: { id: number; feito: boolean; nav: Navegacao | null; avaliacao: string | null }) {
  const router = useRouter();
  const avisar = useRecado();
  const e = useEnvio();
  const concluir = () => e.enviar(() => concluirConteudo(id), (r) => {
    avisar(r.curso_concluido ? 'Curso concluído. Parabéns!' : r.conteudos_feitos && r.tem_avaliacao ? 'Conteúdos concluídos. A avaliação está liberada.' : 'Conteúdo concluído.');
    if (nav?.proxima) router.push(nav.proxima);
    else if (nav) router.push(r.conteudos_feitos && !r.curso_concluido && avaliacao ? avaliacao : nav.curso);
  });
  return (
    <div className="pilha"><Aviso texto={e.geral} />
      <nav className="acoes justify-between" aria-label="Páginas do curso">
        {nav?.anterior ? <BotaoLink icone="seta-esquerda" href={nav.anterior}>Anterior</BotaoLink> : <span />}
        <span className="acoes">
          {feito ? <span className="fila sec"><Icone nome="ok" />Concluído</span> : <Botao tipo="primario" icone="certo" carregando={e.fazendo} onClick={concluir}>{nav?.proxima ? 'Concluir e avançar' : 'Marcar como concluído'}</Botao>}
          {nav?.proxima && <BotaoLink icone="seta-direita" href={nav.proxima}>Próxima</BotaoLink>}
        </span>
      </nav>
    </div>
  );
}
