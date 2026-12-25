import { BotaoLink, Vazio } from '@/components/ui';

export default function NaoEncontrada() {
  return <Vazio pagina icone="busca" titulo="Não encontramos esta página"><p className="sec">Ela não existe, foi retirada ou você não tem acesso a ela.</p><BotaoLink tipo="primario" href="/">Ir para o início</BotaoLink></Vazio>;
}
