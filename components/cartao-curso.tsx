import Link from 'next/link';
import type { Item } from '@/lib/dominio/catalogo';
import { horas, plural } from '@/lib/formatos';
import { EtiquetaDaJornada, PrazoEmAberto } from './situacao';
import { Etiqueta, Icone, Progresso } from './ui';

export function Capa({ id, tipo, mini }: { id: string | null; tipo: 'curso' | 'trilha'; mini?: boolean }) {
  // eslint-disable-next-line @next/next/no-img-element -- o endereço confere o acesso e redireciona; next/image injeta style e a CSP barra
  return <div className={`capa ${mini ? 'capa--mini' : ''}`}>{id ? <img src={`/arquivos/${id}`} alt="" loading="lazy" /> : <Icone nome={tipo} tamanho={24} />}</div>;
}
export function CartaoDoCatalogo({ i, categorias, hoje, href }: { i: Item; categorias: string[]; hoje: string; href?: string }) {
  return (
    <li className="cartao-curso">
      <Capa id={i.capa_id} tipo={i.tipo} />
      <div className="dentro">
        <span className="t-legenda sec fila"><Icone nome={i.tipo} tamanho={16} />{i.tipo === 'curso' ? 'Curso' : `Trilha, ${plural(i.cursos ?? 0, 'curso', 'cursos')}`}, {horas(i.carga_horaria)}</span>
        <h3 className="t-titulo-4"><Link className="titulo-link" href={href ?? `/${i.tipo}s/${i.id}`}>{i.titulo}</Link></h3>
        {i.descricao && <p className="sec corta-2">{i.descricao}</p>}
        {categorias.length > 0 && <div className="etiquetas">{categorias.map((c) => <span key={c} className="chip">{c}</span>)}</div>}
        <div className="pe">
          {i.matriculado && i.situacao ? (<>
            <div className="etiquetas"><EtiquetaDaJornada s={i.situacao} />{i.atribuida && i.situacao !== 'concluido' && <Etiqueta tom="neutro" icone="pessoa">{i.tipo === 'trilha' ? 'Atribuída' : 'Atribuído'} a você</Etiqueta>}{i.prazo && i.situacao !== 'concluido' && <PrazoEmAberto prazo={i.prazo} hoje={hoje} />}</div>
            <Progresso valor={i.percentual} rotulo={`Progresso em ${i.titulo}`} /></>) : <span className="sec t-legenda">Você ainda não se matriculou</span>}
        </div>
      </div>
    </li>
  );
}
