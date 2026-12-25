# Spec: Feed Academy

| | |
| --- | --- |
| **Spec** | `0001-feed-academy` |
| **Status** | 🟢 aprovada |
| **Data** | 2026-12-25 |
| **Versão alvo** | 0.1.0 |
| **Stack** | Next.js 16.5 (App Router), React 19.3, Tailwind 4.3, Supabase (Postgres, Auth, Storage), na Vercel |
| **Design system** | FeedSM: cópia de `app/feedsm.css`, fontes IBM Plex e padrões de `components/ui.tsx` do Feed Wiki |
| **Nível de segurança** | **N3**: dados de desempenho e de prazo de terceiros (colaboradores) |
| **Squad (R19)** | Os papéis em sequência, numa sessão só, sem subagentes, por pedido da pessoa. Risco registrado na seção 8 |

## 1. Objetivo

Uma empresa capacita seu pessoal: publica cursos e trilhas, atribui com prazo, avalia, certifica e acompanha os resultados.

## 2. Fora de escopo

Múltiplas empresas, pagamentos, cadastro público, fóruns, chat, gamificação, aulas ao vivo, SCORM e e-mails, exceto o de recuperação de senha. Também ficam fora, por não terem sido pedidos: importação de usuários por planilha, certificado de trilha, banco de questões e exigência de assistir ao vídeo até o fim.

## 3. Requisitos funcionais

### Acesso e usuários

| # | Requisito |
| --- | --- |
| RF-001 | A pessoa entra com e-mail e senha e recupera a senha por e-mail. Não existe cadastro público. |
| RF-002 | O Administrador cria e edita usuários, define um ou mais perfis e ativa ou desativa contas. |
| RF-003 | O sistema recusa a mudança que deixaria a empresa sem Administrador ativo. |
| RF-004 | Quem é desativado perde o acesso na hora; histórico e certificados permanecem, e o certificado continua validável. |
| RF-005 | Usuário, curso ou trilha com histórico só pode ser desativado. Sem histórico, pode ser excluído, com confirmação. |

### Catálogo e conteúdo

| # | Requisito |
| --- | --- |
| RF-010 | O Administrador gerencia categorias em dois níveis. Excluir uma categoria só desfaz os vínculos. |
| RF-011 | O Administrador cria cursos com título, descrição, capa, carga horária, categorias, Produtores e situação, mesmo sem conteúdo. |
| RF-012 | O curso só é publicado com ao menos um conteúdo. O último conteúdo de um curso publicado não pode ser excluído. |
| RF-013 | O Produtor edita conteúdos e avaliação só dos cursos atribuídos a ele. Outro curso responde como inexistente. |
| RF-014 | Cada conteúdo é uma página com blocos de texto formatado, vídeo, imagem e PDF, em qualquer ordem e quantidade. Páginas e blocos são reordenáveis, também pelo teclado. |
| RF-015 | O PDF abre na própria página, inclusive no celular. |
| RF-016 | Curso com um conteúdo aparece sem divisões; com vários, com índice e navegação. |
| RF-017 | Administrador e Produtor pré-visualizam o curso como Aluno, sem gerar progresso. |
| RF-018 | O Administrador cria trilhas com título, descrição, capa, categorias, situação e cursos em ordem. |

### Matrícula, atribuição e progresso

| # | Requisito |
| --- | --- |
| RF-020 | O Aluno se matricula em cursos e trilhas publicados. A matrícula na trilha matricula em todos os cursos dela. |
| RF-021 | O Administrador atribui vários cursos e trilhas a vários alunos de uma vez, com prazo opcional. |
| RF-022 | O sistema distingue matrícula própria de atribuição. O Administrador muda ou remove o prazo e cancela a atribuição sem apagar o histórico. |
| RF-023 | A situação é não iniciado, em andamento, concluído ou atrasado. O atraso não bloqueia, e a conclusão fora do prazo fica registrada. |
| RF-024 | O Aluno marca cada conteúdo como concluído, vê o percentual no curso e na trilha e continua de onde parou. |
| RF-025 | O curso conclui ao terminar os conteúdos e, se houver avaliação, ao cumpri-la. A trilha conclui com todos os seus cursos. |
| RF-026 | Mudar conteúdo, avaliação ou trilha não desfaz conclusão registrada. |

### Avaliação e certificado

| # | Requisito |
| --- | --- |
| RF-030 | O curso pode ter uma avaliação final, liberada depois de todos os conteúdos, com questões de seleção única ou múltipla e pontuação por questão. |
| RF-031 | A questão múltipla só pontua com todas as corretas, e apenas elas. |
| RF-032 | Nota mínima é opcional. Com ela, o limite de tentativas é obrigatório: um número ou ilimitado. |
| RF-033 | Antes de iniciar, o Aluno vê nota mínima e tentativas restantes. Depois, vê nota e resultado, nunca o gabarito. |
| RF-034 | Esgotadas as tentativas, o Aluno fica bloqueado até o Administrador conceder extras. A concessão registra quem, quando e quantas. |
| RF-035 | Cada tentativa guarda em definitivo data, respostas, nota, resultado e a avaliação como era naquele momento. |
| RF-040 | A conclusão de curso com avaliação emite um único certificado por aluno e curso, imutável. |
| RF-041 | O Administrador define por curso fundo, logo, textos, cores e assinatura, com campos automáticos e prévia com dados de exemplo. |
| RF-042 | O Aluno vê e baixa o certificado em PDF. |
| RF-043 | Uma página pública valida o código e mostra só aluno, curso e data. |

### Painéis e relatórios

| # | Requisito |
| --- | --- |
| RF-050 | O catálogo mostra cards com capa, título, tipo, categorias, progresso, prazo e situação, com busca por título e filtros combináveis: tipo, categoria, subcategoria, matriculados, atribuídos a mim, ocultar concluídos. |
| RF-051 | O Aluno salva, reaplica e exclui combinações de filtros com nome. |
| RF-052 | O painel do Aluno traz em andamento, prazos, concluídos, tentativas e certificados. |
| RF-053 | O painel do Produtor lista seus cursos, com situação, quantidade de conteúdos e acesso à edição. |
| RF-054 | A visão geral do Administrador traz alunos ativos, matrículas, conclusões, taxa de conclusão, atrasos, taxa de aprovação e certificados. |
| RF-055 | Há relatórios por curso, trilha, aluno, avaliação, prazos e certificados, com os filtros aplicáveis, detalhe e CSV. |

## 4. Requisitos não funcionais

- WCAG 2.2 AA. Todas as funções do Aluno funcionam em 360 px de largura.
- LCP até 2,5 s e CLS até 0,1 no celular, medidos em laboratório.
- Listas e relatórios paginados, sem consulta por linha. Volume de referência: 2.000 usuários e 300 cursos.
- Temas claro e escuro, como no FeedSM.
- O CSV abre com acentos no Excel e neutraliza célula que começa como fórmula.

## 5. Modelo de dados

Uma migração inicial. RLS em todas as tabelas, no mesmo arquivo que as cria.

| Grupo | Tabelas |
| --- | --- |
| Pessoas | `perfis`, `papeis_usuario` |
| Catálogo | `categorias` (`pai_id`), `cursos`, `curso_categorias`, `curso_produtores`, `trilhas`, `trilha_cursos` (ordem), `trilha_categorias` |
| Conteúdo | `conteudos` (ordem, `blocos` em JSON validado por tipo), `arquivos` |
| Avaliação | `avaliacoes` (`questoes` em JSON), `tentativas` (cópia da avaliação e respostas), `tentativas_extras` |
| Jornada | `matriculas`, `matriculas_trilha`, `atribuicoes`, `conteudos_concluidos` |
| Certificado | `layouts_certificado`, `certificados` (cópia do layout e dos dados, código único) |
| Apoio | `filtros_salvos`, `auditoria`, `privado.eventos_limite` |

- **Leitura** por RLS. **Escrita com regra** (concluir, enviar avaliação, conceder, atribuir, emitir) só por função no banco, numa transação, que confere o perfil e registra em `auditoria`.
- A alternativa correta não é legível pelo Aluno em nenhum caminho. A correção acontece no banco.
- `tentativas`, `tentativas_extras` e `certificados` recusam alteração e exclusão por gatilho.
- "Atrasado" é calculado na leitura a partir do prazo, sem tarefa agendada.
- Storage privado: `imagens` (JPG, PNG, WebP, até 5 MB) e `documentos` (PDF, até 50 MB). O envio vai direto do navegador ao Storage por URL assinada, e o servidor confere os bytes antes de aceitar. Arquivo usado por certificado emitido não é apagado.

## 6. Telas e rotas

| Área | Rotas |
| --- | --- |
| Públicas | `/entrar`, `/recuperar-acesso`, `/redefinir-senha`, `/validar-certificado`, `/validar-certificado/[codigo]`, `/politica-de-privacidade` |
| Aluno | `/` (catálogo), `/meu-aprendizado`, `/cursos/[id]`, `/cursos/[id]/conteudos/[conteudo]`, `/cursos/[id]/avaliacao`, `/trilhas/[id]`, `/certificados/[id]` e `/certificados/[id]/pdf` |
| Produtor | `/producao`, `/producao/cursos/[id]`, `/producao/cursos/[id]/conteudos/[conteudo]`, `/producao/cursos/[id]/avaliacao`, `/producao/cursos/[id]/pre-visualizar` |
| Administrador | `/administracao`, `/administracao/usuarios`, `/administracao/categorias`, `/administracao/cursos`, `/administracao/cursos/[id]/certificado`, `/administracao/trilhas`, `/administracao/atribuicoes`, `/administracao/relatorios/[tipo]` e `/exportar` |
| Conta | `/minha-conta`, `/trocar-senha` |

Quem não é Aluno entra direto no painel do seu perfil. Quem acumula perfis alterna pelo menu. Toda tela tem carregando, vazio (com o próximo passo), erro (com nova tentativa) e sucesso. Ação destrutiva abre diálogo que nomeia o item e a consequência.

## 7. Regras de negócio

As marcadas com ✅ foram decididas na aprovação, seção 13.

- **RN-01** Curso inativo some do catálogo; quem já está matriculado continua e pode concluir.
- **RN-02** ✅ A ordem das páginas e a dos cursos da trilha é sugerida, não obrigatória. Só a avaliação é travada.
- **RN-03** ✅ Só o Administrador muda dados e situação do curso. O Produtor cuida de conteúdo e avaliação.
- **RN-04** Trilha só é publicada com ao menos um curso e todos publicados.
- **RN-05** ✅ Curso inativado depois sai da conta da trilha para quem ainda não o concluiu. Trilha sem nenhum outro curso exigível não conclui sozinha.
- **RN-06** Curso acrescentado a uma trilha matricula quem ainda não a concluiu. Quem concluiu continua concluído.
- **RN-07** Atribuir a quem já tem matrícula acrescenta atribuição e prazo, e mantém o progresso. Atribuir curso já concluído não o reabre.
- **RN-08** Cancelar a atribuição mantém o acesso se a pessoa se matriculou antes por conta própria. Sem isso, o item sai de "Meu aprendizado" e o progresso fica guardado; nova matrícula o retoma.
- **RN-09** Prazo vale até 23h59 do dia, no horário de Brasília. O prazo da trilha é da trilha e não vira prazo dos cursos.
- **RN-10** Tentativa conta ao ser enviada. Sair sem enviar não gasta tentativa.
- **RN-11** Aprovado não refaz. Sem nota mínima, há um único envio.
- **RN-12** Se a avaliação surge depois da conclusão, a conclusão vale e não há certificado retroativo.
- **RN-13** Sem layout próprio, o curso usa o layout padrão do Feed Academy.
- **RN-14** Nota é pontos obtidos sobre o total, comparada sem arredondar e exibida com até uma casa decimal.
- **RN-15** A avaliação tem de 1 a 200 questões, cada uma com pontos acima de zero. Questão única tem exatamente uma correta; múltipla, duas ou mais.
- **RN-16** Mudar o layout, o curso ou o nome da pessoa não muda certificado emitido.
- **RN-17** ✅ A conta nasce com senha provisória, mostrada uma vez ao Administrador e trocada no primeiro acesso.

## 7b. Linguagem

Leitor: colaborador da empresa, muitas vezes no celular e com prazo. Tom neutro e próximo. Termos fixos: curso, conteúdo, trilha, matrícula, atribuição, prazo, avaliação, tentativa, certificado. Nunca "reprovado" sozinho: sempre com a nota, a mínima e o que ainda dá para fazer. Bloqueio sempre diz quem pode liberar.

## 8. Segurança

| Item | Decisão |
| --- | --- |
| **Superfície** | Login, uploads, texto formatado, validação pública, CSV, incorporação de vídeo |
| **Autorização** | RLS e conferência no servidor em toda página, ação e rota. Recurso alheio responde 404. Perfil lido do banco, para a desativação valer na hora |
| **Texto formatado** | Guardado como JSON do editor, validado por esquema e desenhado como elementos React. Sem HTML cru |
| **Vídeo** | Só o identificador do vídeo é guardado; o endereço é montado pelo app. CSP libera apenas o domínio do Stream |
| **Validação pública** | Código aleatório de 128 bits ou mais e limite de taxa; a função devolve só três campos |
| **Limite de taxa** | Login, recuperação, validação e upload, contado no Postgres |
| **Segredos** | Secret key do Supabase, só no servidor. Credencial SMTP fica no painel do Supabase |
| **OWASP 2025** | A01 (RLS e servidor), A02 (CSP e cabeçalhos), A03 (versões exatas, `npm audit`, Dependabot), A04 (senha e sessão pelo Supabase Auth, HTTPS), A05 (parâmetros e escape), A06 (gabarito fora do alcance), A07 (limite e mensagem única), A08 (tentativa e certificado imutáveis), A09 (auditoria), A10 (erro fecha o acesso) |
| **Gasto** | Cloudflare Stream e, conforme o plano, Supabase e Vercel: alerta em cada painel antes de publicar |
| **Risco: sem segundo leitor** | Sem subagentes, quem escreve também verifica. Compensação: testes de RLS e de regra contra Postgres real e checklist da skill. Para independência, a pessoa pode abrir uma sessão nova de revisão |
| **Revisor humano (N3)** | A preencher pela pessoa. Sem o nome, o portão de release não abre |

## 8b. Dados pessoais

| Campo | Finalidade | Retenção |
| --- | --- | --- |
| Nome | Identificar e emitir certificado | Enquanto houver histórico |
| E-mail | Entrar e recuperar a senha | Enquanto a conta existir |
| Progresso, respostas, notas e prazos | Capacitação e relatórios | Definitiva, conforme o pedido |
| Autor de ação em `auditoria` | Rastrear mudanças | 2 anos |

A guarda definitiva precisa de base legal definida pela empresa. O Administrador exporta os dados de um aluno pelo relatório por aluno.

## 9. Critérios de aceite principais

```
RF-003  DADO um único Administrador ativo
        QUANDO ele tenta se desativar ou remover o próprio perfil
        ENTÃO a mudança é recusada com o motivo, na tela e no banco

RF-013  DADO um Produtor sem vínculo com o curso B
        QUANDO abre o endereço de edição de B ou chama a ação direto
        ENTÃO recebe 404 e nada muda

RF-023  DADO um curso com prazo ontem, não concluído
        QUANDO o Aluno o abre e conclui hoje
        ENTÃO ele aparecia como atrasado, passa a concluído e fica "fora do prazo"

RF-031  DADO uma questão com corretas A e C
        QUANDO o Aluno marca A, ou A, B e C
        ENTÃO a questão vale zero; só A e C juntas pontuam

RF-033  DADO um Aluno com a sessão aberta
        QUANDO consulta a API do Supabase direto, antes ou depois do envio
        ENTÃO nenhuma resposta indica qual alternativa é correta

RF-034  DADO limite 2 e duas reprovações
        QUANDO tenta de novo, é recusado; e o Administrador concede 1
        ENTÃO pode enviar exatamente mais uma vez, e a concessão fica registrada

RF-040  DADO um certificado emitido
        QUANDO título do curso, layout e nome da pessoa mudam
        ENTÃO o PDF e a validação continuam com os dados da emissão
```

## 10. Casos de teste

| Faixa | Cobre | Tipo |
| --- | --- | --- |
| Unitários | Nota, situação, percentual, conclusão de trilha, filtros, CSV, campos do certificado, validação de blocos | `npm test` |
| CT-001 a CT-039 | Um caminho feliz e um negativo por RF de acesso, conteúdo, jornada, avaliação e certificado | Integração, Postgres real |
| CT-SEC-001 a CT-SEC-020 | Cada tabela lida e gravada por anônimo, Aluno A contra B, Produtor alheio e desativado; gabarito; envio simultâneo acima do limite | RLS |
| CT-UI-001 a CT-UI-020 | Jornadas dos três perfis, celular em 360 px, teclado, temas, estados vazios e de erro | Playwright |

O que cada comando cobre, e o que se confere à mão, fica em `qa/roteiro-de-testes.md`.

## 11. Entrega

Construção em sequência: (1) base, tema, login e usuários; (2) categorias, cursos e editor; (3) trilhas, matrículas e progresso; (4) avaliação; (5) certificados; (6) catálogo e painéis; (7) relatórios; (8) verificação, roteiro e documentação. Cada etapa termina com testes passando e um commit.

Documentos: README, CHANGELOG, `AGENTS.md`, `docs/` (arquitetura, banco, design system, segurança, manutenção), `qa/roteiro-de-testes.md`.

## 12. Evidências

| Afirmação | Fonte | Verificado |
| --- | --- | --- |
| Design system do FeedSM: tokens, IBM Plex, componentes, sem `style` em linha | `app/feedsm.css` e `docs/design-system.md` do repositório `feed-wiki` | 2026-12-25 |
| Versões atuais: next 16.5.3, supabase-js 2.121.0, ssr 0.12.7, zod 4.6.7, tiptap 3.35.3 | `npm view` | 2026-12-25 |
| O e-mail padrão do Supabase só atende membros da organização e envia 2 por hora | supabase.com/docs/guides/auth/auth-smtp | 2026-12-25 |
| Plano Free: dois projetos ativos por pessoa e arquivo de até 50 MB | supabase.com/docs, páginas de cobrança e de limites de arquivo | 2026-12-25 |
| O player do Stream é um iframe em `customer-<código>.cloudflarestream.com/<id>/iframe`; o vídeo aceita `allowedOrigins` e `requireSignedURLs` | developers.cloudflare.com/stream/viewing-videos | 2026-12-25 |

## 13. Questões

Decididas na aprovação:

1. **Ordem (RN-02).** Livre. Só a avaliação é travada.
2. **Vídeo (RF-014).** Cola-se o link de um vídeo que já está no Cloudflare Stream.
3. **Publicação (RN-03).** Só o Administrador publica.
4. **Curso inativado dentro de trilha (RN-05).** Deixa de ser exigido.
5. **Primeiro acesso (RN-17).** Senha provisória entregue pelo Administrador.
6. **Repositório.** Continua público. É exceção à R2 da skill, aceita pela pessoa.

Em aberto, e necessárias só para publicar:

7. **Infraestrutura.** Qual projeto do Supabase e qual provedor SMTP?
8. **Revisor humano (N3)** e quem executa o QA no preview.

## Aprovação

| | |
| --- | --- |
| **Aprovada em** | 2026-12-25 |
| **Por** | Responsável pelo repositório |
| **Alterações pedidas** | Nenhuma. As propostas foram aceitas, e o repositório continua público |

### Ajustes de desenho durante a construção

Nenhum muda requisito.

- Blocos e questões ficam em JSON dentro do conteúdo e da avaliação: são sempre lidos e gravados juntos, com controle de versão.
- As rotas do Produtor são `/producao`, porque o Administrador usa as mesmas.
- A sessão é conferida no banco a cada leitura: sair, trocar a senha e desativar valem na hora, mesmo com token no prazo.
