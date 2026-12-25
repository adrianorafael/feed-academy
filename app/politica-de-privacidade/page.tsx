import type { Metadata } from 'next';
import { Publica } from '@/components/publica';
import { Cabecalho } from '@/components/ui';

export const metadata: Metadata = { title: 'Política de Privacidade' };
export default function Pagina() {
  return (
    <Publica><Cabecalho titulo="Política de Privacidade" sub="Quais dados o Feed Academy guarda, para quê e por quanto tempo." />
      <div className="texto-justo pilha">
        <h2 className="t-titulo-4">O que guardamos</h2>
        <p>Nome, e-mail e perfis de acesso, cadastrados pelo Administrador da empresa. Conforme você estuda, guardamos matrículas, prazos, conteúdos concluídos, respostas e notas das avaliações e certificados. A senha fica cifrada: ninguém consegue lê-la, nem o Administrador.</p>
        <h2 className="t-titulo-4">Para que usamos</h2>
        <p>Para dar acesso aos treinamentos, acompanhar o aprendizado, cumprir prazos e emitir certificados. Não vendemos dados, não mostramos anúncios e não usamos ferramenta de rastreamento.</p>
        <h2 className="t-titulo-4">Quem vê</h2>
        <p>Você vê os seus dados. Os Administradores da empresa veem os de todos, inclusive notas e respostas. Quem produz os cursos não vê os resultados. Quem tiver o código de um certificado vê só o nome do aluno, o curso e a data de conclusão.</p>
        <h2 className="t-titulo-4">Onde ficam</h2>
        <p>Os dados e arquivos ficam no Supabase, e o sistema roda na Vercel. Os vídeos vêm do Cloudflare Stream, que recebe o endereço de rede de quem assiste.</p>
        <h2 className="t-titulo-4">Por quanto tempo</h2>
        <p>Enquanto a empresa mantiver o Feed Academy. Uma conta desativada perde o acesso, e o histórico e os certificados continuam guardados como registro do treinamento.</p>
        <h2 className="t-titulo-4">Cookies</h2>
        <p>Usamos só os necessários: os que mantêm você conectado e o que lembra se você prefere o tema claro ou o escuro.</p>
        <h2 className="t-titulo-4">Seus direitos</h2>
        <p>Você pode pedir acesso, correção ou exclusão dos seus dados, como prevê a Lei Geral de Proteção de Dados. Fale com o Administrador do Feed Academy na sua empresa.</p>
      </div>
    </Publica>
  );
}
