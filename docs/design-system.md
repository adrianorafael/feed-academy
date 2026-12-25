# Design system

`app/feedsm.css` é cópia do FeedSM: cores, IBM Plex, espaços, botões, campos, tabelas, etiquetas, claro e escuro. Não edite; copie de novo quando o FeedSM mudar.

`app/globals.css` acrescenta só o que o Academy precisa:

| Peça | Classe |
| --- | --- |
| Card do catálogo e capa | `grade`, `cartao-curso`, `capa` |
| Progresso | `progresso` |
| Estudo: índice e página | `estudo`, `indice`, `pagina-de-conteudo` |
| Mídia | `video`, `figura`, `leitor-pdf` |
| Avaliação | `questao`, `alternativa` |
| Indicadores | `numeros`, `numero` |
| Edição | `bloco-em-edicao`, `barra-de-salvar`, `escolhas` |

## Regras

- Uma ação principal por área.
- Cor nunca é o único sinal: toda situação tem ícone e nome.
- Texto corrido justificado, com hifenização. No editor, à esquerda.
- No celular, tabela vira lista de fichas (`tabela responsiva` com `data-r`).
- Ação que apaga abre diálogo com o nome do item e a consequência.
- A marca é o símbolo do FeedSM com o nome "Feed Academy".
