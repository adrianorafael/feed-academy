/** CT: matrícula, atribuição, progresso, avaliação, certificado e relatórios. */
import { randomUUID } from 'node:crypto';
import { beforeAll, describe, expect, it } from 'vitest';
import { administrador, avaliacao, codigo, curso, dia, item, ok, pessoa, questao, servico, trilha, type Pessoa } from './apoio';

let adm: Pessoa;
const aluno = () => pessoa(adm, 'Aluno', 'aluno');
const matricular = async (p: Pessoa, c: number | null, t: number | null = null) => { const { error } = await p.c.rpc('matricular', { p_curso: c, p_trilha: t }); if (error) throw error; };
const concluir = async (p: Pessoa, ...ids: number[]) => { for (const id of ids) ok(await p.c.rpc('concluir_conteudo', { p_conteudo: id })); };
const atribuir = (alunos: Pessoa[], cursos: number[], trilhas: number[] = [], prazo: string | null = null) => adm.c.rpc('atribuir', { p_alunos: alunos.map((a) => a.id), p_cursos: cursos, p_trilhas: trilhas, p_prazo: prazo });
const enviar = (p: Pessoa, c: number, respostas: object, versao = 1) => p.c.rpc('enviar_avaliacao', { p_curso: c, p_versao: versao, p_respostas: respostas });
const atrasar = async (p: Pessoa) => ok(await servico.from('atribuicoes').update({ prazo: dia(-1) }).eq('aluno_id', p.id).select('id'));
beforeAll(async () => { adm = await administrador(); });

describe('curso e conteúdo', () => {
  it('só publica com conteúdo, e o último de um publicado não sai', async () => {
    const c = await curso(adm, { paginas: 0, publicar: false });
    expect(await codigo(c.situacao('publicado'))).toBe('FA422');
    const d = await curso(adm);
    expect(await codigo(adm.c.rpc('excluir_conteudo', { p_id: d.paginas[0] }))).toBe('FA422');
    expect(await codigo(adm.c.rpc('excluir_curso', { p_id: c.id }))).toBeNull();
  });
  it('reordena, e recusa lista que mudou ou versão velha', async () => {
    const c = await curso(adm, { paginas: 3 });
    const [a, b, d] = c.paginas as [number, number, number];
    expect(await codigo(adm.c.rpc('ordenar_conteudos', { p_curso: c.id, p_ids: [d, a, b] }))).toBeNull();
    expect((ok(await adm.c.from('conteudos').select('id').eq('curso_id', c.id).order('ordem')) as { id: number }[]).map((x) => x.id)).toEqual([d, a, b]);
    expect(await codigo(adm.c.rpc('ordenar_conteudos', { p_curso: c.id, p_ids: [d, a] }))).toBe('FA409');
    ok(await adm.c.rpc('salvar_conteudo', { p_curso: c.id, p_id: a, p_titulo: 'x', p_blocos: [], p_versao: 1 }));
    expect(await codigo(adm.c.rpc('salvar_conteudo', { p_curso: c.id, p_id: a, p_titulo: 'y', p_blocos: [], p_versao: 1 }))).toBe('FA409');
  });
  it('categoria tem dois níveis, e excluir só desfaz o vínculo', async () => {
    const nova = async (nome: string, pai: number | null = null) => ok(await adm.c.rpc('salvar_categoria', { p_id: null, p_nome: nome + randomUUID(), p_pai: pai })) as number;
    const pai = await nova('Pai'); const filha = await nova('Filha', pai);
    expect(await codigo(adm.c.rpc('salvar_categoria', { p_id: null, p_nome: 'Neta', p_pai: filha }))).toBe('FA422');
    const c = await curso(adm);
    ok(await adm.c.rpc('salvar_curso', { p_id: c.id, p_titulo: c.titulo, p_descricao: '', p_carga: 1, p_situacao: 'publicado', p_categorias: [filha], p_produtores: [] }));
    expect(ok(await adm.c.rpc('rel_cursos', { f: { categoria: String(pai) } }))).toHaveLength(1);
    expect(await codigo(adm.c.rpc('excluir_categoria', { p_id: pai }))).toBeNull();
    expect(ok(await adm.c.from('cursos').select('id').eq('id', c.id))).toHaveLength(1);
    expect(ok(await adm.c.from('curso_categorias').select('*').eq('curso_id', c.id))).toEqual([]);
  });
});

describe('progresso', () => {
  it('avança, conclui e não desfaz a conclusão quando o curso muda', async () => {
    const p = await aluno(); const c = await curso(adm, { paginas: 2 });
    expect(await item(p, 'curso', c.id)).toMatchObject({ matriculado: false, situacao: null });
    await matricular(p, c.id);
    expect(await item(p, 'curso', c.id)).toMatchObject({ situacao: 'nao_iniciado', percentual: 0, propria: true, atribuida: false });
    await concluir(p, c.paginas[0]!);
    expect(await item(p, 'curso', c.id)).toMatchObject({ situacao: 'em_andamento', percentual: 50 });
    await concluir(p, c.paginas[1]!);
    expect(await item(p, 'curso', c.id)).toMatchObject({ situacao: 'concluido', percentual: 100 });
    ok(await adm.c.rpc('salvar_conteudo', { p_curso: c.id, p_id: null, p_titulo: 'Nova', p_blocos: [], p_versao: null }));
    ok(await avaliacao(adm, c.id, [questao('unica', [0]).q]));
    expect(await item(p, 'curso', c.id)).toMatchObject({ situacao: 'concluido', percentual: 100 });
    expect(ok(await p.c.from('certificados').select('id'))).toEqual([]);
  });
  it('excluir a única página que faltava conclui quem já fez o resto', async () => {
    const p = await aluno(); const c = await curso(adm, { paginas: 2 });
    await matricular(p, c.id); await concluir(p, c.paginas[0]!);
    expect(await codigo(adm.c.rpc('excluir_conteudo', { p_id: c.paginas[1] }))).toBeNull();
    expect(await item(p, 'curso', c.id)).toMatchObject({ situacao: 'concluido' });
  });
  it('curso inativo some para quem é novo e segue para quem já está', async () => {
    const [p, novo] = [await aluno(), await aluno()]; const c = await curso(adm);
    await matricular(p, c.id); ok({ data: 1, error: (await c.situacao('inativo')).error });
    expect(await item(novo, 'curso', c.id)).toBeUndefined();
    expect(await codigo(novo.c.rpc('matricular', { p_curso: c.id, p_trilha: null }))).toBe('FA404');
    await concluir(p, c.paginas[0]!);
    expect(await item(p, 'curso', c.id)).toMatchObject({ situacao: 'concluido' });
  });
});

describe('trilha', () => {
  it('matricula em todos, aproveita o que já foi concluído e conclui no último', async () => {
    const p = await aluno(); const [a, b] = [await curso(adm), await curso(adm)];
    await matricular(p, a.id); await concluir(p, a.paginas[0]!);
    const t = await trilha(adm, [a.id, b.id]); await matricular(p, null, t);
    expect(await item(p, 'trilha', t)).toMatchObject({ percentual: 50, situacao: 'em_andamento' });
    expect(await item(p, 'curso', b.id)).toMatchObject({ matriculado: true });
    await concluir(p, b.paginas[0]!);
    expect(await item(p, 'trilha', t)).toMatchObject({ percentual: 100, situacao: 'concluido' });
    const d = await curso(adm); await trilha(adm, [a.id, b.id, d.id], t);
    expect(await item(p, 'trilha', t)).toMatchObject({ situacao: 'concluido' });
    expect(await item(p, 'curso', d.id)).toMatchObject({ matriculado: false });
  });
  it('trilha só com cursos já concluídos conclui na matrícula', async () => {
    const p = await aluno(); const a = await curso(adm); await matricular(p, a.id); await concluir(p, a.paginas[0]!);
    const t = await trilha(adm, [a.id]); await matricular(p, null, t);
    expect(await item(p, 'trilha', t)).toMatchObject({ situacao: 'concluido' });
  });
  it('curso acrescentado matricula; curso inativado deixa de ser exigido', async () => {
    const p = await aluno(); const [a, b, d] = [await curso(adm), await curso(adm), await curso(adm)];
    const t = await trilha(adm, [a.id, b.id]); await matricular(p, null, t); await trilha(adm, [a.id, b.id, d.id], t);
    expect(await item(p, 'curso', d.id)).toMatchObject({ matriculado: true });
    await concluir(p, a.paginas[0]!, b.paginas[0]!);
    expect(await item(p, 'trilha', t)).toMatchObject({ situacao: 'em_andamento' });
    ok({ data: 1, error: (await d.situacao('inativo')).error });
    expect(await item(p, 'trilha', t)).toMatchObject({ situacao: 'concluido' });
  });
  it('inativar o único curso não conclui a trilha de quem não fez nada', async () => {
    const p = await aluno(); const a = await curso(adm); const t = await trilha(adm, [a.id]); await matricular(p, null, t);
    ok({ data: 1, error: (await a.situacao('inativo')).error });
    expect((await item(p, 'trilha', t))?.situacao).not.toBe('concluido');
  });
  it('não publica com curso em rascunho nem vazia', async () => {
    const r = await curso(adm, { publicar: false });
    await expect(trilha(adm, [r.id])).rejects.toMatchObject({ code: 'FA422' }); await expect(trilha(adm, [])).rejects.toMatchObject({ code: 'FA422' });
  });
});

describe('atribuição', () => {
  it('em lote, com atraso, conclusão fora do prazo e histórico', async () => {
    const ps = [await aluno(), await aluno()]; const c = await curso(adm); const t = await trilha(adm, [(await curso(adm)).id]);
    expect(ok(await atribuir(ps, [c.id], [t], dia(0)))).toEqual({ feitas: 4, atualizadas: 0, concluidas: 0 });
    const p = ps[0]!;
    expect(await item(p, 'curso', c.id)).toMatchObject({ atribuida: true, propria: false, situacao: 'nao_iniciado', prazo: dia(0) });
    await atrasar(p);
    expect(await item(p, 'curso', c.id)).toMatchObject({ situacao: 'atrasado' });
    await concluir(p, c.paginas[0]!);
    expect(await item(p, 'curso', c.id)).toMatchObject({ situacao: 'concluido', fora_do_prazo: true });
    const a = ok(await adm.c.from('atribuicoes').select('id').eq('aluno_id', p.id).eq('curso_id', c.id).single()) as { id: number };
    expect(await codigo(adm.c.rpc('alterar_prazo', { p_id: a.id, p_prazo: null }))).toBe('FA422');
    expect(await codigo(adm.c.rpc('cancelar_atribuicao', { p_id: a.id }))).toBe('FA422');
    expect(ok(await atribuir([p], [c.id]))).toEqual({ feitas: 0, atualizadas: 0, concluidas: 1 });
    expect(ok(await adm.c.rpc('rel_prazos', { f: { situacao: 'concluida_fora', aluno: p.id } }))).toHaveLength(1);
  });
  it('cancelar mantém quem se matriculou sozinho; dos outros, guarda o progresso', async () => {
    const [so, dela] = [await aluno(), await aluno()]; const c = await curso(adm, { paginas: 2 });
    await matricular(dela, c.id); ok(await atribuir([so, dela], [c.id])); await concluir(so, c.paginas[0]!);
    for (const a of ok(await adm.c.from('atribuicoes').select('id').eq('curso_id', c.id)) as { id: number }[]) expect(await codigo(adm.c.rpc('cancelar_atribuicao', { p_id: a.id }))).toBeNull();
    expect(await item(dela, 'curso', c.id)).toMatchObject({ matriculado: true, atribuida: false });
    expect(await item(so, 'curso', c.id)).toMatchObject({ matriculado: false });
    expect(await codigo(so.c.rpc('concluir_conteudo', { p_conteudo: c.paginas[1] }))).toBe('FA404');
    await matricular(so, c.id);
    expect(await item(so, 'curso', c.id)).toMatchObject({ percentual: 50 });
  });
  it('cancelar a trilha tira os cursos que só vinham dela', async () => {
    const p = await aluno(); const [a, b] = [await curso(adm), await curso(adm)]; const t = await trilha(adm, [a.id, b.id]);
    await matricular(p, a.id); ok(await atribuir([p], [], [t]));
    const x = ok(await adm.c.from('atribuicoes').select('id').eq('trilha_id', t).single()) as { id: number };
    expect(await codigo(adm.c.rpc('cancelar_atribuicao', { p_id: x.id }))).toBeNull();
    expect([await item(p, 'trilha', t), await item(p, 'curso', a.id), await item(p, 'curso', b.id)].map((i) => i?.matriculado)).toEqual([false, true, false]);
  });
  it('recusa prazo passado, quem não é aluno e curso fora do ar', async () => {
    const p = await aluno(); const c = await curso(adm); const r = await curso(adm, { publicar: false });
    expect([await codigo(atribuir([p], [c.id], [], dia(-1))), await codigo(atribuir([adm], [c.id])), await codigo(atribuir([p], [r.id]))]).toEqual(['FA422', 'FA422', 'FA422']);
  });
});

describe('avaliação', () => {
  it('questão múltipla só pontua com todas as corretas e apenas elas; nota em percentual', async () => {
    const c = await curso(adm); const m = questao('multipla', [0, 2], 3); const u = questao('unica', [1], 1);
    ok(await avaliacao(adm, c.id, [m.q, u.q], 75, 'ilimitado'));
    const p = await aluno(); await matricular(p, c.id);
    expect(await codigo(enviar(p, c.id, {}))).toBe('FA422');
    await concluir(p, c.paginas[0]!);
    expect(await item(p, 'curso', c.id)).toMatchObject({ situacao: 'em_andamento', percentual: 50 });
    for (const [marcas, nota] of [[[0], 25], [[0, 1, 2], 25], [[], 25]] as [number[], number][]) expect(ok(await enviar(p, c.id, { ...m.marcar(...marcas), ...u.marcar(1) }))).toMatchObject({ nota, aprovado: false, restantes: null });
    expect(ok(await enviar(p, c.id, { ...m.marcar(2, 0), ...u.marcar(0) }))).toMatchObject({ nota: 75, aprovado: true, curso_concluido: true, restantes: 0 });
    expect(await codigo(enviar(p, c.id, {}))).toBe('FA422');
    const q = ok(await adm.c.rpc('rel_questoes', { f: { curso: String(c.id) } })) as { questao: string; erros: number; respostas: number }[];
    expect(q[0]).toMatchObject({ questao: m.q.id, erros: 3, respostas: 4 });
  });
  it('nota não é arredondada para aprovar', async () => {
    const c = await curso(adm); const qs = [1, 2, 3].map(() => questao('unica', [0])); ok(await avaliacao(adm, c.id, qs.map((q) => q.q), 66.67, '1'));
    const p = await aluno(); await matricular(p, c.id); await concluir(p, c.paginas[0]!);
    expect(ok(await enviar(p, c.id, { ...qs[0]!.marcar(0), ...qs[1]!.marcar(0) }))).toMatchObject({ aprovado: false });
  });
  it('bloqueia no limite, mesmo em corrida, e o extra vale exatamente o concedido', async () => {
    const c = await curso(adm); const u = questao('unica', [0]); ok(await avaliacao(adm, c.id, [u.q], 100, '2'));
    const p = await aluno(); await matricular(p, c.id); await concluir(p, c.paginas[0]!);
    const errada = () => enviar(p, c.id, u.marcar(1));
    const r = await Promise.all([1, 2, 3, 4, 5].map(() => codigo(errada())));
    expect(r.filter((x) => x === null)).toHaveLength(2);
    expect(ok(await p.c.rpc('minha_avaliacao', { p_curso: c.id }))).toMatchObject({ bloqueado: true, restantes: 0 });
    const [b] = ok(await adm.c.rpc('rel_bloqueados', { f: { curso: String(c.id) } })) as { matricula_id: number }[];
    expect(await codigo(adm.c.rpc('conceder_tentativas', { p_matricula: b!.matricula_id, p_quantidade: 1 }))).toBeNull();
    expect(await codigo(adm.c.rpc('conceder_tentativas', { p_matricula: b!.matricula_id, p_quantidade: 1 }))).toBe('FA422');
    expect(await codigo(errada())).toBeNull(); expect(await codigo(errada())).toBe('FA422');
    expect(ok(await adm.c.from('tentativas_extras').select('quantidade, concedida_por').eq('matricula_id', b!.matricula_id))).toEqual([{ quantidade: 1, concedida_por: adm.id }]);
  });
  it('sem nota mínima, enviar já cumpre, uma vez só', async () => {
    const c = await curso(adm); const u = questao('unica', [0]); ok(await avaliacao(adm, c.id, [u.q]));
    const p = await aluno(); await matricular(p, c.id); await concluir(p, c.paginas[0]!);
    expect(ok(await enviar(p, c.id, u.marcar(3)))).toMatchObject({ nota: 0, aprovado: null, curso_concluido: true });
    expect(await codigo(enviar(p, c.id, u.marcar(0)))).toBe('FA422');
  });
  it('editar recusa envio da versão velha e não muda tentativa antiga', async () => {
    const c = await curso(adm); const u = questao('unica', [0]); ok(await avaliacao(adm, c.id, [u.q], 100, 'ilimitado'));
    const p = await aluno(); await matricular(p, c.id); await concluir(p, c.paginas[0]!); ok(await enviar(p, c.id, u.marcar(1)));
    const antes = ok(await adm.c.from('tentativas').select('*').eq('curso_id', c.id)); const v = questao('unica', [1]);
    expect(ok(await avaliacao(adm, c.id, [v.q], 10, 'ilimitado', 1))).toBe(2);
    expect(await codigo(enviar(p, c.id, v.marcar(1), 1))).toBe('FA409');
    expect(ok(await adm.c.from('tentativas').select('*').eq('curso_id', c.id))).toEqual(antes);
    for (const t of ['tentativas', 'tentativas_extras', 'certificados']) expect((await servico.from(t).update(t === 'tentativas' ? { nota: 100 } : t === 'certificados' ? { aluno_nome: 'x' } : { quantidade: 9 }).not('id', 'is', null)).error?.code, t).toBe('FA422');
  });
  it('valida a montagem', async () => {
    const c = await curso(adm); const u = questao('unica', [0]).q;
    for (const [qs, min, lim] of [[[], null, null], [[questao('unica', []).q], null, null], [[questao('unica', [0, 1]).q], null, null], [[questao('multipla', [0]).q], null, null], [[questao('unica', [0], 0).q], null, null], [[questao('unica', [0], 1, 1).q], null, null], [[u, u], null, null], [[u], 70, null], [[u], 70, '0'], [[u], 70, 'x']] as [unknown[], number | null, string | null][]) expect(await codigo(avaliacao(adm, c.id, qs, min, lim)), JSON.stringify([min, lim])).toBe('FA422');
  });
});

describe('certificado e relatórios', () => {
  it('emite um só, imutável, e a validação mostra só três campos', async () => {
    const c = await curso(adm); const u = questao('unica', [0]); ok(await avaliacao(adm, c.id, [u.q], 50, '3'));
    const p = await aluno(); await matricular(p, c.id); await concluir(p, c.paginas[0]!);
    const r = ok(await enviar(p, c.id, u.marcar(0))) as { certificado: string };
    const [x] = ok(await p.c.from('certificados').select('*')) as { id: string; codigo: string }[];
    expect(x!.id).toBe(r.certificado);
    ok({ data: 1, error: (await adm.c.rpc('salvar_usuario', { p_id: p.id, p_nome: 'Outro Nome', p_perfis: ['aluno'], p_ativo: false })).error });
    ok({ data: 1, error: (await adm.c.rpc('salvar_layout', { p_curso: c.id, p_dados: { titulo: 'Outro' } })).error });
    expect(ok(await adm.c.from('certificados').select('*').eq('id', x!.id).single())).toEqual(x);
    const v = ok(await servico.rpc('validar_certificado', { p_codigo: x!.codigo })) as object[];
    expect(v).toHaveLength(1); expect(Object.keys(v[0]!).sort()).toEqual(['aluno', 'curso', 'data']); expect(v[0]).toMatchObject({ aluno: 'Aluno', curso: c.titulo });
  });
  it('números batem com o que aconteceu', async () => {
    const c = await curso(adm); const u = questao('unica', [0]); ok(await avaliacao(adm, c.id, [u.q], 50, '1'));
    const ps = [await aluno(), await aluno(), await aluno(), await aluno()]; ok(await atribuir(ps, [c.id], [], dia(5)));
    await concluir(ps[0]!, c.paginas[0]!); ok(await enviar(ps[0]!, c.id, u.marcar(0)));
    await concluir(ps[1]!, c.paginas[0]!); ok(await enviar(ps[1]!, c.id, u.marcar(1)));
    await atrasar(ps[2]!);
    const f = { curso: String(c.id) };
    expect(ok(await adm.c.rpc('rel_cursos', { f }))).toMatchObject([{ matriculados: 4, concluidos: 1, em_andamento: 1, atrasados: 1, nao_iniciados: 1, nota_media: 50, aprovacao: 50 }]);
    expect(ok(await adm.c.rpc('rel_avaliacoes', { f }))).toMatchObject([{ tentativas: 2, alunos: 2, bloqueados: 1, aprovacao: 50, menor_nota: 0, maior_nota: 100 }]);
    expect(ok(await adm.c.rpc('visao_geral', { f }))).toMatchObject({ matriculas: 4, conclusoes: 1, taxa_conclusao: 25, taxa_aprovacao: 50, certificados: 1 });
    expect(ok(await adm.c.rpc('rel_alunos', { f: { ...f, situacao: 'atrasado' } }))).toMatchObject([{ id: ps[2]!.id, atrasados: 1 }]);
    expect(ok(await adm.c.rpc('rel_matriculas', { f: { ...f, inicio: dia(1) } }))).toEqual([]);
    expect(ok(await adm.c.rpc('rel_prazos', { f: { ...f, situacao: 'a_vencer' } }))).toHaveLength(2);
    const t = await trilha(adm, [c.id]); ok(await atribuir([ps[0]!, ps[3]!], [], [t]));
    expect(ok(await adm.c.rpc('rel_trilhas', { f: { trilha: String(t) } }))).toMatchObject([{ matriculados: 2, concluidos: 1, progresso_medio: 50 }]);
  });
});
