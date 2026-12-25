# Segurança

Nível N3: guarda desempenho e prazo de pessoas. **Revisor humano: a preencher pela pessoa.** Sem ele, não se publica.

## Como se defende

| Risco | Defesa | Onde |
| --- | --- | --- |
| Ver ou mudar o que não pode | RLS em toda tabela, função que confere o perfil e conferência no servidor | `supabase/migrations`, `lib/sessao.ts` |
| Continuar dentro depois de sair, trocar a senha ou ser desativado | A sessão é conferida no banco a cada leitura | `privado.sessao_viva` |
| Descobrir o gabarito | A correção acontece no banco. As questões saem sem a resposta | `questoes_para_responder` |
| Furar o limite de tentativas | A matrícula é trancada durante o envio | `enviar_avaliacao` |
| Script no conteúdo | JSON validado vira elemento do React. CSP com nonce, sem `unsafe-inline` | `lib/dominio/blocos.ts`, `lib/seguranca/csp.ts` |
| Arquivo disfarçado | Conferido pelos bytes. Sem SVG. Buckets privados, com URL assinada de curta duração | `lib/acoes/conteudos.ts` |
| Script dentro de PDF | O leitor não leva o motor de script do pdf.js | `scripts/copiar-pdfjs.mjs` |
| Adivinhar senha ou certificado | Limite por IP e por e-mail. Código de 128 bits | `lib/limite.ts` |
| Descobrir quem tem conta | A mesma resposta para qualquer e-mail | `lib/acoes/conta.ts` |
| Ser levado para outro site ao entrar | Só caminho deste site | `lib/caminho.ts` |
| Fórmula na planilha | A célula vira texto | `lib/dominio/csv.ts` |

## Ajustes fora do código

Nada disto vem no clone. Refaça em cada projeto novo e anote a data.

| Onde | O quê | Conferido em |
| --- | --- | --- |
| Supabase, Auth, URL Configuration | *Site URL* igual a `APP_URL` | |
| Supabase, Auth, Providers | Cadastro público desligado. Senha de 12 caracteres ou mais | |
| Supabase, Auth, SMTP | Provedor próprio. O padrão só envia a membros da organização, dois por hora | |
| Supabase, Auth, modelo *Reset password* | O conteúdo de `supabase/modelos/recuperacao.html` | |
| Supabase, Auth, Rate Limits | Suba o limite de *sign in*: todas as entradas chegam dos IPs da Vercel. O app já limita por pessoa | |
| Supabase, backups | Conferir o plano e ensaiar uma restauração | |
| Cloudflare Stream | Em cada vídeo, *allowed origins* só com o domínio do app | |
| Vercel | Variáveis por ambiente, com `SUPABASE_SECRET_KEY` como sensível. Preview protegido | |
| Todos | Alerta de gasto | |

## Dados pessoais

Nome, e-mail, progresso, respostas, notas e prazos. O e-mail aparece só ao Administrador. A validação pública mostra aluno, curso e data. Desativar mantém histórico e certificados, como pede o requisito; a base legal dessa guarda é definida pela empresa. O registro do servidor leva só o código do erro e a rota.

## Se algo vazar

- **`SUPABASE_SECRET_KEY`:** crie outra no painel, troque na Vercel, publique e apague a antiga. Ela ignora a RLS: confira `auditoria` e os registros do Supabase.
- **Senha de alguém:** em Usuários, gere uma senha provisória. As sessões caem na hora.
- **Conta de Administrador:** desative com outra conta e revise `auditoria`.

## Riscos aceitos na 0.1.0

- O repositório é público, por decisão da pessoa.
- Quem escreveu também verificou: não houve revisor independente.
- O cookie de sessão não é `HttpOnly`, por projeto do `@supabase/ssr`. A CSP é a barreira.
- Quem tem acesso a um arquivo pode repassar a URL assinada enquanto ela vale.
- O app não sabe se o vídeo foi assistido até o fim. O Aluno marca a conclusão.
