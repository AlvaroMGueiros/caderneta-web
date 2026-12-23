import { conflito, formataTel } from '../regras';
import { Falha, pede } from './api';
import type { Base, Cliente, Gasto, Hora, Pagamento, Profissional, Servico, Status } from './tipos';

export type Novo<T> = Omit<T, 'id'> & { id?: string };
export type PedidoHora = Pick<Hora, 'clienteId' | 'servicoId' | 'profId' | 'dia' | 'ini'> & { id?: string; peloLink?: boolean };
export type Negocio = Partial<Pick<Base, 'negocio' | 'abre' | 'fecha' | 'meta'>>;

/** Onde os dados moram. Cada gravação devolve o que ficou salvo, e recusa com uma Falha. */
export interface Casa {
  hora(p: PedidoHora, b: Base): Promise<Hora>;
  status(id: string, status: Status, pag: Pagamento | undefined, b: Base): Promise<Hora>;
  cliente(c: Novo<Cliente>): Promise<Cliente>;
  servico(s: Novo<Servico>): Promise<Servico>;
  prof(p: Novo<Profissional>): Promise<Profissional>;
  gasto(g: Omit<Gasto, 'id'>): Promise<Gasto>;
  negocio(n: Negocio): Promise<unknown>;
  apaga(o: 'horas' | 'clientes' | 'gastos', id: string): Promise<unknown>;
}

/* ---------- no servidor ---------- */

const salva = <T,>(rota: string, id: string | undefined, d: object) => pede<T>(id ? 'PUT' : 'POST', id ? `${rota}/${id}` : rota, d);
/** O servidor guarda o telefone só com números. */
const comTel = (c: Cliente): Cliente => ({ ...c, tel: formataTel(c.tel) });

export const noServidor: Casa = {
  hora: ({ id, clienteId, servicoId, profId, dia, ini }) => salva('/horas', id, { clienteId, servicoId, profId, dia, ini }),
  status: (id, status, pag) => pede('PUT', `/horas/${id}/status`, { status, pag }),
  cliente: async ({ id, nome, tel, nota, extra }) => comTel(await salva<Cliente>('/clientes', id, { nome, tel, nota, extra })),
  servico: ({ id, nome, min, preco }) => salva('/servicos', id, { nome, min, preco }),
  prof: ({ id, nome, papel, comissao, dias }) => salva('/profissionais', id, { nome, papel, comissao, dias }),
  gasto: ({ dia, desc, valor }) => pede('POST', '/gastos', { dia, desc, valor }),
  negocio: ({ negocio, ...d }) => pede('PATCH', '/negocio', { nome: negocio, ...d }),
  apaga: (o, id) => pede('DELETE', `/${o}/${id}`),
};

export async function baseDoServidor(): Promise<Base> {
  const { hoje, ...b } = await pede<Omit<Base, 'criado' | 'mexido'> & { hoje: string }>('GET', '/base');
  return { ...b, clientes: b.clientes.map(comTel), criado: hoje, mexido: true };
}

/* ---------- no navegador, com dados de exemplo ---------- */

const novoId = (p: string) => p + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
const comId = <T,>(p: string) => async (x: Novo<T>) => ({ ...x, id: x.id ?? novoId(p) }) as T;

export const noNavegador: Casa = {
  async hora({ id, ...p }, b) {
    const antes = b.horas.find(h => h.id === id);
    const s = b.servicos.find(x => x.id === p.servicoId);
    if (!s) throw new Falha('Escolha o que vai ser feito.', 400);
    // o combinado só muda se mudar o serviço
    const { min, preco } = antes?.servicoId === s.id ? antes : s;
    if (conflito(b.horas, p.profId, p.dia, p.ini, min, id)) throw new Falha('Esse horário acabou de ser ocupado. Escolha outro.', 409);
    return { ...antes, ...p, id: id ?? novoId('h'), min, preco, status: antes?.dia === p.dia ? antes.status : 'marcado' };
  },
  async status(id, status, pag, b) {
    const h = b.horas.find(x => x.id === id);
    if (!h) throw new Falha('Esse horário não existe mais.', 404);
    return { ...h, status, pag: status === 'feito' ? (pag ?? 'Pix') : undefined };
  },
  cliente: comId<Cliente>('c'),
  servico: comId<Servico>('s'),
  prof: comId<Profissional>('p'),
  gasto: comId<Gasto>('g'),
  negocio: async () => {},
  apaga: async () => {},
};
