# Banco de dados

Duas migrações: `esquema` (tabelas, RLS, gatilhos, Storage) e `regras` (funções).

| Grupo | Tabelas |
| --- | --- |
| Pessoas | `perfis`, `papeis_usuario` |
| Catálogo | `categorias`, `cursos`, `curso_categorias`, `curso_produtores`, `trilhas`, `trilha_cursos`, `trilha_categorias` |
| Conteúdo | `conteudos`, `arquivos` |
| Avaliação | `avaliacoes`, `tentativas`, `tentativas_extras` |
| Jornada | `matriculas`, `matriculas_trilha`, `atribuicoes`, `conteudos_concluidos` |
| Certificado | `layouts_certificado`, `certificados` |
| Apoio | `filtros_salvos`, `auditoria`, `privado.eventos_limite` |

## Quem lê

| Dado | Administrador | Produtor | Aluno |
| --- | --- | --- | --- |
| Curso e trilha | Todos | Cursos atribuídos a ele | Publicados e os em que está matriculado |
| Conteúdo e arquivo | Todos | Cursos atribuídos a ele | Cursos em que está matriculado. Capa, se vê o curso |
| Avaliação com gabarito | Todas | Cursos atribuídos a ele | Nunca. Recebe as questões sem gabarito, por função |
| Matrícula, atribuição, certificado | Todos | Não | Só os próprios |
| Tentativa | Todas | Não | As próprias, sem questões nem acertos |
| Auditoria | Sim | Não | Não |

Visitante não lê tabela nem executa função. A validação pública passa pelo servidor, depois do limite de taxa.

## Quem escreve

Ninguém escreve direto na tabela, exceto o Aluno nos próprios filtros salvos. O resto passa por função, que confere o perfil, valida e anota em `auditoria` o que é administrativo. `tentativas`, `tentativas_extras` e `certificados` recusam mudança por gatilho.

| Código de erro | Significa |
| --- | --- |
| `42501` | Sem permissão |
| `FA404` | Não existe, ou a pessoa não pode ver |
| `FA409` | Outra pessoa gravou antes |
| `FA422` | Regra não atendida. A mensagem vai para a tela |
| `23503` | Tem histórico: só desativar |
