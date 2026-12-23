import { useMemo, useState } from 'react';
import { acoes, useLoja } from '../dados/loja';
import { RAMOS } from '../dados/ramos';
import type { Pagamento } from '../dados/tipos';
import { Campo, Erro, Gaveta, ir, linkZap, Salvar, useEnvio, useMesa, type Rascunho } from '../pecas';
import { diaSemana, dinheiro, duracao, formataTel, fraseDoRitmo, hoje, livres, minutoAgora, plural, primeiroNome, quando, relogio, resumir, semAcento, soDigitos, somaDias } from '../regras';

/** Marcar um horário novo ou remarcar um que já existe. */
export function FormHora({ rascunho, aoFechar }: { rascunho: Rascunho; aoFechar: () => void }) {
  const { base, ramoId } = useLoja();
  const p = RAMOS[ramoId].p;
  const antiga = rascunho.id ? base.horas.find(h => h.id === rascunho.id) : undefined;

  const [clienteId, setCliente] = useState(rascunho.clienteId ?? antiga?.clienteId ?? '');
  const [busca, setBusca] = useState('');
  const [tel, setTel] = useState('');
  const [criando, setCriando] = useState(false);
  const [servicoId, setServico] = useState(rascunho.servicoId ?? antiga?.servicoId ?? base.servicos[0]?.id ?? '');
  const [dia, setDia] = useState(rascunho.dia ?? antiga?.dia ?? hoje());
  const [profId, setProf] = useState(rascunho.profId ?? antiga?.profId ?? base.profs.find(x => x.dias.includes(diaSemana(dia)))?.id ?? base.profs[0]?.id ?? '');
  const [ini, setIni] = useState<number | undefined>(rascunho.ini ?? antiga?.ini);
  const envio = useEnvio();
  const { setErro } = envio;

  const cliente = base.clientes.find(c => c.id === clienteId);
  const servico = base.servicos.find(s => s.id === servicoId);
  const prof = base.profs.find(x => x.id === profId);

  const achados = useMemo(() => {
    const q = semAcento(busca.trim());
    if (q.length < 2) return [];
    const d = soDigitos(busca);
    return base.clientes.filter(c => semAcento(c.nome).includes(q) || (c.extra && semAcento(c.extra).includes(q)) || (d.length > 3 && soDigitos(c.tel).includes(d))).slice(0, 5);
  }, [busca, base.clientes]);

  // quem só remarca fica com a duração combinada
  const min = antiga?.servicoId === servicoId ? antiga.min : servico?.min ?? 0;
  const horarios = useMemo(() => {
    if (!prof || !min) return [];
    const semEla = antiga ? { ...base, horas: base.horas.filter(h => h.id !== antiga.id) } : base;
    const l = livres(semEla, prof, dia, min, dia === hoje() ? minutoAgora() - 15 : dia < hoje() ? 1e9 : -1);
    // horário clicado na agenda pode cair fora da meia hora cheia
    if (ini !== undefined && ini % 30 && livres(semEla, prof, dia, min, -1, 15).includes(ini)) l.push(ini);
    return l.sort((a, b) => a - b);
  }, [base, prof, min, dia, antiga, ini]);

  function salvar() {
    if (!cliente && !(criando && busca.trim().length > 2)) return setErro('Escolha ou cadastre quem vai ser atendido.');
    if (!servico || !prof) return setErro('Escolha o que vai ser feito e com quem.');
    if (ini === undefined || !horarios.includes(ini)) return setErro('Escolha um horário livre.');
    void envio.envia(async () => {
      let quem = cliente;
      // já deixa escolhido: se o horário falhar, a segunda tentativa não cadastra de novo
      if (!quem) { quem = await acoes.salvarCliente({ nome: busca.trim(), tel, nota: '' }); setCliente(quem.id); }
      await acoes.salvarHora({ id: antiga?.id, clienteId: quem.id, servicoId, profId, dia, ini }, antiga ? 'Horário remarcado' : `Marcado para ${quando(dia)}, às ${relogio(ini)}`);
      aoFechar();
    });
  }

  return (
    <Gaveta titulo={antiga ? 'Remarcar' : 'Marcar horário'} aoFechar={aoFechar} rodape={<Salvar e={envio} ao={salvar}>{antiga ? 'Salvar mudança' : 'Marcar'}{ini !== undefined && horarios.includes(ini) ? ` às ${relogio(ini)}` : ''}</Salvar>}>
      {cliente ? (
        <div className="escolhido"><div><strong>{cliente.nome}</strong><span>{cliente.extra ? `${cliente.extra}, ${cliente.tel}` : cliente.tel}</span></div>{!antiga && <button className="texto" onClick={() => { setCliente(''); setBusca(''); }}>Trocar</button>}</div>
      ) : (
        <div className="procura">
          <Campo rotulo={p.extra ? 'Nome, pet ou telefone' : 'Nome ou telefone'}><input autoFocus value={busca} onChange={e => { setBusca(e.target.value); setErro(''); setCriando(false); }} placeholder="Comece a digitar" /></Campo>
          {!criando && busca.trim().length > 1 && (
            <ul className="achados">
              {achados.map(c => <li key={c.id}><button onClick={() => { setCliente(c.id); setErro(''); }}><strong>{c.nome}</strong><span>{c.extra ? `${c.extra}, ${c.tel}` : c.tel}</span></button></li>)}
              <li><button className="novo" onClick={() => setCriando(true)}>Cadastrar “{busca.trim()}”</button></li>
            </ul>
          )}
          {criando && <Campo rotulo="WhatsApp" ajuda="Pode deixar em branco e completar depois"><input inputMode="tel" autoFocus value={tel} onChange={e => setTel(formataTel(e.target.value))} placeholder="(87) 90000-0000" /></Campo>}
        </div>
      )}
      <Campo rotulo={p.servico.charAt(0).toUpperCase() + p.servico.slice(1)}>
        <select value={servicoId} onChange={e => setServico(e.target.value)}>{base.servicos.map(s => <option key={s.id} value={s.id}>{s.nome}, {duracao(s.min)}, {dinheiro(s.preco)}</option>)}</select>
      </Campo>
      <div className="dupla">
        <Campo rotulo="Com quem"><select value={profId} onChange={e => setProf(e.target.value)}>{base.profs.map(x => <option key={x.id} value={x.id}>{x.nome}</option>)}</select></Campo>
        <Campo rotulo="Dia"><input type="date" value={dia} min={hoje()} onChange={e => e.target.value && setDia(e.target.value)} /></Campo>
      </div>
      <div className="campo"><span>Horários livres {quando(dia)}</span>
        {horarios.length ? (
          <div className="chips">{horarios.map(t => <button key={t} aria-pressed={t === ini} onClick={() => { setIni(t); setErro(''); }}>{relogio(t)}</button>)}</div>
        ) : (
          <div className="sem-vaga"><p>{prof && !prof.dias.includes(diaSemana(dia)) ? `${primeiroNome(prof.nome)} não atende nesse dia.` : 'Não sobrou horário nesse dia.'}</p><button className="texto" onClick={() => setDia(somaDias(dia, 1))}>Ver o dia seguinte</button></div>
        )}
      </div>
    </Gaveta>
  );
}

/** Um horário já marcado: chegada, conclusão, falta, remarcação. */
export function VerHora({ id, aoFechar }: { id: string; aoFechar: () => void }) {
  const { base, ramoId } = useLoja();
  const { marcar } = useMesa();
  const [pagando, setPagando] = useState(false);
  const envio = useEnvio();
  const h = base.horas.find(x => x.id === id);
  const c = base.clientes.find(x => x.id === h?.clienteId);
  const r = useMemo(() => (c ? resumir({ ...base, clientes: [c] })[0] : undefined), [base, c]);
  if (!h || !c || !r) return null;
  const s = base.servicos.find(x => x.id === h.servicoId);
  const prof = base.profs.find(x => x.id === h.profId);
  const p = RAMOS[ramoId].p;
  const aberto = h.status === 'marcado' || h.status === 'chegou';
  const muda = (st: Parameters<typeof acoes.status>[1], pag?: Pagamento) => void envio.envia(async () => { await acoes.status(h.id, st, pag); aoFechar(); });
  const jaPodeFechar = h.dia <= hoje();
  const texto = `Oi, ${primeiroNome(c.nome)}! Passando pra lembrar do seu horário ${quando(h.dia)}, às ${relogio(h.ini)}, na ${base.negocio}. Posso confirmar?`;

  return (
    <Gaveta titulo={c.nome} aoFechar={aoFechar} rodape={<><Erro e={envio} />{aberto ? (
      pagando ? (
        <div className="pagar"><span>Como pagou os {dinheiro(h.preco)}?</span><div>{(['Pix', 'Cartão', 'Dinheiro'] as const).map(x => <button key={x} className="botao claro" onClick={() => muda('feito', x)}>{x}</button>)}</div></div>
      ) : jaPodeFechar ? (
        <>
          <button className="botao cheio" onClick={() => setPagando(true)}>Concluir e receber</button>
          <div className="dupla">{h.status === 'marcado' ? <button className="botao claro" onClick={() => muda('chegou')}>Chegou</button> : <button className="botao claro" onClick={() => muda('marcado')}>Ainda não chegou</button>}<button className="botao claro" onClick={() => muda('faltou')}>Faltou</button></div>
        </>
      ) : <a className="botao cheio" href={linkZap(c.tel, texto)} target="_blank" rel="noreferrer">Lembrar pelo WhatsApp</a>
    ) : <button className="botao claro" onClick={() => muda('marcado')}>Voltar pra agenda</button>}</>}>
      <dl className="ficha">
        <div><dt>Quando</dt><dd>{quando(h.dia).replace(/^./, x => x.toUpperCase())}, das {relogio(h.ini)} às {relogio(h.ini + h.min)}</dd></div>
        <div><dt>O quê</dt><dd>{s?.nome ?? 'Serviço apagado'}, {dinheiro(h.preco)}</dd></div>
        <div><dt>Com</dt><dd>{prof?.nome}</dd></div>
        {c.extra && <div><dt>Pet</dt><dd>{c.extra}</dd></div>}
        <div><dt>Situação</dt><dd>{{ marcado: 'Marcado', chegou: 'Já chegou', feito: `Concluído${h.pag ? `, pago com ${h.pag}` : ''}`, faltou: 'Faltou', cancelado: 'Cancelado' }[h.status]}{h.peloLink ? '. Marcou pela página' : ''}</dd></div>
      </dl>
      <div className="lembrete"><p>{fraseDoRitmo(r)}. {r.feitas.length ? `Já são ${plural(r.feitas.length, p.vez, p.vezes)}${r.faltas ? ` e ${plural(r.faltas, 'falta', 'faltas')}` : ''}.` : ''}</p>{c.nota && <p><strong>Anotação:</strong> {c.nota}</p>}</div>
      <div className="linhas-acao">
        <button onClick={() => { aoFechar(); ir(`clientes/${c.id}`); }}>Abrir a ficha</button>
        {aberto && <button onClick={() => { aoFechar(); marcar({ id: h.id }); }}>Remarcar</button>}
        {aberto && jaPodeFechar && c.tel && <a href={linkZap(c.tel, texto)} target="_blank" rel="noreferrer">Escrever no WhatsApp</a>}
        {aberto && <button className="perigo" onClick={() => muda('cancelado')}>Cancelar horário</button>}
      </div>
    </Gaveta>
  );
}
