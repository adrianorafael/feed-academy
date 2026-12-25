# Feed Academy

Treinamento interno para uma empresa: cursos, trilhas, prazos, avaliações, certificados e relatórios.

- **Aluno:** catálogo com filtros salvos, progresso, avaliação e certificado em PDF. Funciona inteiro no celular.
- **Produtor:** páginas com texto, vídeo do Cloudflare Stream, imagem e PDF, mais a avaliação dos cursos dele.
- **Administrador:** pessoas, categorias, cursos, trilhas, atribuições, layout do certificado e relatórios com CSV.

Next.js 16.5, Supabase (Postgres, Auth e Storage) e o design system FeedSM.

## Rodar na sua máquina

Precisa de Node 22.18 ou 24.3 em diante e de Docker.

```bash
npm ci
git config core.hooksPath .githooks
npx supabase start
cp .env.example .env.local   # preencha com o que o comando acima mostrou
npm run db:seed              # primeiro Administrador
npm run db:seed:exemplos     # opcional: pessoas e cursos fictícios
npm run dev
```

Abra http://localhost:3000. Os e-mails de recuperação caem em http://127.0.0.1:54324.

## Publicar

1. Crie o projeto no Supabase e aplique as migrações: `npx supabase link` e `npm run db:migrate`.
2. Faça os ajustes de painel da lista em [Segurança](docs/seguranca.md#ajustes-fora-do-código). Sem eles, a recuperação de senha não funciona.
3. Na Vercel, importe o repositório e cadastre as variáveis do `.env.example`. As de `ADMIN_` e `QA_` não vão para lá.
4. Rode `npm run db:seed` com os dados do projeto novo, entre e troque a senha.
5. Execute o [roteiro de testes](qa/roteiro-de-testes.md) no preview antes de promover.

## Comandos

| Comando | O que faz |
| --- | --- |
| `npm test` | Regras puras, segurança e geração do PDF |
| `npm run test:integration` | Permissões e jornada contra o Supabase local |
| `npm run test:telas` | Todas as telas em 1280 e 360 px, acessibilidade, jornadas dos três perfis e situações de borda |
| `npm run lint`, `npm run typecheck` | Código e tipos |
| `npm run scan` | Segredo, SQL montado à mão, linguagem e documentação |
| `npm run db:reset:local` | Recria o banco local. Apaga tudo que há nele |

`test:telas` pede o servidor no ar (`npm run build && npm start`), os exemplos recém-criados e o Playwright com Chromium. `BASE_URL` muda o endereço testado e `FOTOS` guarda imagens numa pasta.

## Documentação

| Documento | Para quê |
| --- | --- |
| [Especificação](specs/0001-feed-academy.md) | Requisitos, regras e decisões |
| [Arquitetura](docs/arquitetura.md) | Camadas e onde fica cada coisa |
| [Banco de dados](docs/banco-de-dados.md) | Tabelas, permissões e funções |
| [Segurança](docs/seguranca.md) | Defesas, ajustes de painel e o que fazer se vazar |
| [Design system](docs/design-system.md) | O que vem do FeedSM e o que o Academy acrescenta |
| [Manutenção](docs/manutencao.md) | Onde mudar e como diagnosticar |
| [Roteiro de testes](qa/roteiro-de-testes.md) | O que é automático e o que se confere à mão |
