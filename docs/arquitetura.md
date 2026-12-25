# Arquitetura

```
navegador ── proxy.ts (sessão e CSP) ── página ou ação ── Postgres (RLS e funções)
     └───────── envio de arquivo por URL assinada ──────── Storage
```

| Pasta | O que guarda |
| --- | --- |
| `app/` | Rotas. Cada página confere a sessão, lê e desenha |
| `telas/` | Componentes de cliente de cada tela |
| `components/` | Peças usadas em mais de uma tela |
| `lib/acoes/` | Server Actions: conferem a entrada e chamam a função do banco |
| `lib/dominio/` | Regra pura, usada nos dois lados e testada sem banco |
| `lib/supabase/`, `lib/sessao.ts` | Clientes e quem está pedindo |
| `supabase/migrations/` | Tabelas, permissões e regras |

## Decisões

- **A regra fica no banco.** Concluir, corrigir, atribuir e emitir são funções numa transação só. Dois cliques ao mesmo tempo não furam limite nem duplicam certificado.
- **Situação é calculada.** "Atrasado" sai do prazo na hora da leitura. Não há tarefa agendada.
- **O passado é cópia.** A tentativa guarda as questões como eram; o certificado guarda nome, curso, carga e layout.
- **Versão em conteúdo e avaliação.** Quem grava por cima da mudança de outra pessoa recebe aviso.
- **PDF desenhado em tela.** O navegador do celular não mostra PDF embutido, então o pdf.js desenha as páginas.
- **O certificado não fica guardado como arquivo.** É gerado a cada pedido a partir da cópia dos dados.

## Volume medido

No banco local, com 2.000 alunos, 300 cursos e 50 mil matrículas: visão geral e relatórios em até 3 s, CSV de 50 mil linhas em 2,2 s e catálogo do aluno em 0,5 s.
