-- Feed Academy: toda escrita com regra. Cada função confere o perfil, age numa
-- transação e anota em `auditoria`. Erros: 42501 sem permissão, FA404 inexistente,
-- FA409 outra pessoa gravou antes, FA422 regra com mensagem para a pessoa.

create function privado.hoje() returns date language sql stable set search_path = '' as $$ select (now() at time zone 'America/Sao_Paulo')::date $$;
create function privado.exigir(p text) returns void language plpgsql stable security definer set search_path = '' as $$
begin if not privado.tem_perfil(p) then raise exception 'Sem permissão.' using errcode = '42501'; end if; end $$;
create function privado.exigir_edicao(p_curso bigint) returns void language plpgsql stable security definer set search_path = '' as $$
begin if not privado.pode_editar_curso(p_curso) or not exists (select 1 from public.cursos where id = p_curso) then
  raise exception 'Curso inexistente.' using errcode = 'FA404'; end if; end $$;
create function privado.recusar(p text) returns void language plpgsql immutable set search_path = '' as $$
begin raise exception '%', p using errcode = 'FA422'; end $$;
create function privado.auditar(p_acao text, p_alvo text, p_detalhe jsonb default '{}') returns void language sql security definer set search_path = '' as $$
  insert into public.auditoria (quem, acao, alvo, detalhe) values (auth.uid(), p_acao, p_alvo, p_detalhe)
$$;

-- ================================================================ pessoas
create function public.minha_conta() returns jsonb language sql stable security definer set search_path = '' as $$
  select jsonb_build_object('id', f.id, 'nome', f.nome, 'email', f.email, 'trocar_senha', f.trocar_senha,
    'perfis', coalesce((select jsonb_agg(u.perfil order by u.perfil) from public.papeis_usuario u where u.usuario_id = f.id), '[]'))
  from public.perfis f where f.id = auth.uid() and f.ativo and privado.sessao_viva()
$$;

create function privado.outro_administrador(p_exceto uuid) returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.papeis_usuario u join public.perfis f on f.id = u.usuario_id where u.perfil = 'administrador' and f.ativo and f.id <> p_exceto)
$$;

-- Cria ou edita o perfil de uma conta que já existe no Auth.
create function public.salvar_usuario(p_id uuid, p_nome text, p_perfis text[], p_ativo boolean) returns void language plpgsql security definer set search_path = '' as $$
declare v_email text; v_novo boolean;
begin
  perform privado.exigir('administrador');
  -- Fila única: dois administradores que se rebaixam ao mesmo tempo não zeram a lista.
  perform pg_advisory_xact_lock(hashtext('academy:administradores'));
  if coalesce(cardinality(p_perfis), 0) = 0 then perform privado.recusar('Escolha ao menos um perfil.'); end if;
  if not (p_perfis <@ array['administrador', 'produtor', 'aluno']) then perform privado.recusar('Perfil desconhecido.'); end if;
  select email into v_email from auth.users where id = p_id;
  if not found then raise exception 'Usuário inexistente.' using errcode = 'FA404'; end if;
  if not (p_ativo and 'administrador' = any (p_perfis)) and not privado.outro_administrador(p_id) then
    perform privado.recusar('A empresa precisa de ao menos um Administrador ativo. Dê o perfil a outra pessoa antes.');
  end if;
  v_novo := not exists (select 1 from public.perfis where id = p_id);
  insert into public.perfis (id, nome, email, ativo) values (p_id, btrim(p_nome), v_email, p_ativo)
    on conflict (id) do update set nome = excluded.nome, ativo = excluded.ativo;
  delete from public.papeis_usuario where usuario_id = p_id and perfil <> all (p_perfis);
  insert into public.papeis_usuario select p_id, x from unnest(p_perfis) x on conflict do nothing;
  if not p_ativo then delete from auth.sessions where user_id = p_id; end if;
  perform privado.auditar(case when v_novo then 'usuario.criado' else 'usuario.alterado' end, p_id::text, jsonb_build_object('perfis', p_perfis, 'ativo', p_ativo));
end $$;

create function public.marcar_senha_provisoria(p_id uuid) returns void language plpgsql security definer set search_path = '' as $$
begin
  perform privado.exigir('administrador');
  update public.perfis set trocar_senha = true where id = p_id;
  delete from auth.sessions where user_id = p_id;
  perform privado.auditar('usuario.senha_provisoria', p_id::text);
end $$;

create function public.excluir_usuario(p_id uuid) returns void language plpgsql security definer set search_path = '' as $$
begin
  perform privado.exigir('administrador');
  perform pg_advisory_xact_lock(hashtext('academy:administradores'));
  if p_id = auth.uid() then perform privado.recusar('Você não pode excluir a própria conta.'); end if;
  if not privado.outro_administrador(p_id) then perform privado.recusar('A empresa precisa de ao menos um Administrador ativo.'); end if;
  delete from public.perfis where id = p_id;
  perform privado.auditar('usuario.excluido', p_id::text);
end $$;

-- ================================================================ limite de taxa
create function public.dentro_do_limite(p_chave text, p_maximo int, p_janela_seg int) returns boolean language plpgsql security definer set search_path = '' as $$
declare n int;
begin
  perform pg_advisory_xact_lock(hashtext(p_chave));
  delete from privado.eventos_limite where em < now() - interval '1 day';
  select count(*) into n from privado.eventos_limite where chave = p_chave and em > now() - make_interval(secs => p_janela_seg);
  if n >= p_maximo then return false; end if;
  insert into privado.eventos_limite (chave) values (p_chave);
  return true;
end $$;

-- ================================================================ conclusão
create function privado.conteudos_feitos(p_matricula bigint) returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.conteudos c where c.curso_id = m.curso_id)
     and not exists (select 1 from public.conteudos c where c.curso_id = m.curso_id
       and not exists (select 1 from public.conteudos_concluidos d where d.matricula_id = m.id and d.conteudo_id = c.id))
  from public.matriculas m where m.id = p_matricula
$$;

create function privado.layout_padrao() returns jsonb language sql immutable set search_path = '' as $$
  select jsonb_build_object('fundo', null, 'logo', null, 'assinatura', null,
    'titulo', 'Certificado de conclusão',
    'texto', E'Certificamos que {{aluno}} concluiu o curso {{curso}}, com carga horária de {{carga_horaria}}, em {{data}}.',
    'rodape', '', 'assinante', '', 'cargo', '',
    'cor_texto', '#181C24', 'cor_destaque', '#15233F')
$$;

create function privado.fechar_atribuicoes(p_aluno uuid, p_curso bigint, p_trilha bigint, p_em timestamptz) returns void language sql security definer set search_path = '' as $$
  update public.atribuicoes set concluida_em = p_em, fora_do_prazo = coalesce((p_em at time zone 'America/Sao_Paulo')::date > prazo, false)
  where aluno_id = p_aluno and cancelada_em is null and concluida_em is null
    and ((p_curso is not null and curso_id = p_curso) or (p_trilha is not null and trilha_id = p_trilha))
$$;

create function privado.verificar_trilha(p_id bigint) returns void language plpgsql security definer set search_path = '' as $$
declare m public.matriculas_trilha;
begin
  select * into m from public.matriculas_trilha where id = p_id for update;
  if m.concluida_em is not null or not m.ativa then return; end if;
  -- Curso fora do ar não é exigido de quem ainda não o concluiu (RN-05); sem nenhum concluído, não conclui.
  if exists (select 1 from public.trilha_cursos t join public.matriculas x on x.curso_id = t.curso_id and x.aluno_id = m.aluno_id where t.trilha_id = m.trilha_id and x.concluida_em is not null)
     and not exists (select 1 from public.trilha_cursos t join public.cursos c on c.id = t.curso_id and c.situacao = 'publicado'
       where t.trilha_id = m.trilha_id and not exists (select 1 from public.matriculas x where x.curso_id = t.curso_id and x.aluno_id = m.aluno_id and x.concluida_em is not null)) then
    update public.matriculas_trilha set concluida_em = now() where id = p_id;
    perform privado.fechar_atribuicoes(m.aluno_id, null, m.trilha_id, now());
  end if;
end $$;

create function privado.verificar_curso(p_matricula bigint) returns void language plpgsql security definer set search_path = '' as $$
declare m public.matriculas; v_minima numeric; v_tem boolean; t bigint;
begin
  select * into m from public.matriculas where id = p_matricula for update;
  if m.concluida_em is not null or not privado.conteudos_feitos(p_matricula) then return; end if;
  select nota_minima into v_minima from public.avaliacoes where curso_id = m.curso_id;
  v_tem := found;
  if v_tem and not exists (select 1 from public.tentativas x where x.matricula_id = m.id and (v_minima is null or x.aprovado)) then return; end if;
  update public.matriculas set concluida_em = now() where id = m.id;
  perform privado.fechar_atribuicoes(m.aluno_id, m.curso_id, null, now());
  if v_tem then
    insert into public.certificados (codigo, matricula_id, aluno_id, curso_id, aluno_nome, curso_titulo, carga_horaria, concluido_em, layout)
    select encode(extensions.gen_random_bytes(16), 'hex'), m.id, m.aluno_id, m.curso_id, f.nome, c.titulo, c.carga_horaria, now(),
      privado.layout_padrao() || coalesce((select dados from public.layouts_certificado where curso_id = m.curso_id), '{}')
    from public.perfis f, public.cursos c where f.id = m.aluno_id and c.id = m.curso_id
    on conflict do nothing;
  end if;
  for t in select x.id from public.matriculas_trilha x join public.trilha_cursos tc on tc.trilha_id = x.trilha_id where tc.curso_id = m.curso_id and x.aluno_id = m.aluno_id order by x.id loop
    perform privado.verificar_trilha(t);
  end loop;
end $$;

-- Depois de excluir conteúdo ou mexer na avaliação: quem já cumpriu tudo não fica preso.
create function privado.reverificar_curso(p_curso bigint) returns void language plpgsql security definer set search_path = '' as $$
declare m bigint;
begin
  for m in select id from public.matriculas where curso_id = p_curso and ativa and concluida_em is null and iniciada_em is not null order by id loop
    perform privado.verificar_curso(m);
  end loop;
end $$;

create function privado.garantir_matricula(p_aluno uuid, p_curso bigint, p_propria boolean) returns bigint language sql security definer set search_path = '' as $$
  insert into public.matriculas as m (aluno_id, curso_id, propria_em) values (p_aluno, p_curso, case when p_propria then now() end)
  on conflict (aluno_id, curso_id) do update set ativa = true, propria_em = coalesce(m.propria_em, excluded.propria_em)
  returning id
$$;

-- Matricula em todo curso publicado da trilha e confere a conclusão.
create function privado.sincronizar_matricula_trilha(p_id bigint) returns void language plpgsql security definer set search_path = '' as $$
begin
  perform privado.garantir_matricula(m.aluno_id, t.curso_id, false)
    from public.matriculas_trilha m join public.trilha_cursos t on t.trilha_id = m.trilha_id join public.cursos c on c.id = t.curso_id and c.situacao = 'publicado'
    where m.id = p_id and m.ativa and m.concluida_em is null order by t.curso_id;
  perform privado.verificar_trilha(p_id);
end $$;
create function privado.sincronizar_trilha(p_trilha bigint) returns void language plpgsql security definer set search_path = '' as $$
declare m bigint;
begin
  for m in select id from public.matriculas_trilha where trilha_id = p_trilha and ativa and concluida_em is null order by id loop
    perform privado.sincronizar_matricula_trilha(m);
  end loop;
end $$;
create function privado.garantir_matricula_trilha(p_aluno uuid, p_trilha bigint, p_propria boolean) returns void language plpgsql security definer set search_path = '' as $$
declare v bigint;
begin
  insert into public.matriculas_trilha as m (aluno_id, trilha_id, propria_em) values (p_aluno, p_trilha, case when p_propria then now() end)
  on conflict (aluno_id, trilha_id) do update set ativa = true, propria_em = coalesce(m.propria_em, excluded.propria_em) returning id into v;
  perform privado.sincronizar_matricula_trilha(v);
end $$;

-- ================================================================ categorias
create function public.salvar_categoria(p_id bigint, p_nome text, p_pai bigint) returns bigint language plpgsql security definer set search_path = '' as $$
declare v bigint;
begin
  perform privado.exigir('administrador');
  if p_id is null then insert into public.categorias (nome, pai_id) values (btrim(p_nome), p_pai) returning id into v;
  else update public.categorias set nome = btrim(p_nome), pai_id = p_pai where id = p_id returning id into v; end if;
  if v is null then raise exception 'Categoria inexistente.' using errcode = 'FA404'; end if;
  perform privado.auditar('categoria.gravada', v::text);
  return v;
end $$;
create function public.excluir_categoria(p_id bigint) returns void language plpgsql security definer set search_path = '' as $$
begin
  perform privado.exigir('administrador');
  delete from public.categorias where id = p_id;
  perform privado.auditar('categoria.excluida', p_id::text);
end $$;

-- ================================================================ cursos
create function public.salvar_curso(p_id bigint, p_titulo text, p_descricao text, p_carga numeric, p_situacao text, p_categorias bigint[], p_produtores uuid[]) returns bigint language plpgsql security definer set search_path = '' as $$
declare v bigint; v_antes text; t bigint;
begin
  perform privado.exigir('administrador');
  if p_id is null then
    if p_situacao = 'publicado' then perform privado.recusar('Para publicar, o curso precisa de ao menos um conteúdo.'); end if;
    insert into public.cursos (titulo, descricao, carga_horaria, situacao) values (btrim(p_titulo), p_descricao, p_carga, p_situacao) returning id into v;
  else
    select situacao into v_antes from public.cursos where id = p_id for update;
    if not found then raise exception 'Curso inexistente.' using errcode = 'FA404'; end if;
    if p_situacao = 'publicado' and not exists (select 1 from public.conteudos where curso_id = p_id) then perform privado.recusar('Para publicar, o curso precisa de ao menos um conteúdo.'); end if;
    update public.cursos set titulo = btrim(p_titulo), descricao = p_descricao, carga_horaria = p_carga, situacao = p_situacao, atualizado_em = now() where id = p_id;
    v := p_id;
  end if;
  if exists (select 1 from unnest(p_produtores) x where not exists (select 1 from public.papeis_usuario u where u.usuario_id = x and u.perfil = 'produtor')) then perform privado.recusar('Só quem tem o perfil Produtor pode ser Produtor do curso.'); end if;
  delete from public.curso_categorias where curso_id = v and categoria_id <> all (p_categorias);
  insert into public.curso_categorias select v, x from unnest(p_categorias) x on conflict do nothing;
  delete from public.curso_produtores where curso_id = v and usuario_id <> all (p_produtores);
  insert into public.curso_produtores select v, x from unnest(p_produtores) x on conflict do nothing;
  if v_antes is distinct from p_situacao then
    for t in select trilha_id from public.trilha_cursos where curso_id = v order by trilha_id loop perform privado.sincronizar_trilha(t); end loop;
  end if;
  perform privado.auditar(case when p_id is null then 'curso.criado' else 'curso.alterado' end, v::text, jsonb_build_object('situacao', p_situacao, 'produtores', p_produtores));
  return v;
end $$;
create function public.excluir_curso(p_id bigint) returns void language plpgsql security definer set search_path = '' as $$
begin
  perform privado.exigir('administrador');
  delete from public.cursos where id = p_id;
  perform privado.auditar('curso.excluido', p_id::text);
end $$;

-- ================================================================ conteúdos
create function public.salvar_conteudo(p_curso bigint, p_id bigint, p_titulo text, p_blocos jsonb, p_versao int) returns jsonb language plpgsql security definer set search_path = '' as $$
declare r public.conteudos;
begin
  perform privado.exigir_edicao(p_curso);
  perform 1 from public.cursos where id = p_curso for update;
  if p_id is null then
    insert into public.conteudos (curso_id, titulo, blocos, ordem) values (p_curso, btrim(p_titulo), p_blocos, (select coalesce(max(ordem), 0) + 1 from public.conteudos where curso_id = p_curso)) returning * into r;
  else
    select * into r from public.conteudos where id = p_id and curso_id = p_curso;
    if not found then raise exception 'Conteúdo inexistente.' using errcode = 'FA404'; end if;
    if r.versao <> p_versao then raise exception 'Outra pessoa gravou este conteúdo.' using errcode = 'FA409'; end if;
    update public.conteudos set titulo = btrim(p_titulo), blocos = p_blocos, versao = versao + 1, atualizado_em = now() where id = p_id returning * into r;
  end if;
  perform privado.auditar('conteudo.gravado', r.id::text, jsonb_build_object('curso', p_curso));
  return jsonb_build_object('id', r.id, 'versao', r.versao);
end $$;
create function public.ordenar_conteudos(p_curso bigint, p_ids bigint[]) returns void language plpgsql security definer set search_path = '' as $$
begin
  perform privado.exigir_edicao(p_curso);
  perform 1 from public.cursos where id = p_curso for update;
  if (select array_agg(id order by id) from public.conteudos where curso_id = p_curso) is distinct from (select array_agg(x order by x) from unnest(p_ids) x) then
    raise exception 'A lista mudou.' using errcode = 'FA409';
  end if;
  update public.conteudos c set ordem = o.n from unnest(p_ids) with ordinality o (id, n) where c.id = o.id;
  perform privado.auditar('conteudo.ordenado', p_curso::text);
end $$;
create function public.excluir_conteudo(p_id bigint) returns void language plpgsql security definer set search_path = '' as $$
declare v_curso bigint; v_situacao text;
begin
  select curso_id into v_curso from public.conteudos where id = p_id;
  perform privado.exigir_edicao(v_curso);
  select situacao into v_situacao from public.cursos where id = v_curso for update;
  if v_situacao = 'publicado' and (select count(*) from public.conteudos where curso_id = v_curso) <= 1 then perform privado.recusar('Um curso publicado precisa de ao menos um conteúdo.'); end if;
  delete from public.conteudos where id = p_id;
  update public.conteudos c set ordem = o.n from (select id, row_number() over (order by ordem) n from public.conteudos where curso_id = v_curso) o where c.id = o.id;
  perform privado.reverificar_curso(v_curso);
  perform privado.auditar('conteudo.excluido', p_id::text, jsonb_build_object('curso', v_curso));
end $$;
-- Títulos das páginas, para quem vê o curso e ainda não se matriculou.
create function public.indice_do_curso(p_curso bigint) returns table (id bigint, titulo text, ordem int) language sql stable security definer set search_path = '' as $$
  select c.id, c.titulo, c.ordem from public.conteudos c where c.curso_id = p_curso and privado.pode_ver_curso(p_curso) order by c.ordem
$$;

-- ================================================================ arquivos
create function public.registrar_arquivo(p_curso bigint, p_trilha bigint, p_uso text, p_mime text, p_nome text, p_tamanho bigint) returns jsonb language plpgsql security definer set search_path = '' as $$
declare v uuid := gen_random_uuid(); v_tipo text; v_caminho text;
begin
  if p_uso = 'conteudo' and p_curso is not null then perform privado.exigir_edicao(p_curso); else perform privado.exigir('administrador'); end if;
  v_tipo := case when p_mime = 'application/pdf' then 'pdf' when p_mime in ('image/jpeg', 'image/png', 'image/webp') then 'imagem' end;
  if v_tipo is null or (v_tipo = 'pdf' and p_uso <> 'conteudo') or (p_uso = 'certificado' and p_mime = 'image/webp') then perform privado.recusar('Este formato não é aceito aqui.'); end if;
  if v_tipo = 'pdf' and p_tamanho > 52428800 then perform privado.recusar('O PDF pode ter até 50 MB.'); end if;
  if v_tipo = 'imagem' and p_tamanho > 5242880 then perform privado.recusar('A imagem pode ter até 5 MB.'); end if;
  v_caminho := coalesce('curso-' || p_curso, 'trilha-' || p_trilha) || '/' || v;
  insert into public.arquivos (id, curso_id, trilha_id, uso, tipo, mime, nome, tamanho, caminho, criado_por) values (v, p_curso, p_trilha, p_uso, v_tipo, p_mime, left(btrim(p_nome), 200), p_tamanho, v_caminho, auth.uid());
  return jsonb_build_object('id', v, 'balde', case v_tipo when 'pdf' then 'documentos' else 'imagens' end, 'caminho', v_caminho);
end $$;
-- Só o servidor confirma, depois de conferir os bytes.
create function public.confirmar_arquivo(p_id uuid, p_tamanho bigint) returns void language sql security definer set search_path = '' as $$
  update public.arquivos set pronto = true, tamanho = p_tamanho where id = p_id
$$;
create function public.definir_capa(p_curso bigint, p_trilha bigint, p_arquivo uuid) returns void language plpgsql security definer set search_path = '' as $$
begin
  perform privado.exigir('administrador');
  if p_arquivo is not null and not exists (select 1 from public.arquivos where id = p_arquivo and pronto and uso = 'capa' and curso_id is not distinct from p_curso and trilha_id is not distinct from p_trilha) then
    raise exception 'Imagem inexistente.' using errcode = 'FA404';
  end if;
  update public.cursos set capa_id = p_arquivo where id = p_curso;
  update public.trilhas set capa_id = p_arquivo where id = p_trilha;
end $$;

-- ================================================================ trilhas
create function public.salvar_trilha(p_id bigint, p_titulo text, p_descricao text, p_situacao text, p_categorias bigint[], p_cursos bigint[]) returns bigint language plpgsql security definer set search_path = '' as $$
declare v bigint;
begin
  perform privado.exigir('administrador');
  if p_situacao = 'publicado' then
    if coalesce(cardinality(p_cursos), 0) = 0 then perform privado.recusar('Para publicar, a trilha precisa de ao menos um curso.'); end if;
    -- Curso que já estava na trilha e saiu do ar depois não impede de gravar o resto (RN-05).
    if exists (select 1 from public.cursos c where c.id = any (p_cursos) and c.situacao <> 'publicado'
       and not exists (select 1 from public.trilha_cursos t join public.trilhas x on x.id = t.trilha_id where t.trilha_id = p_id and t.curso_id = c.id and x.situacao = 'publicado')) then
      perform privado.recusar('Para publicar a trilha, todos os cursos dela precisam estar publicados.');
    end if;
  end if;
  if p_id is null then insert into public.trilhas (titulo, descricao, situacao) values (btrim(p_titulo), p_descricao, p_situacao) returning id into v;
  else update public.trilhas set titulo = btrim(p_titulo), descricao = p_descricao, situacao = p_situacao, atualizado_em = now() where id = p_id returning id into v; end if;
  if v is null then raise exception 'Trilha inexistente.' using errcode = 'FA404'; end if;
  delete from public.trilha_categorias where trilha_id = v and categoria_id <> all (p_categorias);
  insert into public.trilha_categorias select v, x from unnest(p_categorias) x on conflict do nothing;
  delete from public.trilha_cursos where trilha_id = v and curso_id <> all (p_cursos);
  insert into public.trilha_cursos (trilha_id, curso_id, ordem) select v, x.id, x.n from unnest(p_cursos) with ordinality x (id, n) on conflict (trilha_id, curso_id) do update set ordem = excluded.ordem;
  perform privado.sincronizar_trilha(v);
  perform privado.auditar(case when p_id is null then 'trilha.criada' else 'trilha.alterada' end, v::text, jsonb_build_object('situacao', p_situacao, 'cursos', p_cursos));
  return v;
end $$;
create function public.excluir_trilha(p_id bigint) returns void language plpgsql security definer set search_path = '' as $$
begin
  perform privado.exigir('administrador');
  delete from public.trilhas where id = p_id;
  perform privado.auditar('trilha.excluida', p_id::text);
end $$;

-- ================================================================ matrícula e atribuição
create function public.matricular(p_curso bigint, p_trilha bigint) returns void language plpgsql security definer set search_path = '' as $$
begin
  perform privado.exigir('aluno');
  if p_curso is not null then
    if not exists (select 1 from public.cursos where id = p_curso and situacao = 'publicado') then raise exception 'Curso inexistente.' using errcode = 'FA404'; end if;
    perform privado.garantir_matricula(auth.uid(), p_curso, true);
  else
    if not exists (select 1 from public.trilhas where id = p_trilha and situacao = 'publicado') then raise exception 'Trilha inexistente.' using errcode = 'FA404'; end if;
    perform privado.garantir_matricula_trilha(auth.uid(), p_trilha, true);
  end if;
end $$;

create function public.atribuir(p_alunos uuid[], p_cursos bigint[], p_trilhas bigint[], p_prazo date) returns jsonb language plpgsql security definer set search_path = '' as $$
declare a uuid; i bigint; v_feitas int := 0; v_concluidas int := 0; v_atualizadas int := 0; v_nova boolean;
begin
  perform privado.exigir('administrador');
  if coalesce(cardinality(p_alunos), 0) = 0 then perform privado.recusar('Escolha ao menos um aluno.'); end if;
  if coalesce(cardinality(p_cursos), 0) + coalesce(cardinality(p_trilhas), 0) = 0 then perform privado.recusar('Escolha ao menos um curso ou trilha.'); end if;
  if cardinality(p_alunos)::bigint * (coalesce(cardinality(p_cursos), 0) + coalesce(cardinality(p_trilhas), 0)) > 5000 then perform privado.recusar('São muitas atribuições de uma vez. Divida em partes de até 5.000.'); end if;
  if p_prazo < privado.hoje() then perform privado.recusar('O prazo não pode estar no passado.'); end if;
  if exists (select 1 from unnest(p_alunos) x where not exists (select 1 from public.perfis f join public.papeis_usuario u on u.usuario_id = f.id and u.perfil = 'aluno' where f.id = x and f.ativo)) then perform privado.recusar('Só pessoas ativas com o perfil Aluno podem receber atribuição.'); end if;
  if exists (select 1 from unnest(p_cursos) x where not exists (select 1 from public.cursos where id = x and situacao = 'publicado')) or exists (select 1 from unnest(p_trilhas) x where not exists (select 1 from public.trilhas where id = x and situacao = 'publicado')) then
    perform privado.recusar('Só cursos e trilhas publicados podem ser atribuídos.');
  end if;
  foreach a in array p_alunos loop
    foreach i in array coalesce(p_cursos, '{}') loop
      if exists (select 1 from public.matriculas where aluno_id = a and curso_id = i and concluida_em is not null) then v_concluidas := v_concluidas + 1; continue; end if;
      insert into public.atribuicoes as t (aluno_id, curso_id, prazo, atribuida_por) values (a, i, p_prazo, auth.uid())
        on conflict (aluno_id, curso_id) where cancelada_em is null and curso_id is not null do update set prazo = excluded.prazo returning (xmax = 0) into v_nova;
      if v_nova then v_feitas := v_feitas + 1; else v_atualizadas := v_atualizadas + 1; end if;
      perform privado.garantir_matricula(a, i, false);
    end loop;
    foreach i in array coalesce(p_trilhas, '{}') loop
      if exists (select 1 from public.matriculas_trilha where aluno_id = a and trilha_id = i and concluida_em is not null) then v_concluidas := v_concluidas + 1; continue; end if;
      insert into public.atribuicoes as t (aluno_id, trilha_id, prazo, atribuida_por) values (a, i, p_prazo, auth.uid())
        on conflict (aluno_id, trilha_id) where cancelada_em is null and trilha_id is not null do update set prazo = excluded.prazo returning (xmax = 0) into v_nova;
      if v_nova then v_feitas := v_feitas + 1; else v_atualizadas := v_atualizadas + 1; end if;
      perform privado.garantir_matricula_trilha(a, i, false);
    end loop;
  end loop;
  perform privado.auditar('atribuicao.criada', 'lote', jsonb_build_object('alunos', cardinality(p_alunos), 'cursos', p_cursos, 'trilhas', p_trilhas, 'prazo', p_prazo));
  return jsonb_build_object('feitas', v_feitas, 'atualizadas', v_atualizadas, 'concluidas', v_concluidas);
end $$;

create function privado.atribuicao_aberta(p_id bigint) returns public.atribuicoes language plpgsql security definer set search_path = '' as $$
declare a public.atribuicoes;
begin
  perform privado.exigir('administrador');
  select * into a from public.atribuicoes where id = p_id for update;
  if not found then raise exception 'Atribuição inexistente.' using errcode = 'FA404'; end if;
  if a.cancelada_em is not null then perform privado.recusar('Esta atribuição já foi cancelada.'); end if;
  if a.concluida_em is not null then perform privado.recusar('Esta atribuição já foi concluída e faz parte do histórico.'); end if;
  return a;
end $$;
create function public.alterar_prazo(p_id bigint, p_prazo date) returns void language plpgsql security definer set search_path = '' as $$
declare a public.atribuicoes;
begin
  a := privado.atribuicao_aberta(p_id);
  if p_prazo < privado.hoje() then perform privado.recusar('O prazo não pode estar no passado.'); end if;
  update public.atribuicoes set prazo = p_prazo where id = p_id;
  perform privado.auditar('atribuicao.prazo', p_id::text, jsonb_build_object('de', a.prazo, 'para', p_prazo));
end $$;

-- A matrícula segue ativa se houver outro motivo: própria, atribuição, trilha ativa ou já concluída.
create function privado.reavaliar_matricula(p_aluno uuid, p_curso bigint) returns void language sql security definer set search_path = '' as $$
  update public.matriculas m set ativa = false where m.aluno_id = p_aluno and m.curso_id = p_curso and m.propria_em is null and m.concluida_em is null
    and not exists (select 1 from public.atribuicoes a where a.aluno_id = p_aluno and a.curso_id = p_curso and a.cancelada_em is null)
    and not exists (select 1 from public.matriculas_trilha x join public.trilha_cursos t on t.trilha_id = x.trilha_id where x.aluno_id = p_aluno and t.curso_id = p_curso and x.ativa)
$$;
create function public.cancelar_atribuicao(p_id bigint) returns void language plpgsql security definer set search_path = '' as $$
declare a public.atribuicoes;
begin
  a := privado.atribuicao_aberta(p_id);
  update public.atribuicoes set cancelada_em = now(), cancelada_por = auth.uid() where id = p_id;
  if a.curso_id is not null then perform privado.reavaliar_matricula(a.aluno_id, a.curso_id);
  else
    update public.matriculas_trilha set ativa = false where aluno_id = a.aluno_id and trilha_id = a.trilha_id and propria_em is null and concluida_em is null;
    perform privado.reavaliar_matricula(a.aluno_id, t.curso_id) from public.trilha_cursos t where t.trilha_id = a.trilha_id;
  end if;
  perform privado.auditar('atribuicao.cancelada', p_id::text);
end $$;

-- ================================================================ estudar
create function privado.matricula_do_conteudo(p_conteudo bigint) returns bigint language plpgsql stable security definer set search_path = '' as $$
declare v bigint;
begin
  perform privado.exigir('aluno');
  select m.id into v from public.conteudos c join public.matriculas m on m.curso_id = c.curso_id where c.id = p_conteudo and m.aluno_id = auth.uid() and m.ativa;
  if v is null then raise exception 'Conteúdo inexistente.' using errcode = 'FA404'; end if;
  return v;
end $$;
create function public.abrir_conteudo(p_conteudo bigint) returns void language sql security definer set search_path = '' as $$
  update public.matriculas set iniciada_em = coalesce(iniciada_em, now()), ultimo_conteudo_id = p_conteudo where id = privado.matricula_do_conteudo(p_conteudo)
$$;
create function public.concluir_conteudo(p_conteudo bigint) returns jsonb language plpgsql security definer set search_path = '' as $$
declare v bigint := privado.matricula_do_conteudo(p_conteudo);
begin
  update public.matriculas set iniciada_em = coalesce(iniciada_em, now()), ultimo_conteudo_id = p_conteudo where id = v;
  insert into public.conteudos_concluidos (matricula_id, conteudo_id) values (v, p_conteudo) on conflict do nothing;
  perform privado.verificar_curso(v);
  return (select jsonb_build_object('curso_concluido', concluida_em is not null, 'conteudos_feitos', privado.conteudos_feitos(v), 'tem_avaliacao', exists (select 1 from public.avaliacoes a where a.curso_id = m.curso_id)) from public.matriculas m where id = v);
end $$;

-- ================================================================ avaliação
create function public.salvar_avaliacao(p_curso bigint, p_instrucoes text, p_minima numeric, p_limite text, p_questoes jsonb, p_versao int) returns int language plpgsql security definer set search_path = '' as $$
declare q jsonb; v_corretas int; v int; v_atual int; v_limite int; n int := 0;
begin
  perform privado.exigir_edicao(p_curso);
  perform 1 from public.cursos where id = p_curso for update;
  select versao into v_atual from public.avaliacoes where curso_id = p_curso;
  if coalesce(v_atual, 0) <> coalesce(p_versao, 0) then raise exception 'Outra pessoa gravou esta avaliação.' using errcode = 'FA409'; end if;
  if p_minima is not null then
    if p_limite is null or p_limite !~ '^(ilimitado|[1-9][0-9]?|100)$' then perform privado.recusar('Com nota mínima, escolha o limite de tentativas: um número de 1 a 100 ou ilimitado.'); end if;
    v_limite := nullif(p_limite, 'ilimitado')::int;
  end if;
  if jsonb_typeof(p_questoes) is distinct from 'array' or jsonb_array_length(p_questoes) not between 1 and 200 then perform privado.recusar('A avaliação precisa de 1 a 200 questões.'); end if;
  for q in select * from jsonb_array_elements(p_questoes) loop
    n := n + 1;
    if coalesce(btrim(q ->> 'enunciado'), '') = '' or length(q ->> 'enunciado') > 4000 then perform privado.recusar(format('Questão %s: escreva o enunciado.', n)); end if;
    if coalesce(q ->> 'id', '') !~ '^[0-9a-f-]{36}$' or coalesce(q ->> 'tipo', '') not in ('unica', 'multipla') then perform privado.recusar(format('Questão %s: dados inválidos.', n)); end if;
    if jsonb_typeof(q -> 'pontos') is distinct from 'number' or (q ->> 'pontos')::numeric not between 0.01 and 1000 then perform privado.recusar(format('Questão %s: a pontuação precisa ser maior que zero.', n)); end if;
    if jsonb_typeof(q -> 'alternativas') is distinct from 'array' or jsonb_array_length(q -> 'alternativas') not between 2 and 10 then perform privado.recusar(format('Questão %s: use de 2 a 10 alternativas.', n)); end if;
    if exists (select 1 from jsonb_array_elements(q -> 'alternativas') a where coalesce(btrim(a ->> 'texto'), '') = '' or length(a ->> 'texto') > 1000 or coalesce(a ->> 'id', '') !~ '^[0-9a-f-]{36}$' or jsonb_typeof(a -> 'correta') is distinct from 'boolean') then perform privado.recusar(format('Questão %s: preencha todas as alternativas.', n)); end if;
    if (select count(distinct a ->> 'id') <> count(*) from jsonb_array_elements(q -> 'alternativas') a) then perform privado.recusar(format('Questão %s: dados inválidos.', n)); end if;
    select count(*) into v_corretas from jsonb_array_elements(q -> 'alternativas') a where (a ->> 'correta')::boolean;
    if q ->> 'tipo' = 'unica' and v_corretas <> 1 then perform privado.recusar(format('Questão %s: marque uma alternativa correta.', n)); end if;
    if q ->> 'tipo' = 'multipla' and v_corretas < 2 then perform privado.recusar(format('Questão %s: marque duas ou mais corretas, ou mude para seleção única.', n)); end if;
  end loop;
  if (select count(distinct x ->> 'id') <> count(*) from jsonb_array_elements(p_questoes) x) then perform privado.recusar('Há questões repetidas. Recarregue a página.'); end if;
  insert into public.avaliacoes as a (curso_id, instrucoes, nota_minima, limite_tentativas, questoes) values (p_curso, coalesce(p_instrucoes, ''), p_minima, v_limite, p_questoes)
    on conflict (curso_id) do update set instrucoes = excluded.instrucoes, nota_minima = excluded.nota_minima, limite_tentativas = excluded.limite_tentativas, questoes = excluded.questoes, versao = a.versao + 1, atualizado_em = now()
    returning versao into v;
  perform privado.reverificar_curso(p_curso);
  perform privado.auditar('avaliacao.gravada', p_curso::text, jsonb_build_object('versao', v, 'questoes', n, 'nota_minima', p_minima, 'limite', p_limite));
  return v;
end $$;
create function public.excluir_avaliacao(p_curso bigint) returns void language plpgsql security definer set search_path = '' as $$
begin
  perform privado.exigir_edicao(p_curso);
  perform 1 from public.cursos where id = p_curso for update;
  delete from public.avaliacoes where curso_id = p_curso;
  perform privado.reverificar_curso(p_curso);
  perform privado.auditar('avaliacao.excluida', p_curso::text);
end $$;

-- Situação de uma matrícula diante da avaliação. `restantes` nulo é ilimitado.
create function privado.estado_avaliacao(p_matricula bigint) returns jsonb language sql stable security definer set search_path = '' as $$
  select jsonb_build_object('nota_minima', a.nota_minima, 'limite', a.limite_tentativas, 'instrucoes', a.instrucoes, 'versao', a.versao, 'questoes', jsonb_array_length(a.questoes),
    'enviadas', t.n, 'melhor', t.melhor, 'aprovado', t.ok, 'liberada', privado.conteudos_feitos(m.id),
    'restantes', case when t.ok or m.concluida_em is not null then 0 when a.nota_minima is null then greatest(1 - t.n, 0) when a.limite_tentativas is null then null else greatest(a.limite_tentativas + e.n - t.n, 0) end,
    'bloqueado', m.concluida_em is null and not t.ok and a.nota_minima is not null and a.limite_tentativas is not null and t.n >= a.limite_tentativas + e.n)
  from public.matriculas m join public.avaliacoes a on a.curso_id = m.curso_id,
    lateral (select count(*)::int n, max(x.nota) melhor, coalesce(bool_or(x.aprovado), false) ok from public.tentativas x where x.matricula_id = m.id) t,
    lateral (select coalesce(sum(quantidade), 0)::int n from public.tentativas_extras x where x.matricula_id = m.id) e
  where m.id = p_matricula
$$;
create function public.minha_avaliacao(p_curso bigint) returns jsonb language sql stable security definer set search_path = '' as $$
  select privado.estado_avaliacao(m.id) from public.matriculas m where m.curso_id = p_curso and m.aluno_id = auth.uid() and m.ativa and privado.tem_perfil('aluno')
$$;
-- As questões sem dizer quais são corretas, e só para quem pode enviar agora.
create function public.questoes_para_responder(p_curso bigint) returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare e jsonb := public.minha_avaliacao(p_curso);
begin
  if e is null then raise exception 'Avaliação inexistente.' using errcode = 'FA404'; end if;
  if not (e ->> 'liberada')::boolean or (e ->> 'restantes')::int = 0 then return null; end if;
  return (select jsonb_build_object('versao', a.versao, 'questoes', (select jsonb_agg(jsonb_build_object('id', q -> 'id', 'enunciado', q -> 'enunciado', 'tipo', q -> 'tipo', 'pontos', q -> 'pontos',
      'alternativas', (select jsonb_agg(jsonb_build_object('id', x -> 'id', 'texto', x -> 'texto') order by o) from jsonb_array_elements(q -> 'alternativas') with ordinality y (x, o))) order by n)
    from jsonb_array_elements(a.questoes) with ordinality z (q, n))) from public.avaliacoes a where a.curso_id = p_curso);
end $$;

create function public.enviar_avaliacao(p_curso bigint, p_versao int, p_respostas jsonb) returns jsonb language plpgsql security definer set search_path = '' as $$
declare m public.matriculas; a public.avaliacoes; e jsonb; q jsonb; v_acertos jsonb := '{}'; v_pontos numeric := 0; v_total numeric := 0; v_ok boolean; v_passou boolean; v_limpas jsonb := '{}'; v_marcadas text[];
begin
  perform privado.exigir('aluno');
  -- Tranca a matrícula: dois envios ao mesmo tempo não passam do limite.
  select * into m from public.matriculas where curso_id = p_curso and aluno_id = auth.uid() and ativa for update;
  if not found then raise exception 'Avaliação inexistente.' using errcode = 'FA404'; end if;
  -- `for share`: ninguém troca as questões entre a correção e a cópia.
  select * into a from public.avaliacoes where curso_id = p_curso for share;
  if not found then raise exception 'Avaliação inexistente.' using errcode = 'FA404'; end if;
  e := privado.estado_avaliacao(m.id);
  if not (e ->> 'liberada')::boolean then perform privado.recusar('Conclua todos os conteúdos antes da avaliação.'); end if;
  if (e ->> 'restantes')::int = 0 then perform privado.recusar('Você não tem tentativas disponíveis nesta avaliação.'); end if;
  if a.versao is distinct from p_versao then raise exception 'A avaliação mudou.' using errcode = 'FA409'; end if;
  for q in select * from jsonb_array_elements(a.questoes) loop
    select coalesce(array_agg(distinct x ->> 'id' order by x ->> 'id'), '{}') into v_marcadas from jsonb_array_elements(q -> 'alternativas') x
      where jsonb_typeof(p_respostas -> (q ->> 'id')) = 'array' and (p_respostas -> (q ->> 'id')) ? (x ->> 'id');
    v_ok := v_marcadas = (select array_agg(x ->> 'id' order by x ->> 'id') from jsonb_array_elements(q -> 'alternativas') x where (x ->> 'correta')::boolean);
    v_total := v_total + (q ->> 'pontos')::numeric;
    if v_ok then v_pontos := v_pontos + (q ->> 'pontos')::numeric; end if;
    v_acertos := v_acertos || jsonb_build_object(q ->> 'id', v_ok);
    v_limpas := v_limpas || jsonb_build_object(q ->> 'id', to_jsonb(v_marcadas));
  end loop;
  v_passou := case when a.nota_minima is not null then v_pontos * 100 >= a.nota_minima * v_total end;
  insert into public.tentativas (matricula_id, aluno_id, curso_id, numero, nota_minima, questoes, respostas, acertos, pontos, total, nota, aprovado)
    values (m.id, m.aluno_id, p_curso, (e ->> 'enviadas')::int + 1, a.nota_minima, a.questoes, v_limpas, v_acertos, v_pontos, v_total, v_pontos * 100 / v_total, v_passou);
  perform privado.verificar_curso(m.id);
  return jsonb_build_object('nota', v_pontos * 100 / v_total, 'aprovado', v_passou, 'nota_minima', a.nota_minima,
    'curso_concluido', (select concluida_em is not null from public.matriculas where id = m.id), 'certificado', (select id from public.certificados where matricula_id = m.id)) || jsonb_build_object('restantes', privado.estado_avaliacao(m.id) -> 'restantes');
end $$;

create function public.conceder_tentativas(p_matricula bigint, p_quantidade int) returns void language plpgsql security definer set search_path = '' as $$
begin
  perform privado.exigir('administrador');
  perform 1 from public.matriculas where id = p_matricula for update;
  if not coalesce((privado.estado_avaliacao(p_matricula) ->> 'bloqueado')::boolean, false) then perform privado.recusar('Este aluno não está bloqueado nesta avaliação.'); end if;
  insert into public.tentativas_extras (matricula_id, quantidade, concedida_por) values (p_matricula, p_quantidade, auth.uid());
  perform privado.auditar('avaliacao.extras', p_matricula::text, jsonb_build_object('quantidade', p_quantidade));
end $$;
create function public.minhas_tentativas() returns table (id bigint, curso_id bigint, curso text, numero int, enviada_em timestamptz, nota numeric, nota_minima numeric, aprovado boolean) language sql stable security definer set search_path = '' as $$
  select t.id, t.curso_id, c.titulo, t.numero, t.enviada_em, t.nota, t.nota_minima, t.aprovado from public.tentativas t join public.cursos c on c.id = t.curso_id where t.aluno_id = auth.uid() and privado.ativo() order by t.enviada_em desc
$$;

-- ================================================================ certificado
create function public.salvar_layout(p_curso bigint, p_dados jsonb) returns void language plpgsql security definer set search_path = '' as $$
begin
  perform privado.exigir('administrador');
  if exists (select 1 from jsonb_each_text(p_dados) d where d.key in ('fundo', 'logo', 'assinatura') and d.value is not null
     and not exists (select 1 from public.arquivos a where a.id::text = d.value and a.curso_id = p_curso and a.uso = 'certificado' and a.pronto)) then
    raise exception 'Imagem inexistente.' using errcode = 'FA404';
  end if;
  insert into public.layouts_certificado (curso_id, dados) values (p_curso, p_dados) on conflict (curso_id) do update set dados = excluded.dados, atualizado_em = now();
  perform privado.auditar('certificado.layout', p_curso::text);
end $$;
create function public.layout_do_curso(p_curso bigint) returns jsonb language plpgsql stable security definer set search_path = '' as $$
begin
  perform privado.exigir('administrador');
  return privado.layout_padrao() || coalesce((select dados from public.layouts_certificado where curso_id = p_curso), '{}');
end $$;
create function public.validar_certificado(p_codigo text) returns table (aluno text, curso text, data timestamptz) language sql stable security definer set search_path = '' as $$
  select aluno_nome, curso_titulo, concluido_em from public.certificados where codigo = p_codigo
$$;

-- ================================================================ visões de jornada e relatório
create view privado.v_matriculas as
select m.id, m.aluno_id, f.nome aluno, f.email, m.curso_id, c.titulo curso, m.ativa, m.propria_em is not null propria, a.id is not null atribuida, a.prazo, a.fora_do_prazo,
  m.criada_em, m.iniciada_em, m.concluida_em, m.ultimo_conteudo_id,
  case when m.concluida_em is not null then 100 when n.total = 0 then 0 else n.feitos * 100 / n.total end percentual,
  case when m.concluida_em is not null then 'concluido' when a.prazo < privado.hoje() then 'atrasado' when m.iniciada_em is not null then 'em_andamento' else 'nao_iniciado' end situacao,
  t.nota, t.tentativas, t.aprovado
from public.matriculas m join public.perfis f on f.id = m.aluno_id join public.cursos c on c.id = m.curso_id
left join public.atribuicoes a on a.aluno_id = m.aluno_id and a.curso_id = m.curso_id and a.cancelada_em is null
cross join lateral (select (select count(*) from public.conteudos x where x.curso_id = m.curso_id)::int + (select count(*) from public.avaliacoes x where x.curso_id = m.curso_id)::int total,
  (select count(*) from public.conteudos_concluidos d where d.matricula_id = m.id)::int feitos) n
cross join lateral (select max(x.nota) nota, count(*)::int tentativas, bool_or(x.aprovado) aprovado from public.tentativas x where x.matricula_id = m.id) t;

create view privado.v_matriculas_trilha as
select m.id, m.aluno_id, f.nome aluno, f.email, m.trilha_id, t.titulo trilha, m.ativa, m.propria_em is not null propria, a.id is not null atribuida, a.prazo, a.fora_do_prazo, m.criada_em, n.iniciada_em, m.concluida_em,
  case when m.concluida_em is not null then 100 else coalesce(n.media, 0) end percentual,
  case when m.concluida_em is not null then 'concluido' when a.prazo < privado.hoje() then 'atrasado' when n.iniciada_em is not null then 'em_andamento' else 'nao_iniciado' end situacao
from public.matriculas_trilha m join public.perfis f on f.id = m.aluno_id join public.trilhas t on t.id = m.trilha_id
left join public.atribuicoes a on a.aluno_id = m.aluno_id and a.trilha_id = m.trilha_id and a.cancelada_em is null
-- Média só dos cursos exigidos: publicados ou já concluídos.
cross join lateral (select floor(avg(coalesce(v.percentual, 0)))::int media, min(v.iniciada_em) iniciada_em from public.trilha_cursos tc join public.cursos c on c.id = tc.curso_id
  left join privado.v_matriculas v on v.curso_id = tc.curso_id and v.aluno_id = m.aluno_id where tc.trilha_id = m.trilha_id and (c.situacao = 'publicado' or v.concluida_em is not null)) n;

create view privado.v_atribuicoes as
select a.id, a.aluno_id, f.nome aluno, f.email, case when a.curso_id is null then 'trilha' else 'curso' end tipo, a.curso_id, a.trilha_id, coalesce(c.titulo, t.titulo) titulo, a.prazo, a.atribuida_em, p.nome atribuida_por, a.concluida_em, a.cancelada_em,
  case when a.cancelada_em is not null then 'cancelada' when a.concluida_em is not null then case when a.fora_do_prazo then 'concluida_fora' else 'concluida' end when a.prazo is null then 'sem_prazo' when a.prazo < privado.hoje() then 'atrasada' else 'a_vencer' end situacao
from public.atribuicoes a join public.perfis f on f.id = a.aluno_id join public.perfis p on p.id = a.atribuida_por left join public.cursos c on c.id = a.curso_id left join public.trilhas t on t.id = a.trilha_id;
revoke all on privado.v_matriculas, privado.v_matriculas_trilha, privado.v_atribuicoes from public, anon, authenticated;

-- Tudo o que o Aluno vê no catálogo e no painel, numa consulta. Filtros e ordem ficam em lib/dominio/catalogo.ts.
create function public.meus_itens() returns table (tipo text, id bigint, titulo text, descricao text, capa_id uuid, carga_horaria numeric, categorias bigint[], disponivel boolean, matriculado boolean, propria boolean, atribuida boolean,
  prazo date, situacao text, percentual int, iniciada_em timestamptz, concluida_em timestamptz, fora_do_prazo boolean, cursos int) language sql stable security definer set search_path = '' as $$
  select 'curso', c.id, c.titulo, c.descricao, c.capa_id, c.carga_horaria, array(select categoria_id from public.curso_categorias where curso_id = c.id), c.situacao = 'publicado', m.id is not null, coalesce(m.propria, false), coalesce(m.atribuida, false),
    m.prazo, m.situacao, coalesce(m.percentual, 0), m.iniciada_em, m.concluida_em, m.fora_do_prazo, null::int
  from public.cursos c left join privado.v_matriculas m on m.curso_id = c.id and m.aluno_id = auth.uid() and m.ativa
  where privado.tem_perfil('aluno') and (c.situacao = 'publicado' or m.id is not null)
  union all
  select 'trilha', t.id, t.titulo, t.descricao, t.capa_id, (select coalesce(sum(c.carga_horaria), 0) from public.trilha_cursos x join public.cursos c on c.id = x.curso_id where x.trilha_id = t.id), array(select categoria_id from public.trilha_categorias where trilha_id = t.id), t.situacao = 'publicado', m.id is not null, coalesce(m.propria, false), coalesce(m.atribuida, false),
    m.prazo, m.situacao, coalesce(m.percentual, 0), m.iniciada_em, m.concluida_em, m.fora_do_prazo, (select count(*)::int from public.trilha_cursos where trilha_id = t.id)
  from public.trilhas t left join privado.v_matriculas_trilha m on m.trilha_id = t.id and m.aluno_id = auth.uid() and m.ativa
  where privado.tem_perfil('aluno') and (t.situacao = 'publicado' or m.id is not null)
$$;

-- ---------------------------------------------------------------- relatórios
-- Filtros comuns: inicio, fim (dia em São Paulo), curso, trilha, categoria, aluno, situacao.
create function privado.no_periodo(p_em timestamptz, f jsonb) returns boolean language sql stable set search_path = '' as $$
  select (f ->> 'inicio' is null or (p_em at time zone 'America/Sao_Paulo')::date >= (f ->> 'inicio')::date) and (f ->> 'fim' is null or (p_em at time zone 'America/Sao_Paulo')::date <= (f ->> 'fim')::date)
$$;
create function privado.curso_no_filtro(p_curso bigint, f jsonb) returns boolean language sql stable security definer set search_path = '' as $$
  select (f ->> 'curso' is null or p_curso = (f ->> 'curso')::bigint)
    and (f ->> 'trilha' is null or exists (select 1 from public.trilha_cursos where curso_id = p_curso and trilha_id = (f ->> 'trilha')::bigint))
    and (f ->> 'categoria' is null or exists (select 1 from public.curso_categorias x join public.categorias g on g.id = x.categoria_id where x.curso_id = p_curso and (f ->> 'categoria')::bigint in (g.id, g.pai_id)))
$$;
create function privado.trilha_no_filtro(p_trilha bigint, f jsonb) returns boolean language sql stable security definer set search_path = '' as $$
  select (f ->> 'trilha' is null or p_trilha = (f ->> 'trilha')::bigint)
    and (f ->> 'curso' is null or exists (select 1 from public.trilha_cursos where trilha_id = p_trilha and curso_id = (f ->> 'curso')::bigint))
    and (f ->> 'categoria' is null or exists (select 1 from public.trilha_categorias x join public.categorias g on g.id = x.categoria_id where x.trilha_id = p_trilha and (f ->> 'categoria')::bigint in (g.id, g.pai_id)))
$$;

create function public.rel_matriculas(f jsonb) returns table (id bigint, aluno_id uuid, aluno text, email text, curso_id bigint, curso text, origem text, situacao text, percentual int, criada_em timestamptz, prazo date, concluida_em timestamptz, fora_do_prazo boolean, nota numeric, tentativas int, aprovado boolean, ativa boolean) language plpgsql stable security definer set search_path = '' as $$
begin
  perform privado.exigir('administrador');
  return query select v.id, v.aluno_id, v.aluno, v.email, v.curso_id, v.curso, case when v.atribuida then 'atribuicao' when v.propria then 'propria' else 'trilha' end, v.situacao, v.percentual, v.criada_em, v.prazo, v.concluida_em, v.fora_do_prazo, v.nota, v.tentativas, v.aprovado, v.ativa
  from privado.v_matriculas v where (v.ativa or f ->> 'inativas' = 'sim') and privado.no_periodo(v.criada_em, f) and (f ->> 'aluno' is null or v.aluno_id = (f ->> 'aluno')::uuid) and (f ->> 'situacao' is null or v.situacao = f ->> 'situacao')
    and v.curso_id in (select c.id from public.cursos c where privado.curso_no_filtro(c.id, f)) order by v.aluno, v.curso, v.id;
end $$;
create function public.rel_matriculas_trilha(f jsonb) returns table (id bigint, aluno_id uuid, aluno text, email text, trilha_id bigint, trilha text, origem text, situacao text, percentual int, criada_em timestamptz, prazo date, concluida_em timestamptz, fora_do_prazo boolean, ativa boolean) language plpgsql stable security definer set search_path = '' as $$
begin
  perform privado.exigir('administrador');
  return query select v.id, v.aluno_id, v.aluno, v.email, v.trilha_id, v.trilha, case when v.atribuida then 'atribuicao' else 'propria' end, v.situacao, v.percentual, v.criada_em, v.prazo, v.concluida_em, v.fora_do_prazo, v.ativa
  from privado.v_matriculas_trilha v where (v.ativa or f ->> 'inativas' = 'sim') and privado.no_periodo(v.criada_em, f) and (f ->> 'aluno' is null or v.aluno_id = (f ->> 'aluno')::uuid) and (f ->> 'situacao' is null or v.situacao = f ->> 'situacao')
    and v.trilha_id in (select t.id from public.trilhas t where privado.trilha_no_filtro(t.id, f)) order by v.aluno, v.trilha, v.id;
end $$;
create function public.rel_cursos(f jsonb) returns table (id bigint, curso text, situacao_curso text, matriculados int, nao_iniciados int, em_andamento int, concluidos int, atrasados int, nota_media numeric, aprovacao numeric) language plpgsql stable security definer set search_path = '' as $$
begin
  perform privado.exigir('administrador');
  return query select c.id, c.titulo, c.situacao, count(r.id)::int, (count(r.id) filter (where r.situacao = 'nao_iniciado'))::int, (count(r.id) filter (where r.situacao = 'em_andamento'))::int, (count(r.id) filter (where r.situacao = 'concluido'))::int, (count(r.id) filter (where r.situacao = 'atrasado'))::int,
    round(avg(r.nota), 1), round(100.0 * count(*) filter (where r.aprovado) / nullif(count(*) filter (where r.aprovado is not null), 0), 1)
  from public.cursos c left join public.rel_matriculas(f) r on r.curso_id = c.id where privado.curso_no_filtro(c.id, f) group by c.id having count(r.id) > 0 or (f ->> 'aluno' is null and f ->> 'situacao' is null) order by c.titulo, c.id;
end $$;
create function public.rel_trilhas(f jsonb) returns table (id bigint, trilha text, situacao_trilha text, cursos int, matriculados int, progresso_medio numeric, concluidos int, atrasados int) language plpgsql stable security definer set search_path = '' as $$
begin
  perform privado.exigir('administrador');
  return query select t.id, t.titulo, t.situacao, (select count(*)::int from public.trilha_cursos x where x.trilha_id = t.id), count(r.id)::int, round(avg(r.percentual), 1), (count(r.id) filter (where r.situacao = 'concluido'))::int, (count(r.id) filter (where r.situacao = 'atrasado'))::int
  from public.trilhas t left join public.rel_matriculas_trilha(f) r on r.trilha_id = t.id where privado.trilha_no_filtro(t.id, f) group by t.id having count(r.id) > 0 or (f ->> 'aluno' is null and f ->> 'situacao' is null) order by t.titulo, t.id;
end $$;
create function public.rel_alunos(f jsonb) returns table (id uuid, aluno text, email text, ativo boolean, cursos int, cursos_concluidos int, trilhas int, trilhas_concluidas int, progresso numeric, nota_media numeric, tentativas int, atrasados int, certificados int) language plpgsql stable security definer set search_path = '' as $$
begin
  perform privado.exigir('administrador');
  return query with c as (select r.aluno_id, count(*)::int n, (count(*) filter (where r.situacao = 'concluido'))::int ok, (count(*) filter (where r.situacao = 'atrasado'))::int atraso, avg(r.percentual) pr, avg(r.nota) nota, sum(r.tentativas)::int tt from public.rel_matriculas(f) r group by 1),
    t as (select r.aluno_id, count(*)::int n, (count(*) filter (where r.situacao = 'concluido'))::int ok, (count(*) filter (where r.situacao = 'atrasado'))::int atraso from public.rel_matriculas_trilha(f) r group by 1),
    e as (select r.aluno_id, count(*)::int n from public.rel_certificados(f) r group by 1)
  select p.id, p.nome, p.email, p.ativo, coalesce(c.n, 0), coalesce(c.ok, 0), coalesce(t.n, 0), coalesce(t.ok, 0), round(c.pr, 1), round(c.nota, 1), coalesce(c.tt, 0), coalesce(c.atraso, 0) + coalesce(t.atraso, 0), coalesce(e.n, 0)
  from public.perfis p left join c on c.aluno_id = p.id left join t on t.aluno_id = p.id left join e on e.aluno_id = p.id
  where (f ->> 'aluno' is null or p.id = (f ->> 'aluno')::uuid) and (c.n is not null or t.n is not null or (not (f ?| array['inicio', 'fim', 'curso', 'trilha', 'categoria', 'situacao']) and exists (select 1 from public.papeis_usuario u where u.usuario_id = p.id and u.perfil = 'aluno'))) order by p.nome, p.id;
end $$;
create function public.rel_certificados(f jsonb) returns table (id uuid, codigo text, aluno_id uuid, aluno text, curso_id bigint, curso text, carga_horaria numeric, concluido_em timestamptz) language plpgsql stable security definer set search_path = '' as $$
begin
  perform privado.exigir('administrador');
  return query select x.id, x.codigo, x.aluno_id, x.aluno_nome, x.curso_id, x.curso_titulo, x.carga_horaria, x.concluido_em from public.certificados x
  where privado.no_periodo(x.concluido_em, f) and (f ->> 'aluno' is null or x.aluno_id = (f ->> 'aluno')::uuid) and privado.curso_no_filtro(x.curso_id, f) order by x.concluido_em desc, x.id;
end $$;
-- Situação aqui é a do prazo: a_vencer, atrasada, sem_prazo, concluida, concluida_fora, cancelada.
create function public.rel_prazos(f jsonb) returns table (id bigint, aluno_id uuid, aluno text, email text, tipo text, curso_id bigint, trilha_id bigint, titulo text, prazo date, situacao text, atribuida_em timestamptz, atribuida_por text, concluida_em timestamptz) language plpgsql stable security definer set search_path = '' as $$
begin
  perform privado.exigir('administrador');
  return query select v.id, v.aluno_id, v.aluno, v.email, v.tipo, v.curso_id, v.trilha_id, v.titulo, v.prazo, v.situacao, v.atribuida_em, v.atribuida_por, v.concluida_em from privado.v_atribuicoes v
  where (f ->> 'aluno' is null or v.aluno_id = (f ->> 'aluno')::uuid) and case when f ->> 'situacao' is null then v.situacao <> 'cancelada' else v.situacao = f ->> 'situacao' end
    and (f ->> 'inicio' is null or v.prazo >= (f ->> 'inicio')::date) and (f ->> 'fim' is null or v.prazo <= (f ->> 'fim')::date)
    and case when v.tipo = 'curso' then privado.curso_no_filtro(v.curso_id, f) else privado.trilha_no_filtro(v.trilha_id, f) end order by v.prazo nulls last, v.aluno, v.id;
end $$;
create function public.rel_tentativas(f jsonb) returns table (id bigint, matricula_id bigint, aluno_id uuid, aluno text, email text, curso_id bigint, curso text, numero int, enviada_em timestamptz, nota numeric, nota_minima numeric, resultado text) language plpgsql stable security definer set search_path = '' as $$
begin
  perform privado.exigir('administrador');
  return query select * from (select t.id, t.matricula_id, t.aluno_id, p.nome, p.email, t.curso_id, c.titulo, t.numero, t.enviada_em, t.nota, t.nota_minima, case when t.aprovado is null then 'enviada' when t.aprovado then 'aprovado' else 'reprovado' end r
  from public.tentativas t join public.perfis p on p.id = t.aluno_id join public.cursos c on c.id = t.curso_id) x where privado.no_periodo(x.enviada_em, f) and (f ->> 'aluno' is null or x.aluno_id = (f ->> 'aluno')::uuid) and (f ->> 'situacao' is null or x.r = f ->> 'situacao') and privado.curso_no_filtro(x.curso_id, f) order by x.enviada_em desc, x.id;
end $$;
create function public.rel_bloqueados(f jsonb) returns table (matricula_id bigint, aluno_id uuid, aluno text, email text, curso_id bigint, curso text, tentativas int, melhor_nota numeric) language plpgsql stable security definer set search_path = '' as $$
begin
  perform privado.exigir('administrador');
  return query select v.id, v.aluno_id, v.aluno, v.email, v.curso_id, v.curso, v.tentativas, v.nota from privado.v_matriculas v where v.ativa and v.concluida_em is null and v.tentativas > 0
    and (f ->> 'aluno' is null or v.aluno_id = (f ->> 'aluno')::uuid) and privado.curso_no_filtro(v.curso_id, f) and (privado.estado_avaliacao(v.id) ->> 'bloqueado')::boolean order by v.curso, v.aluno, v.id;
end $$;
create function public.rel_avaliacoes(f jsonb) returns table (id bigint, curso text, nota_minima numeric, tentativas int, alunos int, nota_media numeric, menor_nota numeric, maior_nota numeric, aprovacao numeric, bloqueados int) language plpgsql stable security definer set search_path = '' as $$
begin
  perform privado.exigir('administrador');
  return query with t as (select * from public.rel_tentativas(f)), b as (select x.curso_id, count(*)::int n from public.rel_bloqueados(f) x group by 1)
  select c.id, c.titulo, a.nota_minima, count(t.id)::int, count(distinct t.aluno_id)::int, round(avg(t.nota), 1), round(min(t.nota), 1), round(max(t.nota), 1),
    round(100.0 * count(distinct t.aluno_id) filter (where t.resultado = 'aprovado') / nullif(count(distinct t.aluno_id) filter (where t.resultado <> 'enviada'), 0), 1), coalesce(max(b.n), 0)
  from public.cursos c left join public.avaliacoes a on a.curso_id = c.id left join t on t.curso_id = c.id left join b on b.curso_id = c.id
  where privado.curso_no_filtro(c.id, f) and (a.curso_id is not null or t.id is not null) group by c.id, a.curso_id order by c.titulo, c.id;
end $$;
-- Questões com mais erros, pela cópia guardada em cada tentativa.
create function public.rel_questoes(f jsonb) returns table (curso_id bigint, curso text, questao text, enunciado text, respostas int, erros int, taxa_erro numeric) language plpgsql stable security definer set search_path = '' as $$
begin
  perform privado.exigir('administrador');
  return query select r.curso_id, r.curso, q ->> 'id', (array_agg(q ->> 'enunciado' order by r.enviada_em desc))[1], count(*)::int, (count(*) filter (where not (t.acertos ->> (q ->> 'id'))::boolean))::int,
    round(100.0 * count(*) filter (where not (t.acertos ->> (q ->> 'id'))::boolean) / count(*), 1)
  from public.rel_tentativas(f) r join public.tentativas t on t.id = r.id cross join lateral jsonb_array_elements(t.questoes) q group by 1, 2, 3 order by 7 desc, 6 desc, 3;
end $$;
create function public.visao_geral(f jsonb) returns jsonb language plpgsql stable security definer set search_path = '' as $$
begin
  perform privado.exigir('administrador');
  return (select jsonb_build_object('alunos_ativos', (select count(*) from public.perfis p join public.papeis_usuario u on u.usuario_id = p.id and u.perfil = 'aluno' where p.ativo),
      'matriculas', count(*), 'conclusoes', count(*) filter (where r.situacao = 'concluido'), 'taxa_conclusao', round(100.0 * count(*) filter (where r.situacao = 'concluido') / nullif(count(*), 0), 1),
      'atrasos', (select count(*) from public.rel_prazos(jsonb_build_object('situacao', 'atrasada'))),
      'taxa_aprovacao', (select round(100.0 * count(*) filter (where x.ok) / nullif(count(*), 0), 1) from (select bool_or(t.resultado = 'aprovado') ok from public.rel_tentativas(f) t where t.resultado <> 'enviada' group by t.matricula_id) x),
      'bloqueados', (select count(*) from public.rel_bloqueados('{}')), 'certificados', (select count(*) from public.rel_certificados(f)),
      'nao_iniciados', count(*) filter (where r.situacao = 'nao_iniciado'), 'em_andamento', count(*) filter (where r.situacao = 'em_andamento'), 'atrasadas', count(*) filter (where r.situacao = 'atrasado'))
    from public.rel_matriculas(f) r);
end $$;

-- O relatório inteiro numa leitura só, na ordem da tela. A API devolve no máximo
-- mil linhas por vez, e cada página refaria a conta toda.
create function public.exportar_relatorio(p_funcao text, f jsonb) returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare v jsonb;
begin
  perform privado.exigir('administrador');
  if p_funcao <> all (array['rel_matriculas', 'rel_matriculas_trilha', 'rel_cursos', 'rel_trilhas', 'rel_alunos', 'rel_certificados', 'rel_prazos', 'rel_tentativas', 'rel_bloqueados', 'rel_avaliacoes', 'rel_questoes']) then
    raise exception 'Relatório inexistente.' using errcode = 'FA404';
  end if;
  execute format('select coalesce(jsonb_agg(to_jsonb(x) order by x.ordinality), ''[]'') from public.%I($1) with ordinality x', p_funcao) into v using f;
  return v;
end $$;

-- ================================================================ quem executa o quê
revoke execute on all functions in schema public, privado from public, anon, authenticated;
grant execute on all functions in schema public to authenticated, service_role;
-- Só o servidor: limite de taxa, confirmação de envio e validação pública (depois do limite).
revoke execute on function public.dentro_do_limite(text, int, int), public.confirmar_arquivo(uuid, bigint), public.validar_certificado(text) from authenticated;
-- As políticas de RLS rodam como a pessoa.
grant execute on function privado.tem_perfil(text), privado.ativo(), privado.pode_editar_curso(bigint), privado.pode_estudar(bigint), privado.pode_ver_curso(bigint), privado.pode_ver_trilha(bigint) to authenticated;
