import { CalendarPlus, CalendarRange, ChartNoAxesColumn, CircleCheck, ClockAlert, DoorOpen, Target, TrendingUp, UserRoundSearch, Wallet } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { acoes, useLoja } from '../dados/loja';
import { RAMOS } from '../dados/ramos';
import { Cab, Campo, Capa, Desenho, Gaveta, ir, linkZap, Marca, Salvar, Topo, useEnvio, useMesa } from '../pecas';
import { aSeguir, contasDoMes, deReais, diaCurto, diaPorExtenso, diaSemana, diasNoMes, dinheiro, expediente, fraseDoRitmo, hoje, maisComum, mensagemDeVolta, MESES, minutoAgora, paraChamar, plural, primeiroNome, quando, relogio, resumir, SEMANA, semBaixa, somaDias } from '../regras';

export function useAgora() {
  const [m, set] = useState(minutoAgora);
  useEffect(() => { const t = setInterval(() => set(minutoAgora()), 30_000); return () => clearInterval(t); }, []);
  return m;
}

function FormMeta({ aoFechar }: { aoFechar: () => void }) {
  const { base } = useLoja();
  const [valor, setValor] = useState(base.meta ? String(base.meta) : '');
  const e = useEnvio();
  function salvar() {
    const meta = deReais(valor);
    if (!(meta > 0)) return e.setErro('Escreva um valor, por exemplo 20000.');
    void e.envia(async () => { await acoes.negocio({ meta }, 'Meta salva'); aoFechar(); });
  }
  return (
    <Gaveta titulo="Meta do mês" aoFechar={aoFechar} rodape={<Salvar e={e} ao={salvar}>Salvar meta</Salvar>}>
      <Campo rotulo="Quanto quer que entre, em reais" ajuda="Vale pra todos os meses, até você mudar"><input autoFocus inputMode="decimal" value={valor} onChange={e => setValor(e.target.value.replace(/[^\d.,]/g, ''))} /></Campo>
    </Gaveta>
  );
}

export function Hoje() {
  const { base, ramoId } = useLoja();
  const { marcar, verHora } = useMesa();
  const p = RAMOS[ramoId].p;
  const dia = hoje();
  const agora = useAgora();
  const [mudaMeta, setMudaMeta] = useState(false);
  const resumos = useMemo(() => resumir(base, dia), [base, dia]);
  const porCliente = useMemo(() => new Map(resumos.map(r => [r.cliente.id, r])), [resumos]);
  const servico = (id: string) => base.servicos.find(s => s.id === id)?.nome ?? '';
  const prof = (id: string) => base.profs.find(x => x.id === id)?.nome ?? '';

  const doDia = base.horas.filter(h => h.dia === dia && h.status !== 'cancelado').sort((a, b) => a.ini - b.ini);
  const feitas = doDia.filter(h => h.status === 'feito');
  const faltas = doDia.filter(h => h.status === 'faltou').length;
  const entrou = feitas.reduce((s, h) => s + h.preco, 0);
  const falta = doDia.filter(h => h.status === 'marcado' || h.status === 'chegou').reduce((s, h) => s + h.preco, 0);
  const parte = entrou + falta ? Math.round((entrou / (entrou + falta)) * 100) : 0;
  const fila = aSeguir(base.horas, dia, agora);
  const prox = fila[0];
  const rProx = prox && porCliente.get(prox.clienteId);
  const pend = semBaixa(base.horas, dia, agora);
  const chamar = paraChamar(resumos);
  const aindaHoje = fila.filter(h => h.dia === dia).length;
  const amanha = base.horas.filter(h => h.status === 'marcado' && h.dia > dia).sort((a, b) => a.dia.localeCompare(b.dia))[0]?.dia;

  // quanto entrou em cada dia
  const porDia = useMemo(() => {
    const m = new Map<string, number>();
    for (const h of base.horas) if (h.status === 'feito') m.set(h.dia, (m.get(h.dia) ?? 0) + h.preco);
    return m;
  }, [base.horas]);
  const soma = (ds: string[]) => ds.reduce((s, d) => s + (porDia.get(d) ?? 0), 0);

  const seg = somaDias(dia, -((diaSemana(dia) + 6) % 7));
  const semana = Array.from({ length: 7 }, (_, i) => somaDias(seg, i));
  const naSemana = soma(semana);
  const maxSemana = Math.max(...semana.map(d => porDia.get(d) ?? 0), 1);
  const ateOntem = semana.filter(d => d < dia);
  const antes = soma(ateOntem.map(d => somaDias(d, -7)));
  const difSemana = antes ? Math.round((soma(ateOntem) / antes - 1) * 100) : undefined;

  const mes = dia.slice(0, 7);
  const doMes = contasDoMes(base, mes).entrou;
  const partMeta = base.meta ? Math.min(100, Math.round((doMes / base.meta) * 100)) : 0;
  const restam = diasNoMes(mes) - Number(dia.slice(8));

  const trinta = Array.from({ length: 30 }, (_, i) => somaDias(dia, i - 29));
  const total30 = soma(trinta);
  const max30 = Math.max(...trinta.map(d => porDia.get(d) ?? 0), 1);
  const abertos = trinta.filter(d => porDia.get(d)).length;

  const trabalham = base.profs.filter(x => x.dias.includes(diaSemana(dia)) || doDia.some(h => h.profId === x.id));
  const { abre, fecha } = expediente(base, doDia);
  const larg = fecha - abre;
  const pct = (m: number) => `${((m - abre) / larg) * 100}%`;
  const marcas = Array.from({ length: Math.floor(larg / 60) + 1 }, (_, i) => abre + i * 60);

  const sub = !doDia.length ? 'Nada marcado pra hoje'
    : aindaHoje ? `${plural(doDia.length, 'horário', 'horários')} no dia, ${aindaHoje === 1 ? 'falta 1' : `faltam ${aindaHoje}`}`
      : `${plural(feitas.length, 'atendimento concluído', 'atendimentos concluídos')}. A agenda de hoje acabou.`;

  return (
    <>
      <div className="abertura">
        <Topo titulo={diaPorExtenso(dia)} sub={sub}>
          <button className="botao" onClick={() => marcar()}><CalendarPlus />Marcar horário</button>
          <button className="botao claro" onClick={() => marcar({ dia, ini: Math.ceil(agora / 15) * 15 })}><DoorOpen />Chegou sem hora</button>
        </Topo>
        <Capa className="seguinte">
          {prox && rProx ? (
            <>
              <div className="seg-topo"><span>{prox.status === 'chegou' ? 'Já chegou' : prox.dia === dia && prox.ini <= agora ? 'Agora' : 'A seguir'}</span><span>{prox.dia === dia ? 'Hoje' : quando(prox.dia).replace(/^./, x => x.toUpperCase())}</span></div>
              <div className="seg-meio"><Desenho ramo={ramoId} /><div>
                <strong className="grande">{relogio(prox.ini)}</strong>
                <h2>{rProx.cliente.nome}{rProx.cliente.extra ? ` e ${rProx.cliente.extra}` : ''}</h2>
                <p>{servico(prox.servicoId)} com {primeiroNome(prof(prox.profId))}</p>
                {rProx.cliente.nota && <p className="seg-nota">{rProx.cliente.nota}</p>}
              </div></div>
              <div className="seg-pe"><span>{fila[1] ? `Depois, ${primeiroNome(porCliente.get(fila[1].clienteId)?.cliente.nome ?? '')} ${fila[1].dia === prox.dia ? '' : `${quando(fila[1].dia)} `}às ${relogio(fila[1].ini)}` : ''}</span><button className="botao na-capa" onClick={() => verHora(prox.id)}>Abrir horário</button></div>
            </>
          ) : <div className="seg-meio"><Desenho ramo={ramoId} /><div><h2>Agenda livre</h2><p>Quando alguém marcar, o próximo horário aparece aqui.</p></div></div>}
        </Capa>
      </div>

      <div className="resumo">
        <section className="cartao"><Cab I={Wallet} t="Entrou hoje" para="dinheiro" />
          <strong className="grande">{dinheiro(entrou)}</strong><p>{falta ? `Ainda ${falta === 1 ? 'entra' : 'entram'} ${dinheiro(falta)}` : entrou ? 'O dia já fechou' : 'Nada marcado'}</p>
          <div className="arco"><svg viewBox="0 0 140 78" role="img" aria-label={`${parte}% do previsto pra hoje`}><path d="M12 70a58 58 0 0 1 116 0" pathLength="100" /><path className="cheio" d="M12 70a58 58 0 0 1 116 0" pathLength="100" strokeDasharray={`${parte} 200`} style={parte ? undefined : { display: 'none' }} /></svg><div><b>{parte}%</b><span>do previsto</span></div></div>
        </section>
        <section className="cartao"><Cab I={CircleCheck} t="Atendidos" para="agenda" />
          <strong className="grande">{feitas.length}</strong><p>{doDia.length ? `de ${doDia.length}, ${faltas ? plural(faltas, 'falta', 'faltas') : 'nenhuma falta'}` : 'Nada marcado'}</p>
          <div className="fichas" role="img" aria-label={`${feitas.length} de ${doDia.length} atendidos`}>{doDia.slice(0, 24).map(h => <i key={h.id} className={`f-${h.id === prox?.id ? 'prox' : h.status}`}><Marca ramo={ramoId} /></i>)}</div>
        </section>
        <section className="cartao"><Cab I={ChartNoAxesColumn} t="Na semana" para="dinheiro" />
          <strong className="grande">{dinheiro(naSemana)}</strong><p>{difSemana === undefined ? 'desde segunda' : difSemana === 0 ? 'igual à passada, até ontem' : `${Math.abs(difSemana)}% ${difSemana > 0 ? 'acima' : 'abaixo'} da passada, até ontem`}</p>
          <div className="colunas">{semana.map(d => <div key={d} title={`${diaCurto(d)}: ${dinheiro(porDia.get(d) ?? 0)}`}><i><u style={{ height: `${((porDia.get(d) ?? 0) / maxSemana) * 100}%` }} /></i><span className={d === dia ? 'hoje' : ''}>{SEMANA[diaSemana(d)][0]}<em>{SEMANA[diaSemana(d)].slice(1)}</em></span></div>)}</div>
        </section>
        <section className="cartao"><Cab I={Target} t={`Meta de ${MESES[Number(mes.slice(5)) - 1]}`} />
          {base.meta ? <><strong className="grande">{partMeta}%</strong><p>de {dinheiro(base.meta)}</p>
            <div className="meta"><div className="listra" role="img" aria-label={`${partMeta}% da meta`}><i style={{ width: `${partMeta}%` }} /></div><p>{doMes >= base.meta ? 'Meta batida' : `Faltam ${dinheiro(Math.round(base.meta - doMes))}${restam ? ` em ${plural(restam, 'dia', 'dias')}` : ''}`}</p><button className="texto" onClick={() => setMudaMeta(true)}>Mudar meta</button></div></>
            : <div className="meta"><p>Escolha quanto quer que entre por mês e acompanhe aqui.</p><button className="botao claro mini" onClick={() => setMudaMeta(true)}>Escolher meta</button></div>}
        </section>
      </div>

      {pend.length > 0 && (
        <section className="cartao pendentes">
          <Cab I={ClockAlert} t={pend.length === 1 ? 'Um horário passou e ficou em aberto' : `${pend.length} horários passaram e ficaram em aberto`} />
          <ul>{pend.slice(0, 6).map(h => (
            <li key={h.id}><button className="nome" onClick={() => verHora(h.id)}><strong>{porCliente.get(h.clienteId)?.cliente.nome}</strong><span>{h.dia === dia ? '' : `${quando(h.dia)}, `}{relogio(h.ini)}, {servico(h.servicoId)}</span></button>
              <button className="botao mini" onClick={() => verHora(h.id)}>Veio</button><button className="botao claro mini" onClick={() => acoes.tenta(acoes.status(h.id, 'faltou'))}>Faltou</button></li>
          ))}</ul>
        </section>
      )}

      <section className="cartao regua">
        <Cab I={CalendarRange} t="O dia" para="agenda" />
        {doDia.length ? (
          <div className="regua-rola" ref={el => { if (el && !el.dataset.pronta) { el.dataset.pronta = '1'; el.scrollLeft = (el.scrollWidth * (agora - 90 - abre)) / larg; } }}><div className="regua-corpo">
            <div className="regua-horas" aria-hidden>{marcas.map(m => <span key={m} style={{ left: pct(m) }}>{Math.floor(m / 60)}h</span>)}</div>
            {trabalham.map(x => (
              <div className="regua-linha" key={x.id}><div className="regua-nome"><strong>{primeiroNome(x.nome)}</strong><span>{plural(doDia.filter(h => h.profId === x.id).length, 'horário', 'horários')}</span></div>
                <div className="regua-trilha">{marcas.map(m => <i key={m} style={{ left: pct(m) }} />)}
                  {doDia.filter(h => h.profId === x.id).map(h => {
                    const nome = porCliente.get(h.clienteId)?.cliente.nome ?? '';
                    const fino = h.min < 45;
                    return <button key={h.id} className={`bloco b-${h.status}${h.id === prox?.id ? ' b-prox' : ''}${fino ? ' fino' : ''}`} style={{ left: pct(h.ini), width: `calc(${(h.min / larg) * 100}% - 4px)` }} onClick={() => verHora(h.id)} title={`${relogio(h.ini)}, ${nome}, ${servico(h.servicoId)}`}><strong>{fino ? nome.split(' ').map(x => x[0]).join('') : primeiroNome(nome)}</strong>{!fino && <span>{servico(h.servicoId)}</span>}</button>;
                  })}
                  {agora > abre && agora < fecha && <b className="agora" style={{ left: pct(agora) }} />}
                </div></div>
            ))}
          </div></div>
        ) : <p className="vazio">{amanha ? `O próximo dia com horário marcado é ${quando(amanha)}.` : 'Nenhum horário marcado ainda.'}</p>}
      </section>

      <div className="duas">
        <section className="cartao"><Cab I={TrendingUp} t="Últimos 30 dias" para="dinheiro" />
          <p className="frase"><strong className="grande">{dinheiro(total30)}</strong>{abertos > 0 && <span>média de {dinheiro(Math.round(total30 / abertos))} por dia aberto</span>}</p>
          <div className="colunas trinta">{trinta.map((d, i) => <div key={d} title={`${diaCurto(d)}: ${dinheiro(porDia.get(d) ?? 0)}`}><i><u style={{ height: `${((porDia.get(d) ?? 0) / max30) * 100}%` }} /></i>{(i === 0 || i === 10 || i === 20 || i === 29) && <span>{i === 29 ? 'Hoje' : diaCurto(d)}</span>}</div>)}</div>
        </section>
        <section className="cartao chamar"><Cab I={UserRoundSearch} t="Chame de volta" para="clientes/sumidos" />
          {chamar.length ? <p className="frase"><strong className="grande">{chamar.length}</strong><span>{chamar.length === 1 ? `${p.cliente} passou do tempo de costume` : `${p.clientes} passaram do tempo de costume`}</span></p> : <p className="vazio">Quem passar do tempo de costume aparece aqui, com a mensagem pronta pra enviar.</p>}
          <ul>{chamar.slice(0, 4).map(r => (
            <li key={r.cliente.id}><button className="nome" onClick={() => ir(`clientes/${r.cliente.id}`)}><strong>{r.cliente.nome}</strong><span>{fraseDoRitmo(r).replace('Costuma voltar a cada', 'A cada')}</span></button>
              <a className="botao claro mini" target="_blank" rel="noreferrer" href={linkZap(r.cliente.tel, mensagemDeVolta(r.cliente.nome, base.negocio, servico(maisComum(r.feitas.map(h => h.servicoId)) ?? '')))}>Escrever</a></li>
          ))}</ul>
        </section>
      </div>
      {mudaMeta && <FormMeta aoFechar={() => setMudaMeta(false)} />}
    </>
  );
}
