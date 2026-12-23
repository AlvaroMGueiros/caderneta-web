import { RAMOS } from './ramos';
import type { Base, Cliente, Gasto, Hora, Pagamento, RamoId, Status } from './tipos';
import { diaSemana, doisDig, hoje, minutoAgora, mudaMes, somaDias } from '../regras';

const PRIMEIROS = ['Adriana', 'Alice', 'André', 'Beatriz', 'Breno', 'Camila', 'Carla', 'Cauã', 'Clara', 'Daniel', 'Débora', 'Eduardo', 'Elisa', 'Fábio', 'Fernanda', 'Gabriel', 'Gustavo', 'Heloísa', 'Isabela', 'Ivan', 'Joana', 'Júlio', 'Karina', 'Laís', 'Leandro', 'Letícia', 'Luana', 'Marcelo', 'Mariana', 'Nádia', 'Otávio', 'Patrícia', 'Rafaela', 'Ricardo', 'Sabrina', 'Samuel', 'Tatiana', 'Valéria', 'Vinícius', 'Yasmin'];
const SOBRENOMES = ['Almeida', 'Andrade', 'Araújo', 'Barros', 'Bezerra', 'Campos', 'Cardoso', 'Correia', 'Dantas', 'Farias', 'Freitas', 'Gomes', 'Lacerda', 'Lima', 'Macedo', 'Melo', 'Moura', 'Nunes', 'Pacheco', 'Pereira', 'Queiroz', 'Ramos', 'Ribeiro', 'Sales', 'Siqueira', 'Tavares', 'Teles', 'Vasconcelos', 'Viana', 'Xavier'];

/** Sorteio com semente: o mesmo ramo gera sempre o mesmo exemplo no mesmo dia. */
function sorteio(semente: string) {
  let a = [...semente].reduce((s, c) => (s * 31 + c.charCodeAt(0)) | 0, 7);
  const r = () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  return {
    r,
    entre: (x: number, y: number) => Math.floor(x + r() * (y - x + 1)),
    um: <T,>(xs: readonly T[]) => xs[Math.floor(r() * xs.length)],
  };
}

const feriado = (dia: string) => ['12-25', '01-01', '09-07', '10-12', '11-02', '11-15'].includes(dia.slice(5));

export function gerarExemplo(ramoId: RamoId): Base {
  const ramo = RAMOS[ramoId];
  const s = sorteio(ramoId);
  const dia0 = hoje();
  const agora = minutoAgora();

  const base: Base = {
    negocio: ramo.negocio, abre: 8 * 60, fecha: 19 * 60, criado: dia0, mexido: false,
    servicos: ramo.servicos.map(([nome, min, preco], i) => ({ id: `s${i + 1}`, nome, min, preco })),
    profs: ramo.profs.map(([nome, papel, comissao, dias], i) => ({ id: `p${i + 1}`, nome, papel, comissao, dias })),
    clientes: [], horas: [], gastos: [],
  };

  const saco = ramo.servicos.flatMap(([, , , peso], i) => Array<number>(peso).fill(i));
  const usados = new Set<string>();
  while (base.clientes.length < 236) {
    const nome = `${s.um(PRIMEIROS)} ${s.um(SOBRENOMES)}`;
    if (usados.has(nome)) continue;
    usados.add(nome);
    const n = base.clientes.length + 1;
    const c: Cliente = {
      id: `c${n}`, nome,
      // 90000-xxxx não é uma faixa de celular em uso: ninguém recebe mensagem por engano
      tel: `(87) 90000-${String(n).padStart(4, '0')}`,
      nota: s.r() < 0.22 ? s.um(ramo.notas) : '',
    };
    if (ramo.extras) c.extra = s.um(ramo.extras);
    base.clientes.push(c);
  }

  // agenda separada por dia e profissional, pra procurar encaixe rápido
  const cheia = new Map<string, Hora[]>();
  let n = 0;
  for (const c of base.clientes) {
    const ritmo = s.entre(ramo.ritmo[0], ramo.ritmo[1]);
    const favServ = s.um(saco);
    const favProf = s.um(base.profs);
    const favHora = s.entre(16, 35) * 30;
    const soUma = s.r() < 0.12;
    const para = s.r() < 0.09 ? somaDias(dia0, -s.entre(35, 95)) : undefined;
    let d = somaDias(dia0, soUma ? -s.entre(3, 70) : -s.entre(150, 182));
    while (d <= somaDias(dia0, 16)) {
      if (para && d > para) break;
      const adiante = Math.max(0, (Date.parse(d) - Date.parse(dia0)) / 864e5);
      // quanto mais longe, menos gente já marcou
      if (adiante && s.r() > 0.95 ** adiante) break;
      const serv = base.servicos[s.r() < 0.72 ? favServ : s.um(saco)];
      let quandoFoi = d;
      while (feriado(quandoFoi) || !base.profs.some(x => x.dias.includes(diaSemana(quandoFoi)))) quandoFoi = somaDias(quandoFoi, 1);
      // quem não acha o preferido vai com a pessoa menos ocupada do dia
      const ocupados = (x: { id: string }) => cheia.get(quandoFoi + x.id)?.length ?? 0;
      const presentes = base.profs.filter(x => x.dias.includes(diaSemana(quandoFoi))).sort((a, b) => ocupados(a) - ocupados(b));
      const prof = presentes.includes(favProf) && ocupados(favProf) <= ocupados(presentes[0]) + 2 ? favProf : presentes[0];
      const chave = quandoFoi + prof.id;
      const lista = cheia.get(chave) ?? [];
      const alvo = favHora + s.entre(-2, 2) * 30;
      for (const salto of [0, 30, -30, 60, -60, 90, 120, -90, -120, 180]) {
        const ini = alvo + salto;
        if (ini < base.abre || ini + serv.min > base.fecha || lista.some(o => ini < o.ini + o.min && o.ini < ini + serv.min)) continue;
        const passou = quandoFoi < dia0 || (quandoFoi === dia0 && ini + serv.min <= agora);
        const x = s.r();
        let status: Status = passou ? (x < 0.07 ? 'faltou' : x < 0.12 ? 'cancelado' : 'feito') : 'marcado';
        if (!passou && quandoFoi === dia0 && ini <= agora) status = 'chegou';
        const h: Hora = {
          id: `h${++n}`, clienteId: c.id, servicoId: serv.id, profId: prof.id, dia: quandoFoi, ini, min: serv.min, preco: serv.preco, status,
        };
        if (status === 'feito') h.pag = s.um<Pagamento>(['Pix', 'Pix', 'Pix', 'Cartão', 'Cartão', 'Dinheiro']);
        if (s.r() < 0.3) h.peloLink = true;
        lista.push(h);
        base.horas.push(h);
        break;
      }
      cheia.set(chave, lista);
      if (soUma) break;
      d = somaDias(quandoFoi, Math.max(2, ritmo + s.entre(-3, 4)));
    }
  }

  // dois atendimentos de hoje ficam sem baixa, pra pessoa ver como resolve
  base.horas.filter(h => h.dia === dia0 && h.status === 'feito').slice(-2).forEach(h => { h.status = 'marcado'; delete h.pag; });

  const comHora = new Set(base.horas.map(h => h.clienteId));
  base.clientes = base.clientes.filter(c => comHora.has(c.id));

  const mes0 = dia0.slice(0, 7);
  // meta do exemplo: um pouco acima do que entrou no mês passado
  const passado = base.horas.filter(h => h.status === 'feito' && h.dia.startsWith(mudaMes(mes0, -1))).reduce((s, h) => s + h.preco, 0);
  base.meta = Math.ceil((passado * 1.08) / 500) * 500;
  for (let k = -6; k <= 0; k++) {
    const mes = mudaMes(mes0, k);
    const lanca = (desc: string, dia: number, valor: number) => {
      const g: Gasto = { id: `g${base.gastos.length + 1}`, dia: `${mes}-${doisDig(dia)}`, desc, valor };
      if (g.dia <= dia0) base.gastos.push(g);
    };
    for (const [desc, dia, valor] of ramo.gastos) lanca(desc, dia, valor);
    const [desc, de, ate] = ramo.material;
    lanca(desc, s.entre(6, 9), s.entre(de, ate));
    lanca(desc, s.entre(17, 21), s.entre(de, ate));
  }
  return base;
}
