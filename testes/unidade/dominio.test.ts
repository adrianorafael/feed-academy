import { randomUUID } from 'node:crypto';
import { describe, expect, it } from 'vitest';
import { caminhoSeguro } from '@/lib/caminho';
import { gerarCertificado } from '@/lib/certificado/gerar';
import { tipoPelosBytes } from '@/lib/dominio/arquivo';
import { problemaDaQuestao, semGabarito, type Questao } from '@/lib/dominio/avaliacao';
import { enderecoDoVideo, lerBlocos, lerVideo, linkSeguro } from '@/lib/dominio/blocos';
import { Dia, numeroDe, Senha } from '@/lib/dominio/campos';
import { filtrar, lerFiltros, ordenar, type Item } from '@/lib/dominio/catalogo';
import { camposDesconhecidos, Layout, lerCodigo, mostrarCodigo, preencher } from '@/lib/dominio/certificado';
import { celula, linhaCsv } from '@/lib/dominio/csv';
import { filtrosDe, relatorioDe, RELATORIOS, valorDe } from '@/lib/dominio/relatorios';
import { nota, momentoDaPlanilha } from '@/lib/formatos';
import { montarCsp } from '@/lib/seguranca/csp';
import { emPartes } from '@/lib/partes';
import { chaveDoIp, ipDoCliente } from '@/lib/seguranca/ip';

describe('segurança', () => {
  it('a volta depois de entrar nunca sai do site', () => {
    for (const v of ['//mal.example', '/\\mal.example', 'https://mal.example', '/a\nb', '/entrar', '/..//mal.example', 7, null]) expect(caminhoSeguro(v)).toBe('/');
    expect(caminhoSeguro('/cursos/1?x=2')).toBe('/cursos/1?x=2');
  });
  it('CSP sem script nem estilo inline, com vídeo só do Stream', () => {
    const c = montarCsp('abc', 'https://projeto.example/rest');
    expect(c).not.toContain('unsafe'); expect(c).toContain("'nonce-abc'"); expect(c).toContain('frame-src https://*.cloudflarestream.com;'); expect(c).toContain("connect-src 'self' https://projeto.example;");
  });
  it('IP: ignora o que o cliente inventa e junta IPv6 por /64', () => {
    const h = (v: string) => ({ get: (n: string) => (n === 'x-forwarded-for' ? v : null) });
    expect(ipDoCliente(h('1.1.1.1, 203.0.113.7'), null)).toBe('203.0.113.7'); expect(ipDoCliente(h('lixo'), null)).toBeNull();
    expect(chaveDoIp('2001:db8:0:1::5')).toBe(chaveDoIp('2001:db8:0:1:ffff::9')); expect(chaveDoIp('::ffff:203.0.113.7')).toBe('203.0.113.7');
  });
  it('arquivo é reconhecido pelos bytes', () => {
    expect(tipoPelosBytes(new TextEncoder().encode('%PDF-1.7'))).toBe('application/pdf'); expect(tipoPelosBytes(new TextEncoder().encode('<svg onload=x>'))).toBeNull(); expect(tipoPelosBytes(new Uint8Array())).toBeNull();
  });
  it('CSV não vira fórmula na planilha', () => {
    expect(celula('=HYPERLINK("x")')).toBe('"\'=HYPERLINK(""x"")"'); expect(celula('@a')).toBe("'@a"); expect(linhaCsv(['a;b', 7.5, true, null])).toBe('"a;b";7,5;Sim;\r\n');
  });
});
describe('conteúdo', () => {
  const texto = (doc: unknown) => ({ id: randomUUID(), tipo: 'texto', doc });
  it('link só http, https, e-mail ou deste site', () => {
    for (const v of ['javascript:alert(1)', 'data:text/html,x', '//mal.example', '/\\mal.example', ' ']) expect(linkSeguro(v)).toBe(false);
    for (const v of ['https://a.example', 'mailto:a@example.com', '/cursos/1']) expect(linkSeguro(v)).toBe(true);
  });
  it('bloco com nó, marca ou link proibido não entra', () => {
    const p = (marks: unknown) => texto({ type: 'doc', content: [{ type: 'paragraph', content: [{ type: 'text', text: 'x', marks }] }] });
    expect(lerBlocos([p([{ type: 'bold' }])])).toHaveLength(1);
    expect(lerBlocos([p([{ type: 'link', attrs: { href: 'javascript:x' } }])])).toEqual([]);
    expect(lerBlocos([texto({ type: 'doc', content: [{ type: 'iframe' }] })])).toEqual([]); expect(lerBlocos('x')).toEqual([]);
  });
  it('lê vídeo do Stream de qualquer forma colada e recusa outro site', () => {
    const v = '5d5bc37ffcf54c9b82e996823bffbb81';
    expect(lerVideo(v)).toEqual({ conta: null, video: v });
    expect(lerVideo(`<iframe src="https://customer-abc.cloudflarestream.com/${v}/iframe"></iframe>`)).toEqual({ conta: 'customer-abc', video: v });
    for (const x of [`https://mal.example/${v}`, `https://customer-abc.cloudflarestream.com.mal.example/${v}`, 'https://youtu.be/x', '']) expect(lerVideo(x)).toBeNull();
    expect(enderecoDoVideo({ conta: 'customer-abc', video: v })).toBe(`https://customer-abc.cloudflarestream.com/${v}/iframe`);
  });
});
describe('avaliação', () => {
  const q = (tipo: Questao['tipo'], ...c: boolean[]): Questao => ({ id: 'q', enunciado: 'E', tipo, pontos: 1, alternativas: c.map((correta, i) => ({ id: String(i), texto: 't', correta })) });
  it('aponta a questão incompleta', () => {
    expect(problemaDaQuestao(q('unica', true, false))).toBeNull(); expect(problemaDaQuestao(q('multipla', true, true, false))).toBeNull();
    for (const x of [q('unica', false, false), q('unica', true, true), q('unica', true), q('multipla', true, false), { ...q('unica', true, false), pontos: NaN }, { ...q('unica', true, false), enunciado: ' ' }]) expect(problemaDaQuestao(x)).toBeTruthy();
  });
  it('a questão aberta não leva o gabarito', () => expect(JSON.stringify(semGabarito(q('unica', true, false)))).not.toContain('correta'));
  it('nota não arredonda para cima do mínimo', () => { expect(nota(69.99)).toBe('69,9%'); expect(nota(70)).toBe('70%'); });
});
describe('catálogo', () => {
  const i = (id: number, o: Partial<Item>): Item => ({ tipo: 'curso', id, titulo: `T${id}`, descricao: '', capa_id: null, carga_horaria: 1, categorias: [], disponivel: true, matriculado: false, propria: false, atribuida: false, prazo: null, situacao: null, percentual: 0, iniciada_em: null, concluida_em: null, fora_do_prazo: null, cursos: null, ...o });
  const categorias = [{ id: 1, nome: 'A', pai_id: null }, { id: 2, nome: 'B', pai_id: 1 }];
  const itens = [i(1, { titulo: 'Gestão', categorias: [2], matriculado: true, situacao: 'concluido' }), i(2, { tipo: 'trilha', atribuida: true, matriculado: true, situacao: 'atrasado' }), i(3, { categorias: [1] })];
  const ids = (f: object) => filtrar(itens, lerFiltros(f), categorias).map((x) => x.id);
  it('filtros combinam', () => {
    expect(ids({ busca: 'gestao' })).toEqual([1]); expect(ids({ categoria: '1' })).toEqual([1, 3]); expect(ids({ categoria: '1', subcategoria: '2' })).toEqual([1]);
    expect(ids({ matriculados: '1', ocultar: '1' })).toEqual([2]); expect(ids({ tipo: 'trilha', atribuidos: '1' })).toEqual([2]); expect(ids({ tipo: 'xx', categoria: '-1' })).toEqual([1, 2, 3]);
  });
  it('atrasado primeiro, concluído por último', () => expect(ordenar(itens).map((x) => x.id)).toEqual([2, 3, 1]));
});
describe('certificado', () => {
  const d = { aluno: 'Łukasz Conceição', curso: 'Curso', carga_horaria: '2 horas', data: '25/12/2026', codigo: 'x' };
  it('preenche só os campos conhecidos', () => { expect(preencher('{{aluno}} {{ curso }} {{senha}}', d)).toBe('Łukasz Conceição Curso {{senha}}'); expect(camposDesconhecidos('{{aluno}} {{senha}}')).toEqual(['senha']); });
  it('código vai e volta', () => { const c = randomUUID().replaceAll('-', ''); expect(lerCodigo(mostrarCodigo(c))).toBe(c); expect(lerCodigo('curto')).toBeNull(); });
  it('gera PDF mesmo com letra fora da fonte e texto comprido', async () => {
    const l = Layout.parse({ titulo: 'Certificado', texto: '{{aluno}} '.repeat(60), rodape: '', assinante: '', cargo: '', cor_texto: '#1f2430', cor_destaque: '#14213d', fundo: null, logo: null, assinatura: null });
    const b = await gerarCertificado(l, { ...d, aluno: '李 😀 Ana', codigo: randomUUID().replaceAll('-', '') }, 1);
    expect(new TextDecoder().decode(b.slice(0, 5))).toBe('%PDF-');
  });
});
describe('relatórios', () => {
  it('só aceita filtro válido e do próprio relatório', () => {
    expect(filtrosDe(RELATORIOS.cursos, { inicio: '2026-02-30', fim: '2026-01-31', curso: '1 or 1', situacao: 'concluido', x: 'y' })).toEqual({ fim: '2026-01-31', situacao: 'concluido' });
    expect(filtrosDe(RELATORIOS.certificados, { situacao: 'concluido' })).toEqual({}); expect(relatorioDe('constructor')).toBeNull();
  });
  it('todo detalhe aponta para relatório que aceita o filtro', () => { for (const r of Object.values(RELATORIOS)) if ('detalhe' in r) expect(relatorioDe(r.detalhe.tipo)?.filtros).toContain(r.detalhe.filtro); });
  it('resposta em partes chega inteira', async () => { const b = crypto.getRandomValues(new Uint8Array(60_000)); const g = new Uint8Array(600_000).map((_, i) => b[i % b.length]!); expect(new Uint8Array(await new Response(emPartes(g)).arrayBuffer())).toEqual(g); });
  it('CSV leva data e hora que a planilha entende', () => expect(valorDe({ m: '2026-12-25T20:05:00Z' }, { chave: 'm', titulo: '', formato: 'momento' }, momentoDaPlanilha)).toBe('25/12/2026 17:05'));
  it('CSV leva o texto da tela', () => expect(valorDe({ s: 'concluida_fora' }, { chave: 's', titulo: '', formato: 'prazo' }, String)).toMatch(/fora do prazo/i));
});
describe('campos', () => {
  it('data, número e senha', () => { expect(Dia.safeParse('2026-02-30').success).toBe(false); expect(numeroDe('1,5')).toBe(1.5); expect(numeroDe('')).toBeNaN(); expect(Senha.safeParse('curta').success).toBe(false); expect(Senha.safeParse('ã'.repeat(40)).success).toBe(false); });
});
