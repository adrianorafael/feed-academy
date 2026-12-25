# Manutenção

## Onde mudar

| Quero | Mexo em |
| --- | --- |
| Quem pode ler ou escrever | Migração nova e o caso em `testes/integracao/acesso.test.ts` |
| Regra de conclusão, prazo ou nota | Migração nova e `testes/integracao/jornada.test.ts` |
| Um tipo de bloco | `lib/dominio/blocos.ts`, `components/conteudo.tsx`, `telas/conteudos.tsx` |
| Um campo do certificado | `lib/dominio/certificado.ts`, `lib/certificado/gerar.ts` e a função que emite |
| Coluna ou filtro de relatório | `lib/dominio/relatorios.ts` e a função `rel_*` |
| O e-mail de recuperação | `supabase/modelos/recuperacao.html` e o painel do Supabase |

## Diagnosticar

| Sintoma | Causa provável |
| --- | --- |
| O app não sobe e cita uma variável | Falta no ambiente. Veja o `.env.example` |
| O e-mail de recuperação não chega | SMTP não configurado, ou a conta não existe. A tela não diz qual, de propósito |
| O link do e-mail abre outro endereço | *Site URL* do Supabase diferente de `APP_URL` |
| Muita gente não consegue entrar ao mesmo tempo | Limite de *sign in* do Supabase Auth: veja [Segurança](seguranca.md#ajustes-fora-do-código) |
| O vídeo não abre | O domínio do app não está nas *allowed origins* do vídeo |
| "Outra pessoa gravou antes" | Duas pessoas editaram a mesma página. Recarregue |
| Curso concluído sem certificado | O curso não tinha avaliação quando a pessoa concluiu. É a RN-12 |

## De tempos em tempos

Rode no SQL Editor do Supabase.

```sql
-- Envios que não terminaram há mais de 7 dias, para apagar pelo painel do Storage.
select id, tipo, caminho from public.arquivos a
where criado_em < now() - interval '7 days' and not pronto;

-- Auditoria com mais de 2 anos.
delete from public.auditoria where quando < now() - interval '2 years';
```

## Atualizar dependências

As versões são exatas. Atualize os `@tiptap/*` juntos e rode todos os comandos do [README](../README.md#comandos).
