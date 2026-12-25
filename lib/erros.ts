/** Erros do banco traduzidos para a pessoa. O resto é falha interna, só no registro. */
export type Falha = { code?: string; message?: string } | null;
export class ErroParaAPessoa extends Error {
  constructor(mensagem: string, readonly codigo: string) { super(mensagem); this.name = 'ErroParaAPessoa'; }
}
/** Só a mensagem de FA422, que nós escrevemos, chega à tela como veio. */
export function traduzir(e: NonNullable<Falha>): Error {
  const m = (t: string) => new ErroParaAPessoa(t, e.code ?? '');
  switch (e.code) {
    case '42501': return m('Você não tem permissão para isto.');
    case 'FA404': case 'PGRST116': return m('Não encontramos o que você pediu. Atualize a página.');
    case 'FA409': return m('Outra pessoa gravou enquanto você editava. Copie o que escreveu, atualize a página e tente de novo.');
    case 'FA422': return m(e.message ?? 'Confira os dados.');
    case '23505': return m('Já existe um registro com este nome ou e-mail.');
    case '23503': return m('Este item tem histórico ou está em uso, por isso não pode ser excluído. Desative em vez de excluir.');
    case '23514': case '22001': case '23502': case '22P02': case '22003': return m('Algum campo está fora do tamanho ou do formato aceito. Confira e tente de novo.');
    case '55P03': case '57014': case '40P01': return m('O sistema está ocupado. Tente de novo.');
    default: return Object.assign(new Error('Falha no banco'), { code: e.code });
  }
}
/** Devolve o dado ou lança o erro já traduzido. */
export function ok<T>(r: { data: T; error: Falha }): T {
  if (r.error) throw traduzir(r.error);
  return r.data;
}
