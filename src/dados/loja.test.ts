import { beforeEach, describe, expect, it, vi } from 'vitest';
import { somaDias, hoje } from '../regras';

/** Um navegador mínimo e um servidor de mentira: cada rota devolve o que o teste mandar. */
const guarda = () => { const m = new Map<string, string>(); return { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => { m.set(k, v); }, removeItem: (k: string) => { m.delete(k); } }; };
type Resposta = [codigo: number, corpo?: unknown] | 'caiu' | 'html';
let rotas: Record<string, Resposta>;
let chamadas: { rota: string; corpo?: unknown }[];

const baseDoServidor = () => ({
  negocio: 'Barbearia', ramo: 'barbearia', link: 'barbearia', abre: 480, fecha: 1140, hoje: hoje(),
  servicos: [{ id: 's1', nome: 'Corte', min: 30, preco: 40 }], profs: [{ id: 'p1', nome: 'Ana', papel: '', comissao: 0.4, dias: [0, 1, 2, 3, 4, 5, 6] }],
  clientes: [{ id: 'c1', nome: 'Bia Souza', tel: '87900001111', nota: '' }], gastos: [],
  horas: [{ id: 'h1', clienteId: 'c1', servicoId: 's1', profId: 'p1', dia: hoje(), ini: 600, min: 30, preco: 40, status: 'marcado' }],
});

async function abre() {
  vi.resetModules();
  const loja = await import('./loja');
  loja.acoes.abrir();
  await vi.advanceTimersByTimeAsync(1);
  return loja;
}

beforeEach(() => {
  vi.useFakeTimers();
  chamadas = [];
  rotas = { 'GET /base': [200, baseDoServidor()] };
  vi.stubGlobal('localStorage', guarda());
  vi.stubGlobal('sessionStorage', guarda());
  vi.stubGlobal('document', { hidden: false, addEventListener: () => {} });
  vi.stubGlobal('fetch', async (url: string, o: RequestInit) => {
    const rota = `${o.method} ${url.replace('/api', '')}`;
    chamadas.push({ rota, corpo: o.body && JSON.parse(String(o.body)) });
    const r = rotas[rota];
    if (!r || r === 'caiu') throw new TypeError('rede');
    if (r === 'html') return new Response('<!doctype html>', { status: 200 });
    return new Response(r[1] === undefined ? null : JSON.stringify(r[1]), { status: r[0] });
  });
  return () => vi.useRealTimers();
});

describe('conta no servidor', () => {
  it('abre com os dados da conta e formata o telefone', async () => {
    const { lerBase } = await abre();
    expect(lerBase()).toMatchObject({ negocio: 'Barbearia', link: 'barbearia' });
    expect(lerBase()!.clientes[0].tel).toBe('(87) 90000-1111');
  });
  it('sem sessão não há dados na tela', async () => {
    rotas['GET /base'] = [401, { erro: 'Entre na sua conta.' }];
    expect((await abre()).lerBase()).toBeUndefined();
  });
  it('página de erro no lugar do servidor vira falta de conexão', async () => {
    rotas['POST /entrar'] = 'html';
    const { acoes } = await abre();
    await expect(acoes.entrar('a@b.test', 'qualquer')).rejects.toThrow('Não consegui falar com o servidor');
  });
  it('recusa do servidor não muda a tela e chega com o texto dele', async () => {
    const { acoes, lerBase } = await abre();
    rotas['POST /horas'] = [409, { erro: 'Esse horário acabou de ser ocupado.' }];
    await expect(acoes.salvarHora({ clienteId: 'c1', servicoId: 's1', profId: 'p1', dia: hoje(), ini: 600 })).rejects.toThrow('acabou de ser ocupado');
    expect(lerBase()!.horas).toHaveLength(1);
  });
  it('desfazer uma conclusão grava a situação de antes', async () => {
    const { acoes, lerBase } = await abre();
    const h = baseDoServidor().horas[0];
    rotas['PUT /horas/h1/status'] = [200, { ...h, status: 'feito', pag: 'Pix', comissao: 0.4 }];
    await acoes.status('h1', 'feito', 'Pix');
    expect(lerBase()!.horas[0].status).toBe('feito');
    rotas['PUT /horas/h1/status'] = [200, h];
    acoes.desfazer();
    await vi.advanceTimersByTimeAsync(1);
    expect(chamadas.at(-1)).toEqual({ rota: 'PUT /horas/h1/status', corpo: { status: 'marcado' } });
    expect(lerBase()!.horas[0].status).toBe('marcado');
  });
  it('resposta que saiu antes de uma gravação não apaga o que foi gravado', async () => {
    const { acoes, lerBase } = await abre();
    const velha = acoes.atualizar();
    rotas['POST /gastos'] = [201, { id: 'g1', dia: hoje(), desc: 'Luz', valor: 90 }];
    await acoes.salvarGasto({ dia: hoje(), desc: 'Luz', valor: 90 });
    await velha;
    expect(lerBase()!.gastos).toHaveLength(1);
  });
  it('sessão vencida no meio do uso tira os dados da tela', async () => {
    const { acoes, lerBase } = await abre();
    rotas['DELETE /gastos/g1'] = [401, { erro: 'Entre na sua conta.' }];
    await expect(acoes.tirarGasto('g1')).rejects.toThrow();
    expect(lerBase()).toBeUndefined();
  });
});

describe('exemplo no navegador', () => {
  it('nunca chama o servidor pra gravar e segue as mesmas regras', async () => {
    rotas = { 'GET /base': [401, { erro: 'Entre na sua conta.' }] };
    const { acoes, lerBase } = await abre();
    acoes.verExemplo('barbearia');
    const n = chamadas.length;
    const h = lerBase()!.horas.find(x => x.status === 'marcado' && x.dia > hoje())!;
    await expect(acoes.salvarHora({ ...h, id: undefined })).rejects.toThrow('ocupado');
    // mudou só o preço do serviço: o combinado fica
    const s = lerBase()!.servicos.find(x => x.id === h.servicoId)!;
    await acoes.salvarServico({ ...s, preco: 999 });
    expect((await acoes.salvarHora({ ...h, dia: somaDias(h.dia, 60) })).preco).toBe(h.preco);
    expect(chamadas).toHaveLength(n);
  });
});
