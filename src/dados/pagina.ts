import { hoje, primeiroNome, soDigitos, somaDias, vagasDoDia } from '../regras';
import { Falha, pede } from './api';
import { acoes, lerBase } from './loja';
import type { Ramo } from './ramos';
import type { RamoId, Servico } from './tipos';
import { ramoDe } from './vitrine';

/** O que a pessoa de fora enxerga: nada de clientes, agenda ou comissão. */
export interface PaginaPublica { negocio: string; ramo: RamoId; /** palavras e cores próprias, nos exemplos */ rosto?: Ramo; servicos: Servico[]; profs: { id: string; nome: string }[] }
export interface Vagas { dia: string; vagas: number[] }
export interface PedidoPublico { servicoId: string; profId?: string; dia: string; ini: number; nome: string; tel: string; extra?: string }
export interface Marcado { servico: string; prof: string; dia: string; ini: number }

export interface Fonte {
  pagina(): Promise<PaginaPublica>;
  vagas(servicoId: string, profId?: string): Promise<Vagas[]>;
  marcar(p: PedidoPublico): Promise<Marcado>;
}

export function doServidor(link: string): Fonte {
  const rota = `/publico/${encodeURIComponent(link)}`;
  return {
    pagina: () => pede('GET', rota),
    vagas: (servicoId, profId) => pede('GET', `${rota}/vagas?${new URLSearchParams({ servico: servicoId, ...(profId ? { prof: profId } : {}) })}`),
    marcar: p => pede('POST', `${rota}/marcar`, p),
  };
}

export function doExemplo(chave: string): Fonte {
  const rosto = ramoDe(chave);
  const base = () => lerBase()!;
  const servico = (id: string) => base().servicos.find(s => s.id === id)!;
  return {
    pagina: async () => ({ negocio: base().negocio, ramo: rosto.id, rosto, servicos: base().servicos, profs: base().profs.map(p => ({ id: p.id, nome: primeiroNome(p.nome) })) }),
    vagas: async (servicoId, profId) => Array.from({ length: 14 }, (_, i) => somaDias(hoje(), i)).map(dia => ({
      dia, vagas: [...new Set(vagasDoDia(base(), dia, servico(servicoId).min, profId).flatMap(x => x.v))].sort((a, b) => a - b),
    })),
    async marcar({ servicoId, profId, dia, ini, nome, tel, extra }) {
      const s = servico(servicoId);
      const p = vagasDoDia(base(), dia, s.min, profId).find(x => x.v.includes(ini))?.p;
      if (!p) throw new Falha('Esse horário acabou de ser ocupado. Escolha outro.', 409);
      const c = base().clientes.find(x => soDigitos(x.tel) === soDigitos(tel)) ?? await acoes.salvarCliente({ nome, tel, nota: '', extra });
      await acoes.salvarHora({ clienteId: c.id, servicoId, profId: p.id, dia, ini, peloLink: true }, 'Horário marcado pela página');
      return { servico: s.nome, prof: primeiroNome(p.nome), dia, ini };
    },
  };
}
