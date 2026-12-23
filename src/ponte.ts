import { chaveGuardada, exemploDe } from './dados/guardado';
import { hoje, minutoAgora, primeiroNome, relogio, somaDias, vagasDoDia } from './regras';

/** Liga os sites de demonstração à agenda: cada site desenha do seu jeito, os horários são os da Caderneta. */
interface Filtro { servico?: string; prof?: string; quantos?: number }

const ponte = {
  negocio(chave: string) {
    const b = exemploDe(chave);
    return { servicos: b.servicos, profs: b.profs.map(p => ({ id: p.id, nome: primeiroNome(p.nome) })) };
  },
  /** Os próximos dias em que alguém atende, com todos os horários e quais ainda estão livres. */
  dias(chave: string, { servico, prof, quantos = 5 }: Filtro = {}) {
    const b = exemploDe(chave);
    const min = b.servicos.find(s => s.id === servico)?.min ?? 30;
    const cedo = minutoAgora() + 60;
    const dias = [];
    for (let n = 0; n < 21 && dias.length < quantos; n++) {
      const dia = somaDias(hoje(), n);
      const equipe = vagasDoDia(b, dia, min, prof);
      if (!equipe.length) continue;
      const livre = new Set(equipe.flatMap(x => x.v));
      const horas = [];
      for (let m = b.abre; m + min <= b.fecha; m += 30) if (n || m >= cedo) horas.push({ ini: m, hora: relogio(m), livre: livre.has(m) });
      if (horas.length) dias.push({ dia, horas });
    }
    return dias;
  },
  aoMudar(chave: string, f: () => void) { addEventListener('storage', e => { if (e.key === chaveGuardada(chave)) f(); }); },
};
export type Ponte = typeof ponte;

Object.assign(window, { caderneta: ponte });
dispatchEvent(new Event('caderneta'));
