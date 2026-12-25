# Roteiro de testes: Feed Academy 0.1.0

Para quem não participou do desenvolvimento, pessoa ou agente. Não conserte nada durante o teste: anote o que viu, com a tela e o horário.

## Ambiente

| | |
| --- | --- |
| **Endereço** | O do preview, entregue por quem publicou. Nunca produção |
| **Dados** | `npm run db:seed:exemplos -- --preview`, num banco vazio de teste |
| **Senha de todos** | O valor de `QA_SENHA_DE_TESTE`, no ambiente de quem executa. Não a escreva aqui |
| **Tamanhos** | 1280 por 860 e 360 por 740 |
| **Console e rede** | Abertos. Erro vermelho é defeito |

| Conta (`@example.com`) | Perfil | Como começa |
| --- | --- | --- |
| `helena` | Administrador | |
| `rafael` | Produtor e Aluno | Produz os quatro cursos |
| `marina` | Aluno | Um conteúdo feito em "Proteção de dados no dia a dia" |
| `bruno` | Aluno | Trilha "Primeira semana" concluída e um certificado |
| `carla` | Aluno | Atrasada e bloqueada na avaliação |
| `diego` | Aluno | "Escrita clara" concluído |
| `novata` | Aluno | Com senha provisória |

Os vídeos dependem de uma conta do Cloudflare Stream. Tenha à mão o link de um vídeo de teste.

## O que é automático

| Requisitos | Onde |
| --- | --- |
| RF-001 a 005 | `test:integration`, `test:telas` (inclui o e-mail de recuperação) |
| RF-010 a 014, 016 a 018 | `test:integration`, `test:telas` |
| RF-015 | `test:telas`: o PDF desenha em 360 px |
| RF-020 a 026 | `test:integration` |
| RF-030 a 035 | `test:integration`, `test:telas` |
| RF-040 a 043 | `test:integration`, `test:telas`, `npm test` |
| RF-050, 051 | `npm test`, `test:telas` |
| RF-052 a 055 | `test:integration`, `test:telas` |

`test:telas` confere ainda console, CSP e rolagem lateral em todas as telas.

## À mão

| Caso | Faça | Espere |
| --- | --- | --- |
| CT-01 | Como `rafael`, crie uma página com o link de um vídeo real do Stream. Abra como `marina` | O vídeo toca nas duas telas, em tela cheia também |
| CT-02 | No preview, peça a recuperação de senha de uma conta sua | O e-mail chega em português e o link abre o preview |
| CT-03 | Como `marina`, faça "Proteção de dados no dia a dia" inteiro só com o teclado | Dá para concluir e enviar a avaliação. O foco sempre aparece |
| CT-04 | Repita CT-03 num iPhone e num Android | Nada fica cortado. O PDF e o certificado abrem e baixam |
| CT-05 | Com leitor de tela, responda à avaliação | Enunciado, tipo de resposta e resultado são lidos |
| CT-06 | Como `helena`, ponha fundo, logo e assinatura de verdade num certificado | O PDF sai como a prévia, sem texto por cima de outro |
| CT-07 | Mude o layout e o título do curso. Abra o certificado de `bruno` | Continua como foi emitido |
| CT-08 | Exporte cada relatório e abra no Excel | Acentos certos, uma coluna por campo, números somáveis |
| CT-09 | Edite a mesma página em duas abas e grave nas duas | A segunda avisa que outra pessoa gravou antes |
| CT-10 | Feche a aba com mudança por salvar em conteúdo, avaliação e certificado | O navegador pergunta antes |
| CT-11 | Aumente o zoom para 200% e 400% no curso e na avaliação | Nada some nem fica por cima |
| CT-12 | Como `marina`, troque números nos endereços: cursos, certificados, `/administracao`, `/producao` | Sempre "Não encontramos esta página" |
| CT-13 | Envie um PDF de 40 MB e uma imagem de 6 MB | O PDF entra, com o andamento. A imagem é recusada com o motivo |
| CT-14 | Inative um curso da trilha "Primeira semana" | Some do catálogo. Quem não o concluiu deixa de precisar dele na trilha |

## Defeitos

Achados e corrigidos antes da entrega. Todos têm teste automático, menos o DEF-005, medido à parte.

| ID | Severidade | O que era |
| --- | --- | --- |
| DEF-001 | Alta | Sessão antiga continuava valendo até uma hora depois de trocar a senha |
| DEF-002 | Alta | O envio de arquivo ficava preso na conferência |
| DEF-003 | Alta | Telas com paginação quebravam no navegador |
| DEF-004 | Média | A exportação grande demoraria mais de um minuto e passaria do limite da Vercel |
| DEF-005 | Baixa | A página pulava quando a imagem carregava |

## Execução

| Data | Quem | Resultado |
| --- | --- | --- |
| 2026-12-25 | Automação, no ambiente local | Ver o [relatório de segurança](../docs/seguranca/2026-12-25-0.1.0.md) |
| | | Por executar no preview: CT-01 a CT-14 |
