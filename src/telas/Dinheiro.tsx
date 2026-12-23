import { CalendarCheck, ChevronLeft, ChevronRight, Download, Flame, HandCoins, Plus, Trash2 } from 'lucide-react';
import { useMemo, useState } from 'react';
import { acoes, useLoja } from '../dados/loja';
import { RAMOS } from '../dados/ramos';
import { Abas, Cab, Campo, Capa, Gaveta, Topo, useMesa } from '../pecas';
import { contasDoMes, diaCurto, diaSemana, diasNoMes, dinheiro, doisDig, hoje, MESES, mudaMes, plural, relogio, SEMANA } from '../regras';

const DIAS = ['Domingo', 'Segunda', 'Terça', 'Quarta', 'Quinta', 'Sexta', 'Sábado'];

function FormGasto({ aoFechar }: { aoFechar: () => void }) {
  const [desc, setDesc] = useState('');
  const [valor, setValor] = useState('');
  const [dia, setDia] = useState(hoje);
  const [erro, setErro] = useState('');
  function salvar() {
    const v = Number(valor.replace(/\./g, '').replace(',', '.'));
    if (!desc.trim()) return setErro('Diga com o que foi o gasto.');
    if (!(v > 0)) return setErro('Escreva o valor, por exemplo 150 ou 89,90.');
    acoes.salvarGasto({ desc: desc.trim(), valor: v, dia });
    aoFechar();
  }
  return (
    <Gaveta titulo="Lançar gasto" aoFechar={aoFechar} rodape={<>{erro && <p className="erro" role="alert">{erro}</p>}<button className="botao cheio" onClick={salvar}>Lançar</button></>}>
      <Campo rotulo="Com o quê"><input autoFocus value={desc} onChange={e => setDesc(e.target.value)} placeholder="Aluguel, material, conta de luz" /></Campo>
      <div className="dupla"><Campo rotulo="Valor em reais"><input inputMode="decimal" value={valor} onChange={e => setValor(e.target.value.replace(/[^\d.,]/g, ''))} placeholder="0,00" /></Campo>
        <Campo rotulo="Dia"><input type="date" max={hoje()} value={dia} onChange={e => e.target.value && setDia(e.target.value)} /></Campo></div>
    </Gaveta>
  );
}

export function Dinheiro() {
  const { base, ramoId } = useLoja();
  const { verHora } = useMesa();
  const p = RAMOS[ramoId].p;
  const dia0 = hoje();
  const atual = dia0.slice(0, 7);
  const [mes, setMes] = useState(atual);
  const [lanca, setLanca] = useState(false);
  const [ver, setVer] = useState<'tudo' | 'entrou' | 'saiu'>('tudo');
  const [n, setN] = useState(12);

  const c = useMemo(() => contasDoMes(base, mes), [base, mes]);
  const nomeMes = MESES[Number(mes.slice(5)) - 1];
  const mesAntes = mudaMes(mes, -1);
  const antes = useMemo(() => {
    // no mês corrente, compara só até o mesmo dia do mês passado
    const lim = mes === atual ? dia0.slice(8) : '31';
    const b = { ...base, horas: base.horas.filter(h => h.dia.slice(8) <= lim), gastos: base.gastos.filter(g => g.dia.slice(8) <= lim) };
    return contasDoMes(b, mesAntes);
  }, [base, mes, mesAntes, atual, dia0]);
  const dif = antes.entrou > 0 ? Math.round((c.entrou / antes.entrou - 1) * 100) : undefined;

  const total = diasNoMes(mes);
  const porDia = Array.from({ length: total }, (_, i) => {
    const d = `${mes}-${doisDig(i + 1)}`;
    return { d, e: c.feitas.filter(h => h.dia === d).reduce((s, h) => s + h.preco, 0), g: c.gastos.filter(x => x.dia === d).reduce((s, x) => s + x.valor, 0) };
  });
  const maxE = Math.max(...porDia.map(x => x.e), 1);
  const maxG = Math.max(...porDia.map(x => x.g), 1);
  const escala = Math.max(maxE, maxG);

  const servicos = base.servicos.map(s => {
    const f = c.feitas.filter(h => h.servicoId === s.id);
    return { s, n: f.length, v: f.reduce((t, h) => t + h.preco, 0) };
  }).filter(x => x.n).sort((a, b) => b.v - a.v);

  const calor = useMemo(() => {
    const m = new Map<string, number>();
    for (const h of base.horas) if (h.dia.startsWith(mes) && h.status !== 'cancelado') { const k = `${diaSemana(h.dia)}-${Math.floor(h.ini / 60)}`; m.set(k, (m.get(k) ?? 0) + 1); }
    return m;
  }, [base.horas, mes]);
  const maxC = Math.max(...calor.values(), 1);
  const pico = [...calor].sort((a, b) => b[1] - a[1])[0]?.[0].split('-').map(Number);
  const diasAbertosN = [0, 1, 2, 3, 4, 5, 6].map(d => [d, [...calor].filter(([k]) => k.startsWith(`${d}-`)).reduce((s, [, v]) => s + v, 0)]).filter(([, n]) => n > 0).sort((a, b) => b[1] - a[1]);
  const forte = diasAbertosN[0]?.[0];
  const fraco = diasAbertosN.at(-1)?.[0];
  const doMes = base.horas.filter(h => h.dia.startsWith(mes));
  const quantos = (...ss: string[]) => doMes.filter(h => ss.includes(h.status)).length;
  const virou = [{ t: 'Compareceu', c: 'veio', n: quantos('feito') }, { t: 'Ainda marcado', c: 'marcado', n: quantos('marcado', 'chegou') }, { t: 'Cancelou', c: 'cancelou', n: quantos('cancelado') }, { t: 'Faltou', c: 'faltou', n: quantos('faltou') }];
  const totalV = virou.reduce((s, v) => s + v.n, 0);
  const diasAbertos = [1, 2, 3, 4, 5, 6, 0].filter(d => base.profs.some(x => x.dias.includes(d)));
  const faixa = Array.from({ length: Math.ceil((base.fecha - base.abre) / 60) }, (_, i) => base.abre / 60 + i);

  const movs = [
    ...(ver !== 'saiu' ? c.feitas.map(h => ({ id: h.id, dia: h.dia, ini: h.ini, t: base.servicos.find(s => s.id === h.servicoId)?.nome ?? '', q: base.clientes.find(x => x.id === h.clienteId)?.nome ?? '', v: h.preco, pag: h.pag as string | undefined, gasto: false })) : []),
    ...(ver !== 'entrou' ? c.gastos.map(g => ({ id: g.id, dia: g.dia, ini: 0, t: g.desc, q: 'Gasto', v: -g.valor, pag: undefined, gasto: true })) : []),
  ].sort((a, b) => b.dia.localeCompare(a.dia) || b.ini - a.ini);

  function baixar() {
    const lin = [['Dia', 'Hora', 'O quê', 'Quem', 'Pagamento', 'Valor'], ...movs.map(m => [m.dia.split('-').reverse().join('/'), m.gasto ? '' : relogio(m.ini), m.t, m.q, m.pag ?? '', m.v.toFixed(2).replace('.', ',')])];
    // aspas simples na frente evitam que a planilha execute um texto que comece com = + - @
    const cel = (x: string, i: number) => `"${(i !== 5 && /^[=+\-@]/.test(x) ? `'${x}` : x).replace(/"/g, '""')}"`;
    const url = URL.createObjectURL(new Blob(['\ufeff' + lin.map(l => l.map(cel).join(';')).join('\r\n')], { type: 'text/csv;charset=utf-8' }));
    const a = document.createElement('a');
    a.href = url; a.download = `dinheiro-${mes}.csv`; a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    acoes.avisar('Planilha baixada');
  }

  return (
    <>
      <Topo titulo="Dinheiro">
        <div className="mes"><button className="icone" aria-label="Mês anterior" onClick={() => setMes(mesAntes)}><ChevronLeft /></button><span>{nomeMes} de {mes.slice(0, 4)}</span><button className="icone" aria-label="Próximo mês" disabled={mes >= atual} onClick={() => setMes(mudaMes(mes, 1))}><ChevronRight /></button></div>
        <button className="botao" onClick={() => setLanca(true)}><Plus />Lançar gasto</button>
      </Topo>
      <Capa className="caixa">
        <div className="caixa-num"><h2>{c.sobrou < 0 ? 'Faltou' : 'Sobrou'} em {nomeMes}{mes === atual ? ' até hoje' : ''}</h2><strong className="grande">{dinheiro(Math.abs(Math.round(c.sobrou)))}</strong>
          {dif !== undefined && <p>{dif === 0 ? 'Entrou o mesmo que' : `Entrou ${Math.abs(dif)}% ${dif > 0 ? 'a mais' : 'a menos'} que`} em {MESES[Number(mesAntes.slice(5)) - 1]}{mes === atual ? ', no mesmo período' : ''}</p>}</div>
        <div className="fluxo" style={{ ['--cima' as string]: maxE / escala, ['--baixo' as string]: maxG / escala }} role="img" aria-label={`Entradas e gastos por dia de ${nomeMes}`}>
          {porDia.map((x, i) => <div key={x.d} className={x.d === dia0 ? 'e-hoje' : ''} title={`${diaCurto(x.d)}: entrou ${dinheiro(x.e)}${x.g ? `, gastos de ${dinheiro(x.g)}` : ''}`}><i className={x.e ? 'e' : 'e nada'} style={{ height: `${(x.e / maxE) * 100}%` }} /><i className="g" style={{ height: `${(x.g / maxG) * 100}%` }} />{(i % 5 === 0) && <span>{i + 1}</span>}</div>)}
        </div>
        <p className="legenda"><span><i className="e" />Entrou</span><span><i className="g" />Gastos</span></p>
        <dl className="conta">
          <div><dt>Entrou</dt><dd>{dinheiro(Math.round(c.entrou))}</dd></div><div><dt>Comissões</dt><dd>− {dinheiro(Math.round(c.comissoes))}</dd></div><div><dt>Gastos</dt><dd>− {dinheiro(Math.round(c.saiu))}</dd></div>
          <div><dt>Atendimentos</dt><dd>{c.feitas.length}</dd></div><div><dt>Por atendimento</dt><dd>{dinheiro(c.feitas.length ? Math.round(c.entrou / c.feitas.length) : 0)}</dd></div>
        </dl>
      </Capa>
      <div className="duas">
        <section className="cartao"><Cab I={Flame} t="Quando enche" />
          <table className="calor"><thead><tr><th aria-label="Hora" />{diasAbertos.map(d => <th key={d}>{SEMANA[d]}</th>)}</tr></thead>
            <tbody>{faixa.map(h => <tr key={h}><th>{h}h</th>{diasAbertos.map(d => { const v = calor.get(`${d}-${h}`) ?? 0; const f = v / maxC; return <td key={d}><i style={{ ['--f' as string]: `${Math.round(f * 100)}%` }} className={f > 0.6 ? 'forte' : ''}>{v || ''}</i></td>; })}</tr>)}</tbody></table></section>
        <div className="pilha">
          {pico && <Capa className="cheio-em"><p>Horário mais cheio</p><h2>{DIAS[pico[0]]} às {pico[1]}h</h2>{forte !== undefined && fraco !== undefined && forte !== fraco && <p>O dia mais forte é {DIAS[forte].toLowerCase()}. O mais fraco é {DIAS[fraco].toLowerCase()}, bom pra uma promoção.</p>}</Capa>}
          <section className="cartao"><Cab I={CalendarCheck} t="O que virou cada horário" />
            <div className="virou" aria-hidden>{virou.filter(v => v.n).map(v => <i key={v.t} className={`v-${v.c}`} style={{ flexGrow: v.n }} />)}</div>
            <ul className="virou-lista">{virou.map(v => <li key={v.t}><i className={`v-${v.c}`} /><span>{v.t}</span><b>{v.n}</b><em>{totalV ? Math.round((v.n / totalV) * 100) : 0}%</em></li>)}</ul></section>
        </div>
      </div>
      <section className="cartao"><Cab I={HandCoins} t="O que mais trouxe dinheiro" />
        {servicos.length ? <ul className="origem">{servicos.map(x => <li key={x.s.id}><div><strong>{x.s.nome}</strong><span>{plural(x.n, 'vez', 'vezes')}, {Math.round((x.v / c.entrou) * 100)}% do total</span></div><b>{dinheiro(x.v)}</b><div className="trilho"><i style={{ width: `${(x.v / servicos[0].v) * 100}%` }} /></div></li>)}</ul> : <p className="vazio">Nada entrou neste mês ainda.</p>}</section>
      <section className="cartao movs">
        <header><h2>Movimento</h2><Abas nome="Tipo" valor={ver} aoMudar={v => { setVer(v); setN(12); }} opcoes={[['tudo', 'Tudo'], ['entrou', 'Entrou'], ['saiu', 'Saiu']]} /><button className="botao claro mini" onClick={baixar}><Download />Baixar planilha</button></header>
        {movs.length ? <ul>{movs.slice(0, n).map((m, i) => (
          <li key={m.id} className={m.dia !== movs[i - 1]?.dia ? 'vira' : ''}><time dateTime={m.dia}>{m.dia !== movs[i - 1]?.dia ? diaCurto(m.dia) : ''}</time>
            {m.gasto ? <div><strong>{m.t}</strong><span>{m.q}</span></div> : <button onClick={() => verHora(m.id)}><strong>{m.q}</strong><span>{m.t}</span></button>}
            <span className="pag">{m.pag && `${relogio(m.ini)}, ${m.pag}`}</span><b className={m.gasto ? 'saiu' : ''}>{m.v < 0 ? '− ' : ''}{dinheiro(Math.abs(m.v))}</b>
            {m.gasto ? <button className="icone" aria-label={`Apagar ${m.t}`} onClick={() => acoes.tirarGasto(m.id)}><Trash2 /></button> : <span />}</li>
        ))}</ul> : <p className="vazio">Nenhum movimento. {p.Clientes} atendidos e gastos lançados aparecem aqui.</p>}
        {movs.length > n && <button className="texto mais" onClick={() => setN(n + 40)}>Mostrar mais, de {movs.length}</button>}
      </section>
      {lanca && <FormGasto aoFechar={() => setLanca(false)} />}
    </>
  );
}
