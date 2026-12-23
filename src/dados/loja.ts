import { useSyncExternalStore } from 'react';
import { gerarExemplo } from './exemplo';
import type { Base, Cliente, Gasto, Hora, Pagamento, Profissional, RamoId, Servico, Status } from './tipos';
import { conflito, hoje } from '../regras';

/** Por enquanto tudo mora no navegador. Trocar por um servidor é trocar só este arquivo. */
const CHAVE = 'caderneta:1';

interface Estado {
  ramo: RamoId;
  bases: Partial<Record<RamoId, Base>>;
  aviso?: { texto: string; antes?: Base; n: number };
}

function abrir(): Estado {
  try {
    const cru = localStorage.getItem(CHAVE);
    if (cru) {
      const e = JSON.parse(cru) as Estado;
      // exemplo de outro dia, sem nenhuma mudança: gera de novo pra agenda não ficar velha
      for (const r of Object.keys(e.bases) as RamoId[]) if (!e.bases[r]!.mexido && e.bases[r]!.criado !== hoje()) delete e.bases[r];
      return comBase({ ramo: e.ramo, bases: e.bases });
    }
  } catch { /* dado ilegível: começa do exemplo */ }
  return comBase({ ramo: 'clinica', bases: {} });
}
function comBase(e: Estado): Estado {
  return e.bases[e.ramo] ? e : { ...e, bases: { ...e.bases, [e.ramo]: gerarExemplo(e.ramo) } };
}

let estado = abrir();
const ouvintes = new Set<() => void>();
let nAviso = 0;

function troca(novo: Estado) {
  estado = novo;
  try {
    localStorage.setItem(CHAVE, JSON.stringify({ ramo: novo.ramo, bases: novo.bases }));
  } catch {
    estado = { ...novo, aviso: { texto: 'Não consegui salvar neste navegador. O espaço pode ter acabado.', n: ++nAviso } };
  }
  ouvintes.forEach(f => f());
}

function muda(f: (b: Base) => Base, texto?: string) {
  const antes = estado.bases[estado.ramo]!;
  const depois = { ...f(antes), mexido: true };
  troca({ ...estado, bases: { ...estado.bases, [estado.ramo]: depois }, aviso: texto ? { texto, antes, n: ++nAviso } : undefined });
}

const novoId = (p: string) => p + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
const poe = <T extends { id: string }>(xs: T[], x: T) => (xs.some(y => y.id === x.id) ? xs.map(y => (y.id === x.id ? x : y)) : [...xs, x]);

export const acoes = {
  ramo: (ramo: RamoId) => troca(comBase({ ramo, bases: estado.bases })),
  desfazer() {
    const antes = estado.aviso?.antes;
    if (antes) troca({ ...estado, bases: { ...estado.bases, [estado.ramo]: antes }, aviso: undefined });
  },
  fecharAviso: (n: number) => { if (estado.aviso?.n === n) { estado = { ...estado, aviso: undefined }; ouvintes.forEach(f => f()); } },
  avisar: (texto: string) => { estado = { ...estado, aviso: { texto, n: ++nAviso } }; ouvintes.forEach(f => f()); },
  recomecar: () => muda(() => gerarExemplo(estado.ramo), 'Exemplo recomeçado'),
  negocio: (negocio: string) => muda(b => ({ ...b, negocio })),
  meta: (meta: number) => muda(b => ({ ...b, meta }), 'Meta salva'),

  /** Devolve uma mensagem se o horário já estiver ocupado. */
  salvarHora(h: Omit<Hora, 'id'> & { id?: string }, texto = 'Horário marcado'): string | undefined {
    const b = estado.bases[estado.ramo]!;
    const bate = conflito(b.horas, h.profId, h.dia, h.ini, h.min, h.id);
    if (bate) return 'Esse horário acabou de ser ocupado. Escolha outro.';
    muda(x => ({ ...x, horas: poe(x.horas, { ...h, id: h.id ?? novoId('h') }) }), texto);
  },
  status(id: string, status: Status, pag?: Pagamento) {
    const nome: Record<Status, string> = { marcado: 'Voltou pra agenda', chegou: 'Chegada anotada', feito: 'Atendimento concluído', faltou: 'Falta anotada', cancelado: 'Horário cancelado' };
    muda(b => ({ ...b, horas: b.horas.map(h => (h.id === id ? { ...h, status, pag: status === 'feito' ? (pag ?? 'Pix') : undefined } : h)) }), nome[status]);
  },
  salvarCliente(c: Omit<Cliente, 'id'> & { id?: string }, texto?: string): string {
    const id = c.id ?? novoId('c');
    muda(b => ({ ...b, clientes: poe(b.clientes, { ...c, id }) }), texto);
    return id;
  },
  salvarServico: (s: Omit<Servico, 'id'> & { id?: string }) => muda(b => ({ ...b, servicos: poe(b.servicos, { ...s, id: s.id ?? novoId('s') }) }), 'Salvo'),
  salvarProf: (p: Omit<Profissional, 'id'> & { id?: string }) => muda(b => ({ ...b, profs: poe(b.profs, { ...p, id: p.id ?? novoId('p') }) }), 'Salvo'),
  salvarGasto: (g: Omit<Gasto, 'id'>) => muda(b => ({ ...b, gastos: [...b.gastos, { ...g, id: novoId('g') }] }), 'Gasto lançado'),
  tirarGasto: (id: string) => muda(b => ({ ...b, gastos: b.gastos.filter(g => g.id !== id) }), 'Gasto apagado'),
};

const ouvir = (f: () => void) => { ouvintes.add(f); return () => { ouvintes.delete(f); }; };
export function useLoja() {
  const e = useSyncExternalStore(ouvir, () => estado);
  return { ramoId: e.ramo, base: e.bases[e.ramo]!, aviso: e.aviso };
}
