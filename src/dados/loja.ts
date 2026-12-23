import { useSyncExternalStore } from 'react';
import { Falha, pede, textoDaFalha } from './api';
import { baseDoServidor, noNavegador, noServidor, type Casa, type Negocio, type Novo, type PedidoHora } from './casa';
import { gerarExemplo } from './exemplo';
import { chaveGuardada, exemploDe, guardaExemplo, leExemplo } from './guardado';
import { RAMOS } from './ramos';
import type { Base, Cliente, Gasto, Hora, Pagamento, Profissional, RamoId, Servico, Status } from './tipos';
import { ehExemplo, ramoDe, SO_VITRINE } from './vitrine';
import { primeiroNome, quando, relogio } from '../regras';

/** Guarda o que as telas mostram. Quem lê e grava de verdade é a casa: o servidor ou o exemplo no navegador. */
const RAMO = 'caderneta:ramo';
const VENDO_EXEMPLO = 'caderneta:exemplo';

/** fora: precisa entrar. semrede: o servidor não respondeu. */
export type Modo = 'abrindo' | 'fora' | 'semrede' | 'conta' | 'exemplo';

interface Estado {
  modo: Modo;
  /** o ramo da conta ou o negócio do exemplo */
  chave: string;
  base?: Base;
  /** por que a pessoa voltou pra tela de entrar */
  motivo?: string;
  aviso?: { texto: string; desfaz?: () => Promise<unknown>; ver?: string; n: number };
}

const lembrado = (() => { try { return localStorage.getItem(RAMO); } catch { return null; } })();
let estado: Estado = { modo: 'abrindo', chave: lembrado && lembrado in RAMOS ? lembrado : SO_VITRINE ? 'ze-navalha' : 'clinica' };
let nAviso = 0;
const ouvintes = new Set<() => void>();

function troca(novo: Partial<Estado>) {
  estado = { ...estado, ...novo };
  if (novo.base && estado.modo === 'exemplo' && !guardaExemplo(estado.chave, novo.base)) {
    estado.aviso = { texto: 'Não consegui salvar neste navegador. O espaço pode ter acabado.', n: ++nAviso };
  }
  ouvintes.forEach(f => f());
}
const avisar = (texto: string, desfaz?: () => Promise<unknown>, ver?: string) => troca({ aviso: { texto, desfaz, ver, n: ++nAviso } });

/* ---------- exemplo ---------- */

const vendoExemplo = {
  get: () => { try { return sessionStorage.getItem(VENDO_EXEMPLO); } catch { return null; } },
  set: (chave?: string) => { try { if (chave) sessionStorage.setItem(VENDO_EXEMPLO, chave); else sessionStorage.removeItem(VENDO_EXEMPLO); } catch { /* só perde ao recarregar */ } },
};

function abreExemplo(pedida?: string | null) {
  const chave = ehExemplo(pedida) ? pedida : estado.chave;
  vendoExemplo.set(chave);
  troca({ modo: 'exemplo', chave, base: exemploDe(chave), motivo: undefined, aviso: undefined });
  ouveOutrasJanelas();
}

let ouvindo = false;
/** A página de marcar aberta em outra janela muda o mesmo exemplo: o painel acompanha na hora. */
function ouveOutrasJanelas() {
  if (ouvindo || typeof window === 'undefined') return;
  ouvindo = true;
  window.addEventListener('storage', e => {
    if (estado.modo !== 'exemplo' || e.key !== chaveGuardada(estado.chave) || !e.newValue) return;
    const nova = leExemplo(estado.chave);
    const antes = estado.base;
    if (!nova || !antes) return;
    estado = { ...estado, base: nova };
    anunciaNovos(antes, nova);
    ouvintes.forEach(f => f());
  });
}

/* ---------- conta ---------- */

function mostraConta(base: Base & { ramo?: RamoId }) {
  const ramo = base.ramo ?? ramoDe(estado.chave).id;
  try { localStorage.setItem(RAMO, ramo); } catch { /* só a cor da tela de entrar */ }
  troca({ modo: 'conta', chave: ramo, base, motivo: undefined });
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

/** Conta o que chegou pela página desde a última vez, com o caminho até lá. */
function anunciaNovos(antes: Base, nova: Base) {
  const tinha = new Set(antes.horas.map(h => h.id));
  const veio = nova.horas.filter(h => h.peloLink && !tinha.has(h.id));
  if (!veio.length) return;
  const [h] = veio;
  const nome = nova.clientes.find(c => c.id === h.clienteId)?.nome ?? 'Alguém';
  avisar(veio.length === 1 ? `${primeiroNome(nome)} marcou pela página: ${quando(h.dia)}, às ${relogio(h.ini)}` : `${veio.length} horários novos pela página`, undefined, `agenda/${h.dia}/${h.id}`);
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
    mostraConta(nova);
    anunciaNovos(antes, nova);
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
    if (SO_VITRINE) return abreExemplo(vendoExemplo.get());
    setInterval(atualiza, 60_000);
    document.addEventListener('visibilitychange', atualiza);
    const visto = vendoExemplo.get();
    if (visto) abreExemplo(visto); else void buscaConta();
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

  /** Abre um negócio de exemplo. Sem dizer qual, vale o ramo da tela de entrar. */
  verExemplo: (chave?: string) => abreExemplo(chave),
  sairDoExemplo() { vendoExemplo.set(); void buscaConta(); },
  recomecar() {
    const antes = estado.base;
    troca({ base: gerarExemplo(estado.chave) });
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
  const ramo = ramoDe(e.chave);
  return { modo: e.modo, chave: e.chave, ramo, ramoId: ramo.id, base: e.base!, aviso: e.aviso, motivo: e.motivo };
}
