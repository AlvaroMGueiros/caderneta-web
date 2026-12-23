import type { Base, Cliente, Hora, Profissional } from './dados/tipos';

/* ---------- datas e formatos ---------- */

export const doisDig = (n: number) => String(n).padStart(2, '0');
export const paraDia = (d: Date) => `${d.getFullYear()}-${doisDig(d.getMonth() + 1)}-${doisDig(d.getDate())}`;
/** Meio-dia evita qualquer salto de fuso ou horário de verão. */
export const paraData = (dia: string) => new Date(`${dia}T12:00:00`);
export const hoje = () => paraDia(new Date());
export const minutoAgora = () => { const d = new Date(); return d.getHours() * 60 + d.getMinutes(); };

export function somaDias(dia: string, n: number) {
  const d = paraData(dia);
  d.setDate(d.getDate() + n);
  return paraDia(d);
}
export const diasEntre = (a: string, b: string) => Math.round((paraData(b).getTime() - paraData(a).getTime()) / 864e5);
export const diaSemana = (dia: string) => paraData(dia).getDay();
export const relogio = (m: number) => `${doisDig(Math.floor(m / 60))}:${doisDig(m % 60)}`;
export const deRelogio = (s: string) => { const [h, m] = s.split(':').map(Number); return h * 60 + m; };
export const duracao = (m: number) => (m < 60 ? `${m} min` : m % 60 ? `${Math.floor(m / 60)}h${doisDig(m % 60)}` : `${m / 60}h`);

const maiuscula = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
export const SEMANA = ['dom', 'seg', 'ter', 'qua', 'qui', 'sex', 'sáb'];
export const MESES = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];
export const diaPorExtenso = (dia: string) => maiuscula(paraData(dia).toLocaleDateString('pt-BR', { weekday: 'long', day: 'numeric', month: 'long' }));
export const diaCurto = (dia: string) => { const d = paraData(dia); return `${d.getDate()} de ${MESES[d.getMonth()].slice(0, 3)}`; };
export function quando(dia: string, ref = hoje()) {
  const n = diasEntre(ref, dia);
  if (n === 0) return 'hoje';
  if (n === 1) return 'amanhã';
  if (n === -1) return 'ontem';
  return `${SEMANA[diaSemana(dia)]}, ${diaCurto(dia)}`;
}

export const dinheiro = (v: number) => {
  const cheio = Math.abs(v % 1) < 0.005;
  return v.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL', minimumFractionDigits: cheio ? 0 : 2, maximumFractionDigits: cheio ? 0 : 2 });
};
/** "1.250,90" vira 1250.9. Texto vazio vira NaN. */
export const deReais = (s: string) => (s.trim() ? Number(s.replace(/\./g, '').replace(',', '.')) : NaN);
export const plural = (n: number, um: string, varios: string) => `${n} ${n === 1 ? um : varios}`;
export const primeiroNome = (nome: string) => nome.split(' ')[0];
export const semAcento = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
export const soDigitos = (s: string) => s.replace(/\D/g, '');
export function formataTel(s: string) {
  const d = soDigitos(s).slice(0, 11);
  if (d.length < 3) return d;
  const corte = d.length > 10 ? 7 : 6;
  return d.length <= corte ? `(${d.slice(0, 2)}) ${d.slice(2)}` : `(${d.slice(0, 2)}) ${d.slice(2, corte)}-${d.slice(corte)}`;
}

/** Entrega um arquivo feito aqui mesmo, sem passar por servidor. */
export function baixa(nome: string, texto: string, tipo: string) {
  const url = URL.createObjectURL(new Blob([texto], { type: `${tipo};charset=utf-8` }));
  const a = document.createElement('a');
  a.href = url; a.download = nome; a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

/** Um evento pro calendário do celular. Sem fuso de propósito: vale a hora do lugar. */
export function convite(titulo: string, dia: string, ini: number, min: number, agora = new Date()) {
  const quandoE = (m: number) => `${somaDias(dia, Math.floor(m / 1440)).replace(/-/g, '')}T${relogio(m % 1440).replace(':', '')}00`;
  const carimbo = `${agora.toISOString().slice(0, 19).replace(/[-:]/g, '')}Z`;
  const limpo = titulo.replace(/[\r\n]+/g, ' ').replace(/[\\;,]/g, x => `\\${x}`);
  return ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Caderneta//PT-BR', 'BEGIN:VEVENT', `UID:${dia}-${ini}-${carimbo}@caderneta`, `DTSTAMP:${carimbo}`,
    `DTSTART:${quandoE(ini)}`, `DTEND:${quandoE(ini + min)}`, `SUMMARY:${limpo}`, 'END:VEVENT', 'END:VCALENDAR', ''].join('\r\n');
}

/* ---------- agenda ---------- */

const ocupa = (h: Hora) => h.status !== 'cancelado' && h.status !== 'faltou';

/** Devolve o atendimento que bate com o horário pedido, se houver. */
export function conflito(horas: Hora[], profId: string, dia: string, ini: number, min: number, ignora?: string) {
  return horas.find(h => h.id !== ignora && h.profId === profId && h.dia === dia && ocupa(h) && ini < h.ini + h.min && h.ini < ini + min);
}

export function livres(base: Base, prof: Profissional, dia: string, min: number, aPartir = -1, passo = 30) {
  if (!prof.dias.includes(diaSemana(dia))) return [];
  const doDia = base.horas.filter(h => h.dia === dia && h.profId === prof.id);
  const out: number[] = [];
  for (let t = base.abre; t + min <= base.fecha; t += passo) {
    if (t >= aPartir && !conflito(doDia, prof.id, dia, t, min)) out.push(t);
  }
  return out;
}

/** Quem atende no dia e as vagas que a pessoa de fora pode pegar, com uma hora de antecedência. */
export const vagasDoDia = (base: Base, dia: string, min: number, profId?: string) =>
  base.profs.filter(p => (!profId || p.id === profId) && p.dias.includes(diaSemana(dia)))
    .map(p => ({ p, v: livres(base, p, dia, min, dia === hoje() ? minutoAgora() + 60 : -1) }));

/** O primeiro dia com lugar, de hoje até uma semana, e as vagas de meia hora dele em ordem. */
export function proximasVagas(base: Base, dia = hoje(), agora = minutoAgora()) {
  for (let n = 0; n < 8; n++) {
    const d = somaDias(dia, n);
    const vagas = base.profs.flatMap(p => livres(base, p, d, 30, n ? -1 : agora).map(ini => ({ ini, p }))).sort((a, b) => a.ini - b.ini);
    if (vagas.length) return { dia: d, vagas };
  }
}

/** Quanto de cada hora do expediente já está tomado, de 0 a 1, somando a equipe do dia. */
export function movimento(base: Base, dia: string) {
  const equipe = base.profs.filter(p => p.dias.includes(diaSemana(dia))).length || 1;
  const doDia = base.horas.filter(h => h.dia === dia && ocupa(h));
  const horas = [];
  for (let m = base.abre; m < base.fecha; m += 60) {
    const fim = Math.min(m + 60, base.fecha);
    const tomado = doDia.reduce((s, h) => s + Math.max(0, Math.min(fim, h.ini + h.min) - Math.max(m, h.ini)), 0);
    horas.push({ hora: m, cheio: Math.min(1, tomado / ((fim - m) * equipe)) });
  }
  return horas;
}

/** O expediente, esticado se já houver alguém marcado fora dele. */
export function expediente(base: Base, doDia: Hora[]) {
  return {
    abre: Math.min(base.abre, ...doDia.map(h => Math.floor(h.ini / 60) * 60)),
    fecha: Math.max(base.fecha, ...doDia.map(h => Math.ceil((h.ini + h.min) / 60) * 60)),
  };
}

export function aSeguir(horas: Hora[], dia: string, agora: number) {
  return horas
    .filter(h => (h.status === 'marcado' || h.status === 'chegou') && (h.dia > dia || (h.dia === dia && h.ini + h.min > agora)))
    .sort((a, b) => a.dia.localeCompare(b.dia) || a.ini - b.ini);
}

/** Já passou da hora e ninguém disse se a pessoa veio. */
export function semBaixa(horas: Hora[], dia: string, agora: number) {
  return horas
    .filter(h => (h.status === 'marcado' || h.status === 'chegou') && (h.dia < dia || (h.dia === dia && h.ini + h.min <= agora)))
    .sort((a, b) => b.dia.localeCompare(a.dia) || b.ini - a.ini);
}

/* ---------- clientes ---------- */

export type Situacao = 'novo' | 'primeira' | 'emdia' | 'atrasando' | 'sumiu';
export const NOME_SITUACAO: Record<Situacao, string> = {
  novo: 'Ainda não veio', primeira: 'Veio uma vez', emdia: 'Em dia', atrasando: 'Atrasando', sumiu: 'Sumiu',
};

export interface Resumo {
  cliente: Cliente;
  feitas: Hora[];
  faltas: number;
  gasto: number;
  ultima?: string;
  proxima?: Hora;
  /** mediana de dias entre uma vez e outra, com pelo menos três vezes */
  ritmo?: number;
  diasDesde?: number;
  situacao: Situacao;
}

export function mediana(ns: number[]) {
  const s = [...ns].sort((a, b) => a - b);
  const m = s.length >> 1;
  return s.length % 2 ? s[m] : Math.round((s[m - 1] + s[m]) / 2);
}

export function situacaoDe(vezes: number, diasDesde: number | undefined, ritmo: number | undefined): Situacao {
  if (!vezes || diasDesde === undefined) return 'novo';
  const base = ritmo ?? 30;
  if (diasDesde > Math.max(base * 2.5, 45)) return 'sumiu';
  if (vezes === 1) return 'primeira';
  return diasDesde > base * 1.4 ? 'atrasando' : 'emdia';
}

export function resumir(base: Base, dia = hoje()): Resumo[] {
  const por = new Map<string, Hora[]>();
  for (const h of base.horas) {
    const l = por.get(h.clienteId);
    if (l) l.push(h); else por.set(h.clienteId, [h]);
  }
  return base.clientes.map(cliente => {
    const todas = (por.get(cliente.id) ?? []).sort((a, b) => a.dia.localeCompare(b.dia) || a.ini - b.ini);
    const feitas = todas.filter(h => h.status === 'feito');
    const dias = [...new Set(feitas.map(h => h.dia))];
    const saltos = dias.slice(1).map((d, i) => diasEntre(dias[i], d));
    const ritmo = saltos.length >= 2 ? Math.max(1, mediana(saltos)) : undefined;
    const ultima = dias.at(-1);
    const diasDesde = ultima ? diasEntre(ultima, dia) : undefined;
    return {
      cliente, feitas, ultima, ritmo, diasDesde,
      faltas: todas.filter(h => h.status === 'faltou').length,
      gasto: feitas.reduce((s, h) => s + h.preco, 0),
      proxima: todas.find(h => (h.status === 'marcado' || h.status === 'chegou') && h.dia >= dia),
      situacao: situacaoDe(dias.length, diasDesde, ritmo),
    };
  });
}

/** Quem costumava vir, passou do tempo e não tem nada marcado. Quem mais gastou vem primeiro. */
export const paraChamar = (rs: Resumo[]) =>
  rs.filter(r => !r.proxima && r.feitas.length >= 2 && (r.situacao === 'atrasando' || r.situacao === 'sumiu')).sort((a, b) => b.gasto - a.gasto);

export function fraseDoRitmo(r: Resumo) {
  if (r.diasDesde === undefined) return 'Ainda não veio nenhuma vez';
  const faz = r.diasDesde === 0 ? 'veio hoje' : r.diasDesde === 1 ? 'veio ontem' : undefined;
  if (!r.ritmo) return faz ? maiuscula(faz) : `Última vez há ${r.diasDesde} dias`;
  const cada = `Costuma voltar a cada ${r.ritmo === 1 ? 'dia' : `${r.ritmo} dias`}`;
  if (faz) return `${cada} e ${faz}`;
  return r.diasDesde > r.ritmo ? `${cada} e já faz ${r.diasDesde}` : `${cada}, e faz ${r.diasDesde} desde a última vez`;
}

export function maisComum<T>(xs: T[]): T | undefined {
  const c = new Map<T, number>();
  for (const x of xs) c.set(x, (c.get(x) ?? 0) + 1);
  return [...c].sort((a, b) => b[1] - a[1])[0]?.[0];
}

export function mensagemDeVolta(nome: string, negocio: string, servico: string | undefined) {
  return `Oi, ${primeiroNome(nome)}! Aqui é da ${negocio}. Faz um tempinho que você não aparece${servico ? ` pra ${servico.toLowerCase()}` : ''}. Quer que eu veja um horário pra você esta semana?`;
}

/* ---------- dinheiro ---------- */

/** Vale a comissão da época. Só o exemplo não guarda isso. */
export const comissaoDe = (base: Base, h: Hora) => h.preco * (h.comissao ?? base.profs.find(p => p.id === h.profId)?.comissao ?? 0);

export function contasDoMes(base: Base, mes: string) {
  const feitas = base.horas.filter(h => h.status === 'feito' && h.dia.startsWith(mes));
  const gastos = base.gastos.filter(g => g.dia.startsWith(mes));
  const entrou = feitas.reduce((s, h) => s + h.preco, 0);
  const comissoes = feitas.reduce((s, h) => s + comissaoDe(base, h), 0);
  const saiu = gastos.reduce((s, g) => s + g.valor, 0);
  return { feitas, gastos, entrou, comissoes, saiu, sobrou: entrou - comissoes - saiu };
}

export function mudaMes(mes: string, n: number) {
  const [a, m] = mes.split('-').map(Number);
  const d = new Date(a, m - 1 + n, 1);
  return `${d.getFullYear()}-${doisDig(d.getMonth() + 1)}`;
}
export const diasNoMes = (mes: string) => { const [a, m] = mes.split('-').map(Number); return new Date(a, m, 0).getDate(); };
