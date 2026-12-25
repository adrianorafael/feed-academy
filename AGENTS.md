# Instruções para agentes

Feed Academy: treinamento interno de uma empresa. Leia a [especificação](specs/0001-feed-academy.md) e a [arquitetura](docs/arquitetura.md) antes de mudar regra.

Next.js 16.5: a documentação certa é a do pacote, em `node_modules/next/dist/docs/`. TipTap e pdf.js: confira o `.d.ts` instalado. Não confie na memória.

## Regras

- Regra e permissão moram no banco. Leitura é RLS; escrita é função `security definer` que confere o perfil. A tela só esconde botão.
- Função nova que lê `auth.uid()` passa por `privado.tem_perfil` ou `privado.ativo`: são elas que conferem se a sessão ainda existe.
- O gabarito nunca sai do banco para o Aluno, nem depois do envio.
- Toda página começa por `exigirSessao` ou `exigirPerfil`; toda ação, por `agir`. O que a pessoa não pode ver responde como inexistente.
- `clienteAdmin` (chave secreta) só no servidor e só depois de conferir a permissão.
- `process.env` só em `lib/env.ts`. `lib/dominio` é puro.
- Texto formatado é JSON validado que vira elemento do React. Nunca `dangerouslySetInnerHTML`.
- Bloco novo entra em `lib/dominio/blocos.ts`, `components/conteudo.tsx` e `telas/conteudos.tsx`.
- Relatório novo entra em `lib/dominio/relatorios.ts`, em função `rel_*` e na lista de `exportar_relatorio`.
- `app/feedsm.css` é cópia do FeedSM. Não edite.
- Nada de `style` em linha nem `next/image`: a CSP bloqueia.
- Texto em português do Brasil, curto, sem travessão.
- Migração já publicada não se edita. Crie outra, compatível com a versão no ar.
- E-mail, nome e resposta de aluno nunca vão para o registro.
- Commit sem atribuição de IA. O hook confere.

## Antes de entregar

`npm run lint`, `npm run typecheck`, `npm test`, `npm run test:integration`, `npm run build`, `npm run test:telas` e `npm run scan`.

## Armadilhas já encontradas

- Função como propriedade de componente de cliente quebra só no navegador, com o erro 441. Por isso `Paginas` fica fora de `ui.tsx`.
- O `fetch` do Next duplica o corpo da resposta: `reader.cancel()` espera a outra metade para sempre. Leia com `arrayBuffer`.
- A API do Supabase devolve no máximo mil linhas. Use `todos`, ou `exportar_relatorio` para relatório.
- Resposta acima de 4,5 MB na Vercel precisa sair em partes: `emPartes`.
- `loading.tsx` faz a página inexistente responder 200. Teste pelo texto, não pelo código.
- No pdf.js, documento sem `worker` próprio encerra o leitor compartilhado ao fechar. Passe o nosso, como em `leitor-pdf.tsx`.
- O app aceita 10 entradas por conta a cada 15 minutos. Nos testes de tela, use `entrar`, que reaproveita a sessão.
- O TipTap embute folha de estilo: `injectCSS: false`.
