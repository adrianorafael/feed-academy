import { randomUUID } from 'node:crypto';
import { createClient } from '@supabase/supabase-js';
/** CT-SEC: quem lê e quem grava, com token de verdade, direto na API do Supabase. */
import { beforeAll, describe, expect, it } from 'vitest';
import { administrador, anonimo, avaliacao, codigo, contaNoAuth, curso, ok, pessoa, questao, servico, type Pessoa } from './apoio';

let adm: Pessoa, prod: Pessoa, alunoA: Pessoa, alunoB: Pessoa;
let meu: Awaited<ReturnType<typeof curso>>, alheio: typeof meu;
const TABELAS = ['perfis', 'papeis_usuario', 'categorias', 'cursos', 'curso_categorias', 'curso_produtores', 'trilhas', 'trilha_cursos', 'trilha_categorias', 'conteudos', 'arquivos', 'avaliacoes', 'matriculas', 'matriculas_trilha', 'conteudos_concluidos', 'atribuicoes', 'tentativas', 'tentativas_extras', 'layouts_certificado', 'certificados', 'filtros_salvos', 'auditoria'];
beforeAll(async () => {
  adm = await administrador();
  prod = await pessoa(adm, 'Produtor', 'produtor');
  alunoA = await pessoa(adm, 'Aluno A', 'aluno');
  alunoB = await pessoa(adm, 'Aluno B', 'aluno');
  meu = await curso(adm, { produtores: [prod.id] });
  alheio = await curso(adm);
  const { q, marcar } = questao('unica', [0]);
  ok(await avaliacao(prod, meu.id, [q], 50, '3'));
  ok(await alunoA.c.rpc('matricular', { p_curso: meu.id, p_trilha: null }));
  ok(await alunoA.c.rpc('concluir_conteudo', { p_conteudo: meu.paginas[0] }));
  ok(await alunoA.c.rpc('enviar_avaliacao', { p_curso: meu.id, p_versao: 1, p_respostas: marcar(0) }));
});

const frase = () => `frase-${randomUUID()}`;

describe('sem conta', () => {
  it.each(TABELAS)('não lê %s', async (t) => { const r = await anonimo.from(t).select('*').limit(1); expect(r.data ?? []).toEqual([]); expect(r.error).not.toBeNull(); });
  it('não executa função nenhuma, nem a de validar certificado', async () => {
    for (const f of ['meus_itens', 'minha_conta', 'visao_geral', 'validar_certificado', 'dentro_do_limite']) expect((await anonimo.rpc(f, f === 'visao_geral' ? { f: {} } : f === 'validar_certificado' ? { p_codigo: 'x' } : f === 'dentro_do_limite' ? { p_chave: 'x', p_maximo: 1, p_janela_seg: 1 } : {})).error, f).not.toBeNull();
  });
  it('não se cadastra', async () => { expect((await anonimo.auth.signUp({ email: 'intruso@example.com', password: 'senha-de-teste-local-1' })).error).not.toBeNull(); });
});

describe('aluno', () => {
  it('não vê dado de outro aluno', async () => {
    for (const t of ['matriculas', 'conteudos_concluidos', 'certificados', 'tentativas', 'atribuicoes', 'auditoria']) expect(ok(await alunoB.c.from(t).select('*')), t).toEqual([]);
    expect((ok(await alunoB.c.from('perfis').select('id')) as { id: string }[]).map((p) => p.id)).toEqual([alunoB.id]);
    expect(ok(await alunoB.c.rpc('minhas_tentativas'))).toEqual([]);
  });
  it('nunca recebe o gabarito, antes nem depois do envio', async () => {
    for (const p of [alunoA, alunoB]) for (const t of ['avaliacoes', 'tentativas']) expect(ok(await p.c.from(t).select('*'))).toEqual([]);
    ok(await alunoB.c.rpc('matricular', { p_curso: meu.id, p_trilha: null }));
    expect((await alunoB.c.rpc('questoes_para_responder', { p_curso: meu.id })).data).toBeNull();
    ok(await alunoB.c.rpc('concluir_conteudo', { p_conteudo: meu.paginas[0] }));
    const texto = JSON.stringify(ok(await alunoB.c.rpc('questoes_para_responder', { p_curso: meu.id })));
    expect(texto).toContain('Alternativa 1'); expect(texto).not.toContain('correta');
    expect(JSON.stringify(ok(await alunoA.c.rpc('minhas_tentativas')))).not.toMatch(/correta|acertos|Alternativa/);
  });
  it('não lê o conteúdo antes de se matricular, só os títulos', async () => {
    expect(ok(await alunoA.c.from('conteudos').select('*').eq('curso_id', alheio.id))).toEqual([]);
    expect(ok(await alunoA.c.rpc('indice_do_curso', { p_curso: alheio.id }))).toHaveLength(1);
    expect(await codigo(alunoA.c.rpc('concluir_conteudo', { p_conteudo: alheio.paginas[0] }))).toBe('FA404');
  });
  it('não administra nem produz', async () => {
    const c = alunoA.c;
    expect(await codigo(c.rpc('salvar_usuario', { p_id: alunoA.id, p_nome: 'Aluno A', p_perfis: ['administrador'], p_ativo: true }))).toBe('42501');
    expect(await codigo(c.rpc('salvar_categoria', { p_id: null, p_nome: 'x', p_pai: null }))).toBe('42501');
    expect(await codigo(c.rpc('salvar_conteudo', { p_curso: meu.id, p_id: null, p_titulo: 'x', p_blocos: [], p_versao: null }))).toBe('FA404');
    expect(await codigo(c.rpc('atribuir', { p_alunos: [alunoA.id], p_cursos: [meu.id], p_trilhas: [], p_prazo: null }))).toBe('42501');
    expect(await codigo(c.rpc('conceder_tentativas', { p_matricula: 1, p_quantidade: 1 }))).toBe('42501');
    for (const f of ['rel_matriculas', 'rel_matriculas_trilha', 'rel_cursos', 'rel_trilhas', 'rel_alunos', 'rel_certificados', 'rel_prazos', 'rel_tentativas', 'rel_bloqueados', 'rel_avaliacoes', 'rel_questoes', 'visao_geral']) expect(await codigo(c.rpc(f, { f: {} })), f).toBe('42501');
  });
  it.each(TABELAS.filter((t) => t !== 'filtros_salvos'))('não grava direto em %s', async (t) => {
    expect((await alunoA.c.from(t).insert({})).error?.code).toBe('42501');
    expect((await alunoA.c.from(t).delete().not('ctid', 'is', null)).error).not.toBeNull();
  });
  it('salva filtro só no próprio nome', async () => {
    ok(await alunoA.c.from('filtros_salvos').insert({ nome: 'Meu', filtros: { tipo: 'curso' } }).select('id'));
    expect((await alunoA.c.from('filtros_salvos').insert({ nome: 'X', filtros: {}, aluno_id: alunoB.id })).error?.code).toBe('42501');
    expect(ok(await alunoB.c.from('filtros_salvos').select('*'))).toEqual([]);
  });
  it('não confirma arquivo nem mexe no limite de taxa', async () => {
    expect(await codigo(alunoA.c.rpc('confirmar_arquivo', { p_id: alunoA.id, p_tamanho: 1 }))).toBe('42501');
    expect(await codigo(alunoA.c.rpc('dentro_do_limite', { p_chave: 'x', p_maximo: 1, p_janela_seg: 1 }))).toBe('42501');
  });
});

describe('produtor', () => {
  it('vê e edita só o próprio curso', async () => {
    expect((ok(await prod.c.from('cursos').select('id')) as { id: number }[]).map((c) => c.id)).toEqual([meu.id]);
    ok(await prod.c.rpc('salvar_conteudo', { p_curso: meu.id, p_id: meu.paginas[0], p_titulo: 'Nova', p_blocos: [], p_versao: 1 }));
    for (const r of [prod.c.rpc('salvar_conteudo', { p_curso: alheio.id, p_id: null, p_titulo: 'x', p_blocos: [], p_versao: null }), prod.c.rpc('excluir_conteudo', { p_id: alheio.paginas[0] }), avaliacao(prod, alheio.id, [questao('unica', [0]).q]), prod.c.rpc('salvar_conteudo', { p_curso: meu.id, p_id: alheio.paginas[0], p_titulo: 'x', p_blocos: [], p_versao: 1 }), prod.c.rpc('registrar_arquivo', { p_curso: alheio.id, p_trilha: null, p_uso: 'conteudo', p_mime: 'image/png', p_nome: 'x', p_tamanho: 1 })]) expect(await codigo(r)).toBe('FA404');
  });
  it('não cria, publica, exclui, atribui nem lê relatório', async () => {
    expect(await codigo(prod.c.rpc('salvar_curso', { p_id: meu.id, p_titulo: 'x', p_descricao: '', p_carga: 1, p_situacao: 'inativo', p_categorias: [], p_produtores: [] }))).toBe('42501');
    expect(await codigo(prod.c.rpc('excluir_curso', { p_id: meu.id }))).toBe('42501');
    expect(await codigo(prod.c.rpc('rel_cursos', { f: {} }))).toBe('42501');
    expect(ok(await prod.c.from('tentativas').select('*'))).toEqual([]);
    expect(await codigo(prod.c.rpc('matricular', { p_curso: meu.id, p_trilha: null }))).toBe('42501');
  });
  it('perde o acesso quando sai do curso', async () => {
    const outro = await curso(adm, { produtores: [prod.id], publicar: false });
    ok(await adm.c.rpc('salvar_curso', { p_id: outro.id, p_titulo: 'x', p_descricao: '', p_carga: 1, p_situacao: 'rascunho', p_categorias: [], p_produtores: [] }));
    expect(ok(await prod.c.from('conteudos').select('*').eq('curso_id', outro.id))).toEqual([]);
  });
});

describe('usuários', () => {
  it('desativar corta o acesso na hora, com o token ainda válido, e guarda o certificado', async () => {
    const p = await pessoa(adm, 'Sai Hoje', 'aluno');
    ok(await p.c.rpc('matricular', { p_curso: alheio.id, p_trilha: null }));
    ok(await adm.c.rpc('salvar_usuario', { p_id: p.id, p_nome: p.nome, p_perfis: ['aluno'], p_ativo: false }));
    expect((await p.c.rpc('minha_conta')).data).toBeNull();
    expect(ok(await p.c.rpc('meus_itens'))).toEqual([]);
    for (const t of ['cursos', 'matriculas', 'perfis', 'categorias']) expect(ok(await p.c.from(t).select('*')), t).toEqual([]);
    expect(await codigo(adm.c.rpc('excluir_usuario', { p_id: p.id }))).toBe('23503');
  });
  it('sem histórico pode ser excluído', async () => {
    const p = await pessoa(adm, 'Sem Uso', 'aluno');
    ok({ ...(await adm.c.rpc('excluir_usuario', { p_id: p.id })), data: true });
    expect((await servico.auth.admin.deleteUser(p.id)).error).toBeNull();
  });
  it('o último administrador ativo não sai, nem em corrida', async () => {
    const outros = (ok(await servico.from('papeis_usuario').select('usuario_id').eq('perfil', 'administrador')) as { usuario_id: string }[]).map((x) => x.usuario_id).filter((id) => id !== adm.id);
    const segundo = await pessoa(adm, 'Segundo', 'administrador');
    for (const id of outros) ok(await servico.from('perfis').update({ ativo: false }).eq('id', id).select('id'));
    const baixar = (quem: Pessoa) => quem.c.rpc('salvar_usuario', { p_id: quem.id, p_nome: quem.nome, p_perfis: ['aluno'], p_ativo: true });
    const r = await Promise.all([codigo(baixar(adm)), codigo(baixar(segundo))]);
    expect(r.filter((x) => x === null)).toHaveLength(1); expect(r).toContain('FA422');
    ok(await servico.from('papeis_usuario').upsert({ usuario_id: adm.id, perfil: 'administrador' }).select());
    for (const id of outros) await servico.from('perfis').update({ ativo: true }).eq('id', id);
  });
  it('trocar a própria senha tira a obrigação; a provisória do administrador a devolve', async () => {
    const p = await pessoa(adm, 'Troca', 'aluno');
    expect(ok(await p.c.rpc('minha_conta'))).toMatchObject({ trocar_senha: true });
    expect((await p.c.auth.updateUser({ password: frase() })).error).toBeNull();
    expect(ok(await p.c.rpc('minha_conta'))).toMatchObject({ trocar_senha: false });
    const provisoria = frase();
    await servico.auth.admin.updateUserById(p.id, { password: provisoria });
    expect(await codigo(adm.c.rpc('marcar_senha_provisoria', { p_id: p.id }))).toBeNull();
    expect(ok(await p.c.rpc('minha_conta'))).toBeNull();
    const c = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!, { auth: { persistSession: false, autoRefreshToken: false } });
    expect((await c.auth.signInWithPassword({ email: p.email, password: provisoria })).error).toBeNull();
    expect(ok(await c.rpc('minha_conta'))).toMatchObject({ trocar_senha: true });
  });
  it('sessão encerrada não lê nem escreve, mesmo com o token ainda no prazo', async () => {
    const p = await pessoa(adm, 'Token Velho', 'administrador');
    const token = (await p.c.auth.getSession()).data.session!.access_token;
    const velho = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!, { accessToken: async () => token });
    expect((ok(await velho.from('perfis').select('id').limit(1)) as unknown[])).toHaveLength(1);
    expect((await p.c.auth.signOut({ scope: 'local' })).error).toBeNull();
    expect(ok(await velho.rpc('minha_conta'))).toBeNull();
    expect(ok(await velho.from('perfis').select('id'))).toEqual([]);
    expect(await codigo(velho.rpc('salvar_categoria', { p_id: null, p_nome: 'Não pode', p_pai: null }))).toBe('42501');
  });
  it('exportação traz as linhas da tela, na mesma ordem, só ao Administrador e só de relatório', async () => {
    const tela = ok(await adm.c.rpc('rel_alunos', { f: {} })) as { id: string }[];
    const tudo = ok(await adm.c.rpc('exportar_relatorio', { p_funcao: 'rel_alunos', f: {} })) as { id: string }[];
    expect(tudo.map((x) => x.id)).toEqual(tela.map((x) => x.id));
    expect(await codigo(adm.c.rpc('exportar_relatorio', { p_funcao: 'minha_conta', f: {} }))).toBe('FA404');
    const p = await pessoa(adm, 'Curioso', 'produtor', 'aluno');
    expect(await codigo(p.c.rpc('exportar_relatorio', { p_funcao: 'rel_alunos', f: {} }))).toBe('42501');
  });
  it('e-mail do Auth manda no do perfil', async () => {
    const p = await contaNoAuth('Muda Email'); ok({ data: 1, error: (await adm.c.rpc('salvar_usuario', { p_id: p.id, p_nome: 'Muda', p_perfis: ['aluno'], p_ativo: true })).error });
    await servico.auth.admin.updateUserById(p.id, { email: `novo-${p.email}` });
    expect(ok(await adm.c.from('perfis').select('email').eq('id', p.id).single())).toEqual({ email: `novo-${p.email}` });
  });
});
