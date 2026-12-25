# Mudanças

Segue o [Keep a Changelog](https://keepachangelog.com/pt-BR/1.1.0/) e o [versionamento semântico](https://semver.org/lang/pt-BR/).

## [0.1.0] - 2026-12-25

### Adicionado

- Acesso por e-mail e senha, com senha provisória, recuperação e perfis que se acumulam.
- Categorias em dois níveis, cursos, trilhas e editor de páginas com texto, vídeo, imagem e PDF.
- Matrícula própria e atribuição com prazo, progresso e conclusão fora do prazo registrada.
- Avaliação final corrigida no banco, com limite de tentativas e concessão de extras.
- Certificado em PDF com layout por curso e validação pública.
- Catálogo com filtros salvos, painel de cada perfil, onze relatórios e CSV.
- Temas claro e escuro.

### Dependências

| Pacote | Para quê |
| --- | --- |
| `@supabase/ssr`, `@supabase/supabase-js` | Sessão, banco e arquivos |
| `@tiptap/*` | Editor de texto formatado |
| `pdf-lib`, `@pdf-lib/fontkit` | Gerar o certificado |
| `pdfjs-dist` | Mostrar PDF na página, inclusive no celular |
| `zod` | Conferir tudo o que chega de fora |
| `lucide-react` | Ícones |
