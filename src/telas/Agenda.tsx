import { CalendarPlus, ChevronLeft, ChevronRight } from 'lucide-react';
import { useEffect, useMemo, useRef, useState, type DragEvent, type MouseEvent } from 'react';
import { acoes, useLoja } from '../dados/loja';
import { Abas, Capa, Topo, useMesa } from '../pecas';
import { aSeguir, diaPorExtenso, diaSemana, diasNoMes, dinheiro, doisDig, expediente, hoje, MESES, mudaMes, paraData, plural, primeiroNome, quando, relogio, SEMANA, somaDias } from '../regras';
import { useAgora } from './Hoje';

const PX = 1.3; // altura de um minuto

/** Aberta por um aviso, já vem no dia certo e mostra qual horário é o novo. */
export function Agenda({ inicial, nova }: { inicial?: string; nova?: string }) {
  const { base } = useLoja();
  const { marcar, verHora } = useMesa();
  const [dia, setDia] = useState(() => (inicial && /^\d{4}-\d\d-\d\d$/.test(inicial) ? inicial : hoje()));
  const achada = useRef<HTMLButtonElement>(null);
  // scrollIntoView rolaria também a página que mostra a agenda dentro de um quadro
  useEffect(() => {
    const el = achada.current;
    if (!el) return;
    const r = el.getBoundingClientRect();
    scrollBy({ top: r.top - (innerHeight - r.height) / 2 });
    const grade = el.closest('.grade-rola');
    if (grade) grade.scrollLeft += r.left - grade.getBoundingClientRect().left - 60;
  }, []);
  const [quem, setQuem] = useState('todos');
  const [mira, setMira] = useState<{ prof: string; ini: number }>();
  const agora = useAgora();

  const seg = somaDias(dia, -((diaSemana(dia) + 6) % 7));
  const semana = Array.from({ length: 7 }, (_, i) => somaDias(seg, i));
  const ativas = base.horas.filter(h => h.status !== 'cancelado');
  const doDia = ativas.filter(h => h.dia === dia);
  const profs = base.profs.filter(p => quem === 'todos' || p.id === quem);
  const { abre, fecha } = expediente(base, doDia);
  const horas = Array.from({ length: Math.floor((fecha - abre) / 60) + 1 }, (_, i) => abre + i * 60);
  const altura = (fecha - abre) * PX;

  const minutoDe = (e: MouseEvent | DragEvent, folga = 0) => {
    const r = e.currentTarget.getBoundingClientRect();
    return Math.max(base.abre, abre + Math.round((e.clientY - r.top - folga) / PX / 15) * 15);
  };
  function soltar(e: DragEvent, profId: string) {
    e.preventDefault();
    setMira(undefined);
    const [id, folga] = e.dataTransfer.getData('text/plain').split('|');
    const h = base.horas.find(x => x.id === id);
    if (!h) return;
    const ini = Math.min(minutoDe(e, Number(folga)), base.fecha - h.min);
    if (ini === h.ini && profId === h.profId) return;
    void acoes.tenta(acoes.salvarHora({ ...h, profId, ini }, `Mudou para ${relogio(ini)}`));
  }

  // o destaque: a próxima pessoa e quem vem depois dela
  const fila = aSeguir(base.horas, hoje(), agora).filter(h => quem === 'todos' || h.profId === quem);
  const nomeDe = (id: string) => base.clientes.find(c => c.id === id)?.nome ?? '';
  const prox = fila[0];
  const depois = prox ? fila.slice(1).filter(h => h.dia === prox.dia).slice(0, 4) : [];

  const mes = dia.slice(0, 7);
  const vazios = diaSemana(`${mes}-01`);
  const diasDoMes = Array.from({ length: diasNoMes(mes) }, (_, k) => `${mes}-${doisDig(k + 1)}`);
  const conta = useMemo(() => { const m = new Map<string, number>(); for (const h of base.horas) if (h.status !== 'cancelado') m.set(h.dia, (m.get(h.dia) ?? 0) + 1); return m; }, [base.horas]);
  const atende = (d: string) => base.profs.some(p => p.dias.includes(diaSemana(d)));
  const vaiMes = (n: number) => { const m = mudaMes(mes, n); setDia(`${m}-${doisDig(Math.min(Number(dia.slice(8)), diasNoMes(m)))}`); };

  return (
    <>
      <Topo titulo="Agenda">
        {dia !== hoje() && <button className="botao claro" onClick={() => setDia(hoje())}>Voltar pra hoje</button>}
        <button className="botao" onClick={() => marcar({ dia: dia < hoje() ? hoje() : dia, profId: quem === 'todos' ? undefined : quem })}><CalendarPlus />Marcar horário</button>
      </Topo>
      <Abas nome="Profissional" valor={quem} aoMudar={setQuem} opcoes={[['todos', 'Todos'], ...base.profs.map(p => [p.id, p.nome] as [string, string])]} />
      <div className="agenda-grade">
        <div className="agenda-lado">
          <Capa className="proximos">
            {prox ? <button onClick={() => verHora(prox.id)}><span>{prox.status === 'chegou' ? 'Já chegou' : 'A seguir'}{prox.dia === hoje() ? '' : `, ${quando(prox.dia)}`}</span><strong className="grande">{relogio(prox.ini)}</strong><h2>{nomeDe(prox.clienteId)}</h2><p>{base.servicos.find(s => s.id === prox.servicoId)?.nome} com {primeiroNome(base.profs.find(x => x.id === prox.profId)?.nome ?? '')}</p></button> : <p>Ninguém marcado daqui pra frente</p>}
            {depois.length > 0 && <ul>{depois.map(h => <li key={h.id}><button onClick={() => verHora(h.id)}><span>{relogio(h.ini)}</span><strong>{nomeDe(h.clienteId)}</strong></button></li>)}</ul>}
          </Capa>
          <section className="cartao calendario">
            <header><button className="icone" aria-label="Mês anterior" onClick={() => vaiMes(-1)}><ChevronLeft /></button><h2>{MESES[Number(mes.slice(5)) - 1]} {mes.slice(0, 4)}</h2><button className="icone" aria-label="Próximo mês" onClick={() => vaiMes(1)}><ChevronRight /></button></header>
            <div className="cal-dias">{SEMANA.map(s => <span key={s}>{s}</span>)}{Array.from({ length: vazios }, (_, k) => <i key={k} />)}
              {diasDoMes.map(d => <button key={d} aria-pressed={d === dia} aria-label={`${Number(d.slice(8))} de ${MESES[Number(d.slice(5, 7)) - 1]}, ${plural(conta.get(d) ?? 0, 'horário', 'horários')}`} className={`${d === hoje() ? 'e-hoje' : ''}${atende(d) ? '' : ' fechado'}`} onClick={() => setDia(d)}><b>{Number(d.slice(8))}</b><small>{conta.get(d) ?? ''}</small></button>)}</div>
          </section>
        </div>
      <section className="cartao grade" style={{ ['--cols' as string]: profs.length }}>
        <div className="grade-cab">
          <button className="icone cheio-cinza" aria-label="Semana anterior" onClick={() => setDia(somaDias(dia, -7))}><ChevronLeft /></button><button className="icone cheio-cinza" aria-label="Próxima semana" onClick={() => setDia(somaDias(dia, 7))}><ChevronRight /></button>
          <div><h2>{diaPorExtenso(dia)}</h2><p>{doDia.length ? `${plural(doDia.length, 'horário', 'horários')}, ${dinheiro(doDia.filter(h => h.status !== 'faltou').reduce((s, h) => s + h.preco, 0))}` : 'Nada marcado'}</p></div>
        </div>
        <div className="semana">{semana.map(d => (
          <button key={d} className={`dia-sem${d === hoje() ? ' e-hoje' : ''}`} aria-pressed={d === dia} onClick={() => setDia(d)}>
            <span>{SEMANA[diaSemana(d)]}</span><strong>{paraData(d).getDate()}</strong><small>{conta.get(d) || (atende(d) ? 'livre' : 'fechado')}</small>
          </button>
        ))}</div>
        <div className="grade-rola">
        <div className="grade-topo"><span />{profs.map(p => <div key={p.id}><strong>{p.nome}</strong><span>{p.dias.includes(diaSemana(dia)) ? plural(doDia.filter(h => h.profId === p.id).length, 'horário', 'horários') : 'Folga'}</span></div>)}</div>
        <div className="grade-corpo" style={{ height: altura }}>
          <div className="grade-horas" aria-hidden>{horas.slice(0, -1).map(m => <span key={m} style={{ top: (m - abre) * PX }}>{relogio(m)}</span>)}</div>
          {profs.map(p => {
            const folga = !p.dias.includes(diaSemana(dia));
            return (
              <div key={p.id} className={`coluna${folga ? ' folga' : ''}`} style={{ ['--hora' as string]: `${60 * PX}px` }}
                onClick={e => { if (e.target === e.currentTarget && !folga && dia >= hoje()) marcar({ dia, profId: p.id, ini: Math.floor(minutoDe(e) / 30) * 30 }); }}
                onDragOver={e => { if (!folga) { e.preventDefault(); const ini = minutoDe(e); if (mira?.ini !== ini || mira.prof !== p.id) setMira({ prof: p.id, ini }); } }}
                onDrop={e => soltar(e, p.id)}>
                {doDia.filter(h => h.profId === p.id).map(h => {
                  const c = base.clientes.find(x => x.id === h.clienteId);
                  const movel = h.status === 'marcado';
                  return (
                    <button key={h.id} ref={h.id === nova ? achada : undefined} className={`hora b-${h.status}${h.id === nova ? ' nova' : ''}${h.min < 35 ? ' curta' : ''}${h.min < 25 ? ' minima' : ''}${h.status === 'faltou' && doDia.some(o => o.id !== h.id && o.profId === h.profId && o.status !== 'faltou' && o.ini < h.ini + h.min && h.ini < o.ini + o.min) ? ' de-lado' : ''}`} draggable={movel} style={{ top: (h.ini - abre) * PX + 1, height: h.min * PX - 3 }}
                      onDragStart={e => e.dataTransfer.setData('text/plain', `${h.id}|${Math.round(e.clientY - e.currentTarget.getBoundingClientRect().top)}`)} onDragEnd={() => setMira(undefined)}
                      onClick={() => verHora(h.id)}>
                      <strong>{relogio(h.ini)} {c?.nome}</strong><span>{base.servicos.find(s => s.id === h.servicoId)?.nome}{h.status === 'faltou' ? '. Faltou' : h.status === 'chegou' ? '. Já chegou' : ''}</span>
                    </button>
                  );
                })}
                {dia === hoje() && agora > abre && agora < fecha && <b className="agora" style={{ top: (agora - abre) * PX }} />}
              </div>
            );
          })}
        </div>
        </div>
      </section>
      </div>
      <p className="dica">Clique num espaço vazio pra marcar. No computador, arraste um horário pra mudar de hora ou de profissional.</p>
    </>
  );
}
