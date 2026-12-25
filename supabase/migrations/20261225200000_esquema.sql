-- Feed Academy: tabelas, funções de acesso e RLS.
-- Leitura passa por RLS. Escrita só por função (20261225200100_regras.sql):
-- nenhuma tabela, exceto filtros_salvos, aceita gravação direta da sessão.

create schema if not exists privado;
revoke all on schema privado from public, anon;
grant usage on schema privado to authenticated, service_role;
alter default privileges in schema public revoke execute on functions from public, anon, authenticated;
alter default privileges in schema public revoke all on tables from anon, authenticated;
-- O padrão global de EXECUTE para PUBLIC não sai por esquema: o fim da outra migração revoga de novo.

-- ---------------------------------------------------------------- pessoas
create table public.perfis (
  id uuid primary key references auth.users (id) on delete cascade,
  nome text not null check (char_length(btrim(nome)) between 2 and 120),
  email text not null check (char_length(email) <= 254),
  ativo boolean not null default true,
  trocar_senha boolean not null default true,
  criado_em timestamptz not null default now()
);
create unique index perfis_email on public.perfis (lower(email));

create table public.papeis_usuario (
  usuario_id uuid not null references public.perfis (id) on delete cascade,
  perfil text not null check (perfil in ('administrador', 'produtor', 'aluno')),
  primary key (usuario_id, perfil)
);

-- ---------------------------------------------------------------- catálogo
create table public.categorias (
  id bigint generated always as identity primary key,
  nome text not null check (char_length(btrim(nome)) between 1 and 80),
  pai_id bigint references public.categorias (id) on delete cascade,
  check (pai_id <> id)
);
create unique index categorias_nome on public.categorias (coalesce(pai_id, 0), lower(nome));
create index categorias_pai on public.categorias (pai_id);

create table public.cursos (
  id bigint generated always as identity primary key,
  titulo text not null check (char_length(btrim(titulo)) between 1 and 160),
  descricao text not null default '' check (char_length(descricao) <= 4000),
  carga_horaria numeric(6, 2) not null default 0 check (carga_horaria >= 0),
  capa_id uuid,
  situacao text not null default 'rascunho' check (situacao in ('rascunho', 'publicado', 'inativo')),
  criado_em timestamptz not null default now(),
  atualizado_em timestamptz not null default now()
);
create table public.curso_categorias (
  curso_id bigint not null references public.cursos (id) on delete cascade,
  categoria_id bigint not null references public.categorias (id) on delete cascade,
  primary key (curso_id, categoria_id)
);
create index curso_categorias_categoria on public.curso_categorias (categoria_id);
create table public.curso_produtores (
  curso_id bigint not null references public.cursos (id) on delete cascade,
  usuario_id uuid not null references public.perfis (id) on delete cascade,
  primary key (curso_id, usuario_id)
);
create index curso_produtores_usuario on public.curso_produtores (usuario_id);

create table public.trilhas (
  id bigint generated always as identity primary key,
  titulo text not null check (char_length(btrim(titulo)) between 1 and 160),
  descricao text not null default '' check (char_length(descricao) <= 4000),
  capa_id uuid,
  situacao text not null default 'rascunho' check (situacao in ('rascunho', 'publicado', 'inativo')),
  criado_em timestamptz not null default now(),
  atualizado_em timestamptz not null default now()
);
create table public.trilha_cursos (
  trilha_id bigint not null references public.trilhas (id) on delete cascade,
  curso_id bigint not null references public.cursos (id) on delete restrict,
  ordem int not null,
  primary key (trilha_id, curso_id)
);
create index trilha_cursos_curso on public.trilha_cursos (curso_id);
create table public.trilha_categorias (
  trilha_id bigint not null references public.trilhas (id) on delete cascade,
  categoria_id bigint not null references public.categorias (id) on delete cascade,
  primary key (trilha_id, categoria_id)
);
create index trilha_categorias_categoria on public.trilha_categorias (categoria_id);

-- ---------------------------------------------------------------- conteúdo
create table public.conteudos (
  id bigint generated always as identity primary key,
  curso_id bigint not null references public.cursos (id) on delete cascade,
  titulo text not null check (char_length(btrim(titulo)) between 1 and 160),
  ordem int not null,
  blocos jsonb not null default '[]' check (jsonb_typeof(blocos) = 'array' and pg_column_size(blocos) <= 1000000),
  versao int not null default 1,
  atualizado_em timestamptz not null default now(),
  unique (curso_id, ordem) deferrable initially deferred
);

create table public.arquivos (
  id uuid primary key default gen_random_uuid(),
  curso_id bigint references public.cursos (id) on delete cascade,
  trilha_id bigint references public.trilhas (id) on delete cascade,
  uso text not null check (uso in ('capa', 'conteudo', 'certificado')),
  tipo text not null check (tipo in ('imagem', 'pdf')),
  mime text not null,
  nome text not null check (char_length(nome) between 1 and 200),
  tamanho bigint not null check (tamanho > 0),
  caminho text not null unique,
  pronto boolean not null default false,
  criado_por uuid references public.perfis (id) on delete set null,
  criado_em timestamptz not null default now(),
  check (num_nonnulls(curso_id, trilha_id) = 1)
);
create index arquivos_curso on public.arquivos (curso_id);
create index arquivos_trilha on public.arquivos (trilha_id);
alter table public.cursos add foreign key (capa_id) references public.arquivos (id) on delete set null;
alter table public.trilhas add foreign key (capa_id) references public.arquivos (id) on delete set null;

-- ---------------------------------------------------------------- avaliação
-- questoes: [{id, enunciado, tipo: unica|multipla, pontos, alternativas: [{id, texto, correta}]}]
-- Só Administrador e Produtor do curso leem: aqui está o gabarito.
create table public.avaliacoes (
  curso_id bigint primary key references public.cursos (id) on delete cascade,
  instrucoes text not null default '' check (char_length(instrucoes) <= 2000),
  nota_minima numeric(5, 2) check (nota_minima > 0 and nota_minima <= 100),
  limite_tentativas int check (limite_tentativas between 1 and 100),
  questoes jsonb not null,
  versao int not null default 1,
  atualizado_em timestamptz not null default now(),
  check (nota_minima is not null or limite_tentativas is null)
);
comment on column public.avaliacoes.limite_tentativas is 'Nulo com nota mínima: ilimitado. Sem nota mínima há um único envio.';

-- ---------------------------------------------------------------- jornada
create table public.matriculas (
  id bigint generated always as identity primary key,
  aluno_id uuid not null references public.perfis (id) on delete restrict,
  curso_id bigint not null references public.cursos (id) on delete restrict,
  ativa boolean not null default true,
  propria_em timestamptz,
  criada_em timestamptz not null default now(),
  iniciada_em timestamptz,
  concluida_em timestamptz,
  ultimo_conteudo_id bigint references public.conteudos (id) on delete set null,
  unique (aluno_id, curso_id)
);
create index matriculas_curso on public.matriculas (curso_id);
create table public.matriculas_trilha (
  id bigint generated always as identity primary key,
  aluno_id uuid not null references public.perfis (id) on delete restrict,
  trilha_id bigint not null references public.trilhas (id) on delete restrict,
  ativa boolean not null default true,
  propria_em timestamptz,
  criada_em timestamptz not null default now(),
  concluida_em timestamptz,
  unique (aluno_id, trilha_id)
);
create index matriculas_trilha_trilha on public.matriculas_trilha (trilha_id);
create table public.conteudos_concluidos (
  matricula_id bigint not null references public.matriculas (id) on delete cascade,
  conteudo_id bigint not null references public.conteudos (id) on delete cascade,
  concluido_em timestamptz not null default now(),
  primary key (matricula_id, conteudo_id)
);
create index conteudos_concluidos_conteudo on public.conteudos_concluidos (conteudo_id);

create table public.atribuicoes (
  id bigint generated always as identity primary key,
  aluno_id uuid not null references public.perfis (id) on delete restrict,
  curso_id bigint references public.cursos (id) on delete restrict,
  trilha_id bigint references public.trilhas (id) on delete restrict,
  prazo date,
  atribuida_por uuid not null references public.perfis (id) on delete restrict,
  atribuida_em timestamptz not null default now(),
  cancelada_por uuid references public.perfis (id) on delete restrict,
  cancelada_em timestamptz,
  concluida_em timestamptz,
  fora_do_prazo boolean,
  check (num_nonnulls(curso_id, trilha_id) = 1)
);
create unique index atribuicoes_curso_ativa on public.atribuicoes (aluno_id, curso_id) where cancelada_em is null and curso_id is not null;
create unique index atribuicoes_trilha_ativa on public.atribuicoes (aluno_id, trilha_id) where cancelada_em is null and trilha_id is not null;
create index atribuicoes_curso on public.atribuicoes (curso_id);
create index atribuicoes_trilha on public.atribuicoes (trilha_id);

create table public.tentativas (
  id bigint generated always as identity primary key,
  matricula_id bigint not null references public.matriculas (id) on delete restrict,
  aluno_id uuid not null references public.perfis (id) on delete restrict,
  curso_id bigint not null references public.cursos (id) on delete restrict,
  numero int not null,
  enviada_em timestamptz not null default now(),
  nota_minima numeric(5, 2),
  questoes jsonb not null,
  respostas jsonb not null,
  acertos jsonb not null,
  pontos numeric not null,
  total numeric not null check (total > 0),
  nota numeric not null,
  aprovado boolean,
  unique (matricula_id, numero)
);
create index tentativas_curso on public.tentativas (curso_id);
create index tentativas_aluno on public.tentativas (aluno_id);
create table public.tentativas_extras (
  id bigint generated always as identity primary key,
  matricula_id bigint not null references public.matriculas (id) on delete restrict,
  quantidade int not null check (quantidade between 1 and 20),
  concedida_por uuid not null references public.perfis (id) on delete restrict,
  concedida_em timestamptz not null default now()
);
create index tentativas_extras_matricula on public.tentativas_extras (matricula_id);

-- ---------------------------------------------------------------- certificado
create table public.layouts_certificado (
  curso_id bigint primary key references public.cursos (id) on delete cascade,
  dados jsonb not null check (jsonb_typeof(dados) = 'object'),
  atualizado_em timestamptz not null default now()
);
create table public.certificados (
  id uuid primary key default gen_random_uuid(),
  codigo text not null unique check (codigo ~ '^[0-9a-f]{32}$'),
  matricula_id bigint not null unique references public.matriculas (id) on delete restrict,
  aluno_id uuid not null references public.perfis (id) on delete restrict,
  curso_id bigint not null references public.cursos (id) on delete restrict,
  aluno_nome text not null,
  curso_titulo text not null,
  carga_horaria numeric(6, 2) not null,
  concluido_em timestamptz not null,
  layout jsonb not null,
  emitido_em timestamptz not null default now(),
  unique (aluno_id, curso_id)
);
create index certificados_curso on public.certificados (curso_id);

-- ---------------------------------------------------------------- apoio
create table public.filtros_salvos (
  id bigint generated always as identity primary key,
  aluno_id uuid not null default auth.uid() references public.perfis (id) on delete cascade,
  nome text not null check (char_length(btrim(nome)) between 1 and 60),
  filtros jsonb not null check (jsonb_typeof(filtros) = 'object' and pg_column_size(filtros) < 2000),
  criado_em timestamptz not null default now()
);
create unique index filtros_salvos_nome on public.filtros_salvos (aluno_id, lower(nome));
create table public.auditoria (
  id bigint generated always as identity primary key,
  quem uuid references public.perfis (id) on delete set null,
  quando timestamptz not null default now(),
  acao text not null,
  alvo text not null,
  detalhe jsonb not null default '{}'
);
create index auditoria_quando on public.auditoria (quando desc);
create index auditoria_quem on public.auditoria (quem);
create table privado.eventos_limite (
  chave text not null,
  em timestamptz not null default now()
);
create index eventos_limite_chave on privado.eventos_limite (chave, em);

-- ---------------------------------------------------------------- imutáveis
create function privado.recusar_mudanca() returns trigger language plpgsql set search_path = '' as $$
begin
  raise exception 'Registro definitivo: não pode ser alterado nem excluído.' using errcode = 'FA422';
end $$;
create trigger tentativas_definitivas before update or delete on public.tentativas for each row execute function privado.recusar_mudanca();
create trigger extras_definitivas before update or delete on public.tentativas_extras for each row execute function privado.recusar_mudanca();
create trigger certificados_definitivos before update or delete on public.certificados for each row execute function privado.recusar_mudanca();
-- `truncate` não dispara gatilho de linha.
create trigger tentativas_sem_truncate before truncate on public.tentativas for each statement execute function privado.recusar_mudanca();
create trigger certificados_sem_truncate before truncate on public.certificados for each statement execute function privado.recusar_mudanca();

create function privado.dois_niveis() returns trigger language plpgsql set search_path = '' as $$
begin
  if new.pai_id is not null and (exists (select 1 from public.categorias where id = new.pai_id and pai_id is not null)
     or exists (select 1 from public.categorias where pai_id = new.id)) then
    raise exception 'As categorias têm só dois níveis.' using errcode = 'FA422';
  end if;
  return new;
end $$;
create trigger categorias_dois_niveis before insert or update on public.categorias for each row execute function privado.dois_niveis();

-- Troca de senha pela própria pessoa encerra a obrigação; e-mail do Auth manda no do perfil.
create function privado.acompanhar_auth() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if new.encrypted_password is distinct from old.encrypted_password then
    update public.perfis set trocar_senha = false where id = new.id;
  end if;
  if new.email is distinct from old.email and new.email is not null then
    update public.perfis set email = new.email where id = new.id;
  end if;
  return new;
end $$;
create trigger academy_acompanhar_auth after update of encrypted_password, email on auth.users for each row execute function privado.acompanhar_auth();

-- ---------------------------------------------------------------- quem pode o quê
-- Todas conferem `ativo`: desativar vale na hora, com o token ainda válido.
-- O token vale até vencer, mesmo com a sessão encerrada. Conferir a sessão faz
-- sair, trocar a senha e desativar valerem na hora.
create function privado.sessao_viva() returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from auth.sessions where id = (auth.jwt() ->> 'session_id')::uuid and user_id = auth.uid())
$$;
create function privado.tem_perfil(p text) returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.papeis_usuario u join public.perfis f on f.id = u.usuario_id
                 where f.id = auth.uid() and f.ativo and u.perfil = p and privado.sessao_viva())
$$;
create function privado.ativo() returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.perfis where id = auth.uid() and ativo and privado.sessao_viva())
$$;
create function privado.pode_editar_curso(p_curso bigint) returns boolean language sql stable security definer set search_path = '' as $$
  select privado.tem_perfil('administrador') or (privado.tem_perfil('produtor')
    and exists (select 1 from public.curso_produtores where curso_id = p_curso and usuario_id = auth.uid()))
$$;
create function privado.pode_estudar(p_curso bigint) returns boolean language sql stable security definer set search_path = '' as $$
  select privado.tem_perfil('aluno') and exists (select 1 from public.matriculas where curso_id = p_curso and aluno_id = auth.uid() and ativa)
$$;
create function privado.pode_ver_curso(p_curso bigint) returns boolean language sql stable security definer set search_path = '' as $$
  select privado.pode_editar_curso(p_curso) or (privado.tem_perfil('aluno') and (
    exists (select 1 from public.cursos where id = p_curso and situacao = 'publicado')
    or exists (select 1 from public.matriculas where curso_id = p_curso and aluno_id = auth.uid() and ativa)))
$$;
create function privado.pode_ver_trilha(p_trilha bigint) returns boolean language sql stable security definer set search_path = '' as $$
  select privado.tem_perfil('administrador') or (privado.tem_perfil('aluno') and (
    exists (select 1 from public.trilhas where id = p_trilha and situacao = 'publicado')
    or exists (select 1 from public.matriculas_trilha where trilha_id = p_trilha and aluno_id = auth.uid() and ativa)))
$$;

-- ---------------------------------------------------------------- RLS
do $$ declare t text; begin
  for t in select tablename from pg_tables where schemaname = 'public' loop
    execute format('alter table public.%I enable row level security', t);
    execute format('revoke all on public.%I from anon, authenticated', t);
    execute format('grant select on public.%I to authenticated', t);
    execute format('grant all on public.%I to service_role', t);
  end loop;
end $$;
alter table privado.eventos_limite enable row level security;
revoke all on privado.eventos_limite from anon, authenticated;

create policy ler on public.perfis for select to authenticated using ((select privado.tem_perfil('administrador')) or (id = (select auth.uid()) and (select privado.ativo())));
create policy ler on public.papeis_usuario for select to authenticated using ((select privado.tem_perfil('administrador')) or (usuario_id = (select auth.uid()) and (select privado.ativo())));
create policy ler on public.categorias for select to authenticated using ((select privado.ativo()));
create policy ler on public.cursos for select to authenticated using (privado.pode_ver_curso(id));
create policy ler on public.curso_categorias for select to authenticated using (privado.pode_ver_curso(curso_id));
create policy ler on public.curso_produtores for select to authenticated using ((select privado.tem_perfil('administrador')) or (usuario_id = (select auth.uid()) and (select privado.ativo())));
create policy ler on public.trilhas for select to authenticated using (privado.pode_ver_trilha(id));
create policy ler on public.trilha_cursos for select to authenticated using (privado.pode_ver_trilha(trilha_id));
create policy ler on public.trilha_categorias for select to authenticated using (privado.pode_ver_trilha(trilha_id));
create policy ler on public.conteudos for select to authenticated using (privado.pode_editar_curso(curso_id) or privado.pode_estudar(curso_id));
create policy ler on public.arquivos for select to authenticated using (
  (curso_id is not null and privado.pode_editar_curso(curso_id)) or (trilha_id is not null and (select privado.tem_perfil('administrador')))
  or (pronto and uso = 'capa' and ((curso_id is not null and privado.pode_ver_curso(curso_id)) or (trilha_id is not null and privado.pode_ver_trilha(trilha_id))))
  or (pronto and uso = 'conteudo' and curso_id is not null and privado.pode_estudar(curso_id)));
create policy ler on public.avaliacoes for select to authenticated using (privado.pode_editar_curso(curso_id));
create policy ler on public.matriculas for select to authenticated using ((select privado.tem_perfil('administrador')) or (aluno_id = (select auth.uid()) and (select privado.ativo())));
create policy ler on public.matriculas_trilha for select to authenticated using ((select privado.tem_perfil('administrador')) or (aluno_id = (select auth.uid()) and (select privado.ativo())));
create policy ler on public.conteudos_concluidos for select to authenticated using (exists (select 1 from public.matriculas m where m.id = matricula_id));
create policy ler on public.atribuicoes for select to authenticated using ((select privado.tem_perfil('administrador')) or (aluno_id = (select auth.uid()) and (select privado.ativo())));
-- O Aluno lê as próprias tentativas por minhas_tentativas(), que não traz questões nem acertos.
create policy ler on public.tentativas for select to authenticated using ((select privado.tem_perfil('administrador')));
create policy ler on public.tentativas_extras for select to authenticated using ((select privado.tem_perfil('administrador')));
create policy ler on public.layouts_certificado for select to authenticated using ((select privado.tem_perfil('administrador')));
create policy ler on public.certificados for select to authenticated using ((select privado.tem_perfil('administrador')) or (aluno_id = (select auth.uid()) and (select privado.ativo())));
create policy ler on public.auditoria for select to authenticated using ((select privado.tem_perfil('administrador')));
create policy dono on public.filtros_salvos for all to authenticated using (aluno_id = (select auth.uid()) and (select privado.tem_perfil('aluno'))) with check (aluno_id = (select auth.uid()) and (select privado.tem_perfil('aluno')));
grant insert (nome, filtros), delete on public.filtros_salvos to authenticated;

-- ---------------------------------------------------------------- Storage
-- Buckets privados e sem política: só o servidor, com a secret key, assina envio e leitura.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types) values
  ('imagens', 'imagens', false, 5242880, array['image/jpeg', 'image/png', 'image/webp']),
  ('documentos', 'documentos', false, 52428800, array['application/pdf'])
on conflict (id) do nothing;
