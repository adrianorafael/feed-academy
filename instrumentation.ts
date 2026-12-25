import type { Instrumentation } from 'next';

/** Erro de página ou de rota que ninguém tratou: só código e rota, nunca a mensagem. */
export const onRequestError: Instrumentation.onRequestError = async (erro, _pedido, contexto) => {
  const { codigoDoErro, registro } = await import('@/lib/registro');
  registro.erro('requisicao_falhou', { codigo: codigoDoErro(erro), rota: contexto.routePath, tipo: contexto.routeType });
};
