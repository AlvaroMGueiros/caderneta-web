/** Erro com um texto que pode ir pra tela. Código 0 quer dizer que o servidor não respondeu. */
export class Falha extends Error {
  constructor(texto: string, readonly codigo = 0) { super(texto); }
}
export const textoDaFalha = (e: unknown) => (e instanceof Falha ? e.message : 'Algo falhou aqui. Tente de novo.');

const SEM_SERVIDOR = 'Não consegui falar com o servidor. Confira a internet e tente de novo.';

export async function pede<T = void>(metodo: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE', rota: string, corpo?: unknown): Promise<T> {
  let r: Response;
  let dados: unknown;
  try {
    r = await fetch(`/api${rota}`, {
      method: metodo, signal: AbortSignal.timeout(20_000),
      ...(corpo === undefined ? {} : { headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(corpo) }),
    });
    const texto = await r.text();
    dados = texto ? JSON.parse(texto) : undefined;
  } catch {
    // sem rede, demora demais ou uma página de erro no lugar do servidor
    throw new Falha(SEM_SERVIDOR);
  }
  if (!r.ok) {
    const erro = (dados as { erro?: string } | undefined)?.erro;
    throw erro ? new Falha(erro, r.status) : new Falha(SEM_SERVIDOR);
  }
  return dados as T;
}
