import { BotaoLink, Vazio } from '@/components/ui';

export default function NaoEncontrada() {
  return <div className="publica"><main><Vazio pagina icone="busca" titulo="Não encontramos esta página"><p className="sec">Confira o endereço ou volte ao início.</p><BotaoLink tipo="primario" href="/">Ir para o início</BotaoLink></Vazio></main></div>;
}
