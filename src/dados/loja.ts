import { useSyncExternalStore } from 'react';
import { Falha, pede, textoDaFalha } from './api';
import { baseDoServidor, noNavegador, noServidor, type Casa, type Negocio, type Novo, type PedidoHora } from './casa';
import { gerarExemplo } from './exemplo';
import { RAMOS } from './ramos';
import type { Base, Cliente, Gasto, Hora, Pagamento, Profissional, RamoId, Servico, Status } from './tipos';
import { hoje, primeiroNome, quando, relogio } from '../regras';

/** Guarda o que as telas mostram. Quem lê e grava de verdade é a casa: o servidor ou o exemplo no navegador. */
const EXEMPLO = 'caderneta:1';
const RAMO = 'caderneta:ramo';
const VENDO_EXEMPLO = 'caderneta:exemplo';

/** fora: precisa entrar. semrede: o servidor não respondeu. */
export type Modo = 'abrindo' | 'fora' | 'semrede' | 'conta' | 'exemplo';

interface Estado {
  modo: Modo;
  ramo: RamoId;
  base?: Base;
  /** por que a pessoa voltou pra tela de entrar */
  motivo?: string;
  aviso?: { texto: string; desfaz?: () => Promise<unknown>; n: number };
}

const lembrado = (() => { try { return localStorage.getItem(RAMO); } catch { return null; } })();
let estado: Estado = { modo: 'abrindo', ramo: lembrado && lembrado in RAMOS ? (lembrado as RamoId) : 'clinica' };
let exemplos: Partial<Record<RamoId, Base>> = {};
let nAviso = 0;
const ouvintes = new Set<() => void>();

function troca(novo: Partial<Estado>) {
  estado = { ...estado, ...novo };
  if (novo.base && estado.modo === 'exemplo') {
    exemplos = { ...exemplos, [estado.ramo]: novo.base };
    try {
      localStorage.setItem(EXEMPLO, JSON.stringify({ ramo: estado.ramo, bases: exemplos }));
    } catch {
      estado.aviso = { texto: 'Não consegui salvar neste navegador. O espaço pode ter acabado.', n: ++nAviso };
    }
  }
  ouvintes.forEach(f => f());
}
const avisar = (texto: string, desfaz?: () => Promise<unknown>) => troca({ aviso: { texto, desfaz, n: ++nAviso } });

/* ---------- exemplo ---------- */

function abreExemplo(ramo?: RamoId) {
  try {
    const e = JSON.parse(localStorage.getItem(EXEMPLO) ?? 'null') as { ramo: RamoId; bases: typeof exemplos } | null;
    if (e) {
      exemplos = e.bases;
      ramo ??= e.ramo;
      // exemplo de outro dia, sem nenhuma mudança: gera de novo pra agenda não ficar velha
      for (const r of Object.keys(exemplos) as RamoId[]) if (!exemplos[r]!.mexido && exemplos[r]!.criado !== hoje()) delete exemplos[r];
    }
  } catch { exemplos = {}; /* dado ilegível: começa do zero */ }
  ramo ??= estado.ramo;
  troca({ modo: 'exemplo', ramo, base: exemplos[ramo] ?? gerarExemplo(ramo), motivo: undefined, aviso: undefined });
}

const vendoExemplo = {
  get: () => { try { return sessionStorage.getItem(VENDO_EXEMPLO) === '1'; } catch { return false; } },
  set: (sim: boolean) => { try { if (sim) sessionStorage.setItem(VENDO_EXEMPLO, '1'); else sessionStorage.removeItem(VENDO_EXEMPLO); } catch { /* só perde ao recarregar */ } },
};

/* ---------- conta ---------- */

function mostraConta(base: Base & { ramo?: RamoId }) {
  const ramo = base.ramo ?? estado.ramo;
  try { localStorage.setItem(RAMO, ramo); } catch { /* só a cor da tela de entrar */ }
  troca({ modo: 'conta', ramo, base, motivo: undefined });
}
const sessaoAcabou = () => troca({ modo: 'fora', base: undefined, aviso: undefined, motivo: 'Sua sessão terminou. Entre de novo.' });

async function buscaConta() {
  troca({ modo: 'abrindo' });
  try {
    mostraConta(await baseDoServidor());
  } catch (e) {
    troca({ modo: e instanceof Falha && e.codigo === 401 ? 'fora' : 'semrede', base: undefined });
  }
}

let abriu = false;
let revisao = 0;

/** Traz o que mudou no servidor, como um horário marcado pela página. */
async function atualiza() {
  const antes = estado.base;
  if (estado.modo !== 'conta' || !antes || document.hidden) return;
  const r = revisao;
  try {
    const nova = await baseDoServidor();
    // alguém gravou enquanto a resposta vinha: ela já nasceu velha
    if (r !== revisao || estado.modo !== 'conta') return;
    const tinha = new Set(antes.horas.map(h => h.id));
    const veio = nova.horas.filter(h => h.peloLink && !tinha.has(h.id));
    mostraConta(nova);
    if (veio.length === 1) {
      const nome = nova.clientes.find(c => c.id === veio[0].clienteId)?.nome ?? 'Alguém';
      avisar(`${primeiroNome(nome)} marcou pela página: ${quando(veio[0].dia)}, às ${relogio(veio[0].ini)}`);
    } else if (veio.length) avisar(`${veio.length} horários novos pela página`);
  } catch (e) {
    if (e instanceof Falha && e.codigo === 401) sessaoAcabou();
  }
}

/* ---------- gravações ---------- */

const casa = (): Casa => (estado.modo === 'conta' ? noServidor : noNavegador);

interface Depois<T> {
  texto?: string;
  desfaz?: (r: T) => Promise<unknown>;
}
async function grava<T>(pedido: (c: Casa, b: Base) => Promise<T>, junta: (b: Base, r: T) => Partial<Base>, { texto, desfaz }: Depois<T> = {}): Promise<T> {
  const { base, modo } = estado;
  if (!base) throw new Falha('Entre na sua conta.', 401);
  revisao++;
  try {
    const r = await pedido(casa(), base);
    if (estado.base && estado.modo === modo) {
      troca({ base: { ...estado.base, ...junta(estado.base, r), mexido: true }, ...(texto ? { aviso: { texto, desfaz: desfaz && (() => desfaz(r)), n: ++nAviso } } : {}) });
    }
    return r;
  } catch (e) {
    if (modo === 'conta' && e instanceof Falha) {
      if (e.codigo === 401) sessaoAcabou();
      // outra pessoa mexeu antes: mostra como ficou
      else if (e.codigo === 404 || e.codigo === 409) setTimeout(atualiza);
    }
    throw e;
  } finally {
    revisao++;
  }
}

const poe = <T extends { id: string }>(xs: T[], x: T) => (xs.some(y => y.id === x.id) ? xs.map(y => (y.id === x.id ? x : y)) : [...xs, x]);
const tira = <T extends { id: string }>(xs: T[], id: string) => xs.filter(x => x.id !== id);
const acha = <T extends { id: string }>(xs: T[] | undefined, id?: string) => (id ? xs?.find(x => x.id === id) : undefined);

const poeHora = (p: PedidoHora, d?: Depois<Hora>) => grava((c, b) => c.hora(p, b), (b, h) => ({ horas: poe(b.horas, h) }), d);
const poeStatus = (id: string, s: Status, pag?: Pagamento, d?: Depois<Hora>) => grava((c, b) => c.status(id, s, pag, b), (b, h) => ({ horas: poe(b.horas, h) }), d);
const poeCliente = (x: Novo<Cliente>, d?: Depois<Cliente>) => grava(c => c.cliente(x), (b, r) => ({ clientes: poe(b.clientes, r) }), d);
const poeServico = (x: Novo<Servico>, d?: Depois<Servico>) => grava(c => c.servico(x), (b, r) => ({ servicos: poe(b.servicos, r) }), d);
const poeProf = (x: Novo<Profissional>, d?: Depois<Profissional>) => grava(c => c.prof(x), (b, r) => ({ profs: poe(b.profs, r) }), d);
const poeGasto = (x: Omit<Gasto, 'id'>, d?: Depois<Gasto>) => grava(c => c.gasto(x), (b, r) => ({ gastos: poe(b.gastos, r) }), d);
const poeNegocio = (n: Negocio, d?: Depois<unknown>) => grava(c => c.negocio(n), () => n, d);
const apaga = (o: 'horas' | 'clientes' | 'gastos', id: string, d?: Depois<unknown>) => grava(c => c.apaga(o, id), b => ({ [o]: tira<{ id: string }>(b[o], id) }), d);

const NOME_STATUS: Record<Status, string> = { marcado: 'Voltou pra agenda', chegou: 'Chegada anotada', feito: 'Atendimento concluído', faltou: 'Falta anotada', cancelado: 'Horário cancelado' };

/** Toda gravação devolve uma promessa que falha com um texto pronto pra tela. */
export const acoes = {
  abrir() {
    if (abriu) return;
    abriu = true;
    setInterval(atualiza, 60_000);
    document.addEventListener('visibilitychange', atualiza);
    if (vendoExemplo.get()) abreExemplo(); else void buscaConta();
  },
  tentarDeNovo: buscaConta,
  atualizar: atualiza,
  async entrar(email: string, senha: string) {
    await pede('POST', '/entrar', { email, senha });
    mostraConta(await baseDoServidor());
  },
  async criarConta(d: { negocio: string; ramo: RamoId; email: string; senha: string }) {
    await pede('POST', '/conta', d);
    mostraConta(await baseDoServidor());
  },
  async sair() {
    await pede('POST', '/sair');
    troca({ modo: 'fora', base: undefined, aviso: undefined, motivo: undefined });
  },
  async trocarSenha(atual: string, nova: string) {
    await pede('POST', '/senha', { atual, nova });
    avisar('Senha trocada');
  },

  verExemplo(ramo?: RamoId) { vendoExemplo.set(true); abreExemplo(ramo); },
  sairDoExemplo() { vendoExemplo.set(false); void buscaConta(); },
  ramo: (ramo: RamoId) => troca({ ramo, base: exemplos[ramo] ?? gerarExemplo(ramo), aviso: undefined }),
  recomecar() {
    const antes = estado.base;
    troca({ base: gerarExemplo(estado.ramo) });
    avisar('Exemplo recomeçado', async () => troca({ base: antes }));
  },

  avisar: (texto: string) => avisar(texto),
  fecharAviso: (n: number) => { if (estado.aviso?.n === n) troca({ aviso: undefined }); },
  desfazer() {
    const desfaz = estado.aviso?.desfaz;
    troca({ aviso: undefined });
    if (desfaz) void acoes.tenta(desfaz());
  },
  /** Pra gravações sem formulário aberto: o erro vira aviso. */
  tenta: (p: Promise<unknown>) => p.then(() => {}, e => { if (estado.modo !== 'fora') avisar(textoDaFalha(e)); }),

  negocio: (n: Negocio, texto = 'Salvo') => {
    const b = estado.base!;
    const antes = Object.fromEntries(Object.keys(n).map(k => [k, b[k as keyof Negocio]])) as Negocio;
    // a primeira meta não tem pra onde voltar
    const daPraVoltar = Object.values(antes).every(v => v !== undefined);
    return poeNegocio(n, { texto, desfaz: daPraVoltar ? () => poeNegocio(antes) : undefined });
  },
  salvarHora(p: PedidoHora, texto = 'Horário marcado') {
    const antes = acha(estado.base?.horas, p.id);
    return poeHora(p, { texto, desfaz: h => (antes ? poeHora(antes) : apaga('horas', h.id)) });
  },
  status(id: string, status: Status, pag?: Pagamento) {
    const antes = acha(estado.base?.horas, id);
    return poeStatus(id, status, pag, { texto: NOME_STATUS[status], desfaz: antes && (() => poeStatus(id, antes.status, antes.pag)) });
  },
  salvarCliente(c: Novo<Cliente>, texto?: string) {
    const antes = acha(estado.base?.clientes, c.id);
    return poeCliente(c, { texto, desfaz: r => (antes ? poeCliente(antes) : apaga('clientes', r.id)) });
  },
  salvarServico(s: Novo<Servico>, texto: string | undefined = 'Salvo') {
    const antes = acha(estado.base?.servicos, s.id);
    return poeServico(s, { texto, desfaz: antes && (() => poeServico(antes)) });
  },
  salvarProf(p: Novo<Profissional>, texto: string | undefined = 'Salvo') {
    const antes = acha(estado.base?.profs, p.id);
    return poeProf(p, { texto, desfaz: antes && (() => poeProf(antes)) });
  },
  salvarGasto: (g: Omit<Gasto, 'id'>) => poeGasto(g, { texto: 'Gasto lançado', desfaz: r => apaga('gastos', r.id) }),
  tirarGasto(id: string) {
    const antes = acha(estado.base?.gastos, id);
    return apaga('gastos', id, { texto: 'Gasto apagado', desfaz: antes && (() => poeGasto(antes)) });
  },
};

export const lerBase = () => estado.base;

const ouvir = (f: () => void) => { ouvintes.add(f); return () => { ouvintes.delete(f); }; };
/** Dentro do painel a base sempre existe: quem decide isso é o main.tsx. */
export function useLoja() {
  const e = useSyncExternalStore(ouvir, () => estado);
  return { modo: e.modo, ramoId: e.ramo, base: e.base!, aviso: e.aviso, motivo: e.motivo };
}
