import { describe, expect, it } from 'vitest';
import { gerarExemplo } from './dados/exemplo';
import { LISTA_RAMOS } from './dados/ramos';
import { VITRINE } from './dados/vitrine';
import type { Base, Hora } from './dados/tipos';
import { aSeguir, conflito, contasDoMes, convite, formataTel, fraseDoRitmo, livres, movimento, mudaMes, paraChamar, proximasVagas, resumir, semBaixa, situacaoDe, somaDias, vagasDoDia } from './regras';

const hora = (x: Partial<Hora>): Hora => ({ id: 'h', clienteId: 'c1', servicoId: 's1', profId: 'p1', dia: '2026-12-21', ini: 600, min: 60, preco: 100, status: 'feito', ...x });
const base = (horas: Hora[]): Base => ({
  negocio: 'X', abre: 480, fecha: 720, criado: '2026-12-22', mexido: false, horas,
  servicos: [{ id: 's1', nome: 'Corte', min: 60, preco: 100 }],
  profs: [{ id: 'p1', nome: 'Ana', papel: '', comissao: 0.4, dias: [1, 2, 3, 4, 5] }],
  clientes: [{ id: 'c1', nome: 'Bia', tel: '', nota: '' }],
  gastos: [{ id: 'g1', dia: '2026-12-05', desc: 'Aluguel', valor: 50 }],
});

it('convite do calendário passa da meia-noite e não deixa o nome quebrar o arquivo', () => {
  const c = convite('Corte; barba,\nEND:VEVENT', '2026-12-31', 1410, 60, new Date('2026-12-22T12:00:00Z'));
  expect(c).toContain('DTSTART:20261231T233000\r\nDTEND:20270101T003000\r\nSUMMARY:Corte\\; barba\\, END:VEVENT\r\n');
});

describe('agenda', () => {
  it('acusa sobreposição, mas aceita um logo depois do outro', () => {
    const h = [hora({ status: 'marcado' })];
    expect(conflito(h, 'p1', '2026-12-21', 630, 30)).toBeTruthy();
    expect(conflito(h, 'p1', '2026-12-21', 660, 30)).toBeUndefined();
    expect(conflito(h, 'p1', '2026-12-21', 540, 60)).toBeUndefined();
    expect(conflito(h, 'p2', '2026-12-21', 600, 60)).toBeUndefined();
  });
  it('cancelado e falta liberam o horário', () => {
    expect(conflito([hora({ status: 'cancelado' })], 'p1', '2026-12-21', 600, 60)).toBeUndefined();
    expect(conflito([hora({ status: 'faltou' })], 'p1', '2026-12-21', 600, 60)).toBeUndefined();
  });
  it('mostra só horários livres, dentro do expediente e do dia de trabalho', () => {
    const b = base([hora({ status: 'marcado' })]);
    expect(livres(b, b.profs[0], '2026-12-21', 60)).toEqual([480, 510, 540, 660]);
    expect(livres(b, b.profs[0], '2026-12-21', 60, 600)).toEqual([660]);
    expect(livres(b, b.profs[0], '2026-12-20', 60)).toEqual([]);
  });
  it('separa o que vem do que ficou sem baixa', () => {
    const hs = [hora({ id: 'a', status: 'marcado', ini: 500 }), hora({ id: 'b', status: 'marcado', ini: 700 }), hora({ id: 'c', status: 'feito', ini: 480 })];
    expect(aSeguir(hs, '2026-12-21', 650).map(h => h.id)).toEqual(['b']);
    expect(semBaixa(hs, '2026-12-21', 650).map(h => h.id)).toEqual(['a']);
  });
});

describe('clientes', () => {
  it('descobre o ritmo e percebe o atraso', () => {
    const [r] = resumir(base(['2026-10-01', '2026-10-15', '2026-10-30', '2026-11-13'].map((dia, i) => hora({ id: 'h' + i, dia }))), '2026-12-05');
    expect(r.ritmo).toBe(14);
    expect(r.diasDesde).toBe(22);
    expect(r.situacao).toBe('atrasando');
    expect(fraseDoRitmo(r)).toBe('Costuma voltar a cada 14 dias e já faz 22');
    expect(paraChamar([r])).toHaveLength(1);
  });
  it('não chama de volta quem já tem horário marcado', () => {
    const hs = ['2026-10-01', '2026-10-15', '2026-10-30'].map((dia, i) => hora({ id: 'h' + i, dia }));
    expect(paraChamar(resumir(base([...hs, hora({ id: 'f', dia: '2026-12-24', status: 'marcado' })]), '2026-12-22'))).toHaveLength(0);
  });
  it('falta não conta como visita', () => {
    const [r] = resumir(base([hora({ status: 'faltou' })]), '2026-12-22');
    expect([r.situacao, r.faltas, r.gasto]).toEqual(['novo', 1, 0]);
  });
  it('classifica cada situação', () => {
    expect(situacaoDe(0, undefined, undefined)).toBe('novo');
    expect(situacaoDe(1, 10, undefined)).toBe('primeira');
    expect(situacaoDe(8, 12, 10)).toBe('emdia');
    expect(situacaoDe(8, 100, 10)).toBe('sumiu');
  });
});

describe('dinheiro e datas', () => {
  it('fecha a conta do mês', () => {
    const c = contasDoMes(base([hora({}), hora({ id: 'x', status: 'faltou' }), hora({ id: 'y', dia: '2026-11-30' })]), '2026-12');
    expect([c.entrou, c.comissoes, c.saiu, c.sobrou]).toEqual([100, 40, 50, 10]);
  });
  it('vira mês e ano', () => {
    expect(mudaMes('2026-12', 1)).toBe('2027-01');
    expect(mudaMes('2026-01', -1)).toBe('2025-12');
    expect(somaDias('2026-12-31', 1)).toBe('2027-01-01');
  });
  it('formata telefone enquanto a pessoa digita', () => {
    expect(formataTel('87981112222')).toBe('(87) 98111-2222');
    expect(formataTel('8737611234')).toBe('(87) 3761-1234');
    expect(formataTel('87')).toBe('87');
  });
});

describe.each(LISTA_RAMOS)('exemplo de $nome', ramo => {
  const b = gerarExemplo(ramo.id);
  it('não tem dois atendimentos no mesmo horário', () => {
    expect(b.horas.filter(h => conflito(b.horas.filter(x => x.dia === h.dia), h.profId, h.dia, h.ini, h.min, h.id) && h.status !== 'cancelado' && h.status !== 'faltou')).toEqual([]);
  });
  it('tem movimento plausível', () => {
    const c = contasDoMes(b, mudaMes(b.criado.slice(0, 7), -1));
    console.log(ramo.nome, 'horas', b.horas.length, 'mês passado', c.feitas.length, 'entrou', c.entrou, 'sobrou', Math.round(c.sobrou), 'chamar', paraChamar(resumir(b)).length, 'hoje', b.horas.filter(h => h.dia === b.criado).length, 'amanhã', b.horas.filter(h => h.dia === somaDias(b.criado, 1)).length, 'kB', Math.round(JSON.stringify(b).length / 1024));
    expect(c.sobrou).toBeGreaterThan(0);
  });
});

describe('vagas', () => {
  const cheio = (dia: string) => hora({ id: dia, dia, ini: 480, min: 240, status: 'marcado' });
  it('mostra só quem atende no dia, e só a pessoa pedida', () => {
    const b = base([]);
    expect(vagasDoDia(b, '2026-12-20', 60)).toEqual([]);
    expect(vagasDoDia(b, '2099-12-21', 60).map(x => x.p.id)).toEqual(['p1']);
    expect(vagasDoDia(b, '2099-12-21', 60, 'p2')).toEqual([]);
  });
  it('pula o dia cheio e o que já passou', () => {
    const b = base([cheio('2026-12-21')]);
    expect(proximasVagas(b, '2026-12-21', 0)?.dia).toBe('2026-12-22');
    expect(proximasVagas(base([]), '2026-12-21', 660)?.vagas[0].ini).toBeGreaterThanOrEqual(660);
  });
  it('sem ninguém atendendo, não promete vaga', () => {
    expect(proximasVagas({ ...base([]), profs: [] }, '2026-12-21', 0)).toBeUndefined();
  });
  it('mede quanto de cada hora está tomado, sem contar cancelado', () => {
    const m = movimento(base([hora({ ini: 510, min: 60, status: 'marcado' }), hora({ id: 'x', ini: 660, status: 'cancelado' })]), '2026-12-21');
    expect(m.map(x => x.cheio)).toEqual([0.5, 0.5, 0, 0]);
  });
});

describe('negócios da vitrine', () => {
  it.each(Object.keys(VITRINE))('%s: agenda sem choque, dentro do horário e só em dia de atendimento', chave => {
    const b = gerarExemplo(chave);
    const marcadas = b.horas.filter(h => h.status !== 'cancelado' && h.status !== 'faltou');
    for (const h of marcadas) {
      expect(h.ini >= b.abre && h.ini + h.min <= b.fecha).toBe(true);
      expect(marcadas.some(o => o !== h && o.dia === h.dia && o.profId === h.profId && h.ini < o.ini + o.min && o.ini < h.ini + h.min)).toBe(false);
    }
  });
});
