import { ArrowLeft, CalendarPlus, MessageCircle, Pencil, Search, UserPlus } from 'lucide-react';
import { useMemo, useState } from 'react';
import { acoes, useLoja } from '../dados/loja';
import { RAMOS } from '../dados/ramos';
import type { Cliente } from '../dados/tipos';
import { Abas, Campo, Capa, Gaveta, ir, linkZap, Salvar, Sit, Topo, useEnvio, useMesa } from '../pecas';
import { diaSemana, dinheiro, formataTel, fraseDoRitmo, hoje, maisComum, mensagemDeVolta, MESES, mudaMes, paraData, plural, primeiroNome, quando, relogio, resumir, SEMANA, semAcento, soDigitos } from '../regras';

export function FormCliente({ cliente, aoFechar }: { cliente?: Cliente; aoFechar: () => void }) {
  const { base, ramoId } = useLoja();
  const p = RAMOS[ramoId].p;
  const [nome, setNome] = useState(cliente?.nome ?? '');
  const [tel, setTel] = useState(cliente?.tel ?? '');
  const [extra, setExtra] = useState(cliente?.extra ?? '');
  const [nota, setNota] = useState(cliente?.nota ?? '');
  const e = useEnvio();
  function salvar() {
    if (nome.trim().length < 2) return e.setErro('Escreva o nome.');
    const igual = soDigitos(tel).length > 9 && base.clientes.find(c => c.id !== cliente?.id && soDigitos(c.tel) === soDigitos(tel));
    if (igual) return e.setErro(`Esse telefone já é de ${igual.nome}.`);
    void e.envia(async () => {
      const { id } = await acoes.salvarCliente({ id: cliente?.id, nome: nome.trim(), tel, nota: nota.trim(), ...(p.extra ? { extra: extra.trim() } : {}) }, cliente ? 'Cadastro salvo' : 'Cadastro criado');
      aoFechar();
      if (!cliente) ir(`clientes/${id}`);
    });
  }
  return (
    <Gaveta titulo={cliente ? 'Editar cadastro' : p.novoCliente} aoFechar={aoFechar} rodape={<Salvar e={e} ao={salvar} />}>
      <Campo rotulo="Nome"><input autoFocus value={nome} onChange={x => setNome(x.target.value)} /></Campo>
      <Campo rotulo="WhatsApp"><input inputMode="tel" value={tel} onChange={x => setTel(formataTel(x.target.value))} placeholder="(87) 90000-0000" /></Campo>
      {p.extra && <Campo rotulo={p.extra}><input value={extra} onChange={x => setExtra(x.target.value)} /></Campo>}
      <Campo rotulo="Anotação" ajuda="Aparece na tela de hoje quando a pessoa for a próxima"><textarea rows={4} value={nota} onChange={x => setNota(x.target.value)} /></Campo>
    </Gaveta>
  );
}

type Filtro = 'todos' | 'melhores' | 'sumidos' | 'uma';

export function Clientes({ inicial }: { inicial?: string }) {
  const { base, ramoId } = useLoja();
  const p = RAMOS[ramoId].p;
  const [filtro, setFiltro] = useState<Filtro>(inicial === 'sumidos' ? 'sumidos' : 'todos');
  const [q, setQ] = useState('');
  const [quantos, setQuantos] = useState(25);
  const [novo, setNovo] = useState(false);
  const rs = useMemo(() => resumir(base), [base]);
  const listas = useMemo(() => {
    const nome = [...rs].sort((a, b) => a.cliente.nome.localeCompare(b.cliente.nome, 'pt-BR'));
    return {
      todos: nome,
      melhores: [...rs].filter(r => r.gasto > 0).sort((a, b) => b.gasto - a.gasto).slice(0, 20),
      sumidos: rs.filter(r => !r.proxima && (r.situacao === 'atrasando' || r.situacao === 'sumiu') && r.feitas.length > 1).sort((a, b) => b.gasto - a.gasto),
      uma: nome.filter(r => r.feitas.length === 1),
    };
  }, [rs]);
  const busca = semAcento(q.trim());
  const dig = soDigitos(q);
  const lista = listas[filtro].filter(r => !busca || semAcento(r.cliente.nome).includes(busca) || (r.cliente.extra && semAcento(r.cliente.extra).includes(busca)) || (dig.length > 2 && soDigitos(r.cliente.tel).includes(dig)));

  return (
    <>
      <Topo titulo={p.Clientes} sub={base.clientes.length ? `${base.clientes.length} no cadastro, ${rs.filter(r => r.situacao === 'emdia').length} em dia` : undefined}><button className="botao" onClick={() => setNovo(true)}><UserPlus />{p.novoCliente}</button></Topo>
      <section className="cartao lista">
        <div className="lista-topo">
          <Abas nome="Filtro" valor={filtro} aoMudar={f => { setFiltro(f); setQuantos(25); }} opcoes={[['todos', 'Todos'], ['melhores', 'Quem mais gasta'], ['sumidos', 'Pra chamar', listas.sumidos.length], ['uma', 'Veio uma vez', listas.uma.length]]} />
          <label className="busca"><Search /><input aria-label="Buscar" value={q} onChange={e => { setQ(e.target.value); setQuantos(25); }} placeholder={p.extra ? 'Nome, pet ou telefone' : 'Nome ou telefone'} /></label>
        </div>
        {lista.length ? (
          <table className="tabela">
            <thead><tr><th>Nome</th><th>Situação</th><th className="n">{p.vezes.charAt(0).toUpperCase() + p.vezes.slice(1)}</th><th className="n">Já gastou</th><th>Última vez</th><th>Próxima</th></tr></thead>
            <tbody>{lista.slice(0, quantos).map(r => (
              <tr key={r.cliente.id} onClick={() => ir(`clientes/${r.cliente.id}`)}>
                <td><a href={`#/clientes/${r.cliente.id}`} onClick={e => e.stopPropagation()}>{r.cliente.nome}</a><span>{r.cliente.extra ? `${r.cliente.extra}, ${r.cliente.tel}` : r.cliente.tel}</span></td>
                <td><Sit s={r.situacao} /></td><td className="n">{r.feitas.length}</td><td className="n">{dinheiro(r.gasto)}</td>
                <td>{r.ultima ? (r.diasDesde! < 2 ? quando(r.ultima) : `há ${r.diasDesde} dias`) : <em>nunca</em>}</td>
                <td>{r.proxima ? quando(r.proxima.dia) : <em>sem data</em>}</td>
              </tr>
            ))}</tbody>
          </table>
        ) : <p className="vazio">{!base.clientes.length ? 'O cadastro começa quando você marca o primeiro horário. Se já tem uma lista, pode cadastrar por aqui.' : q ? `Ninguém com “${q}”. Confira a grafia ou cadastre agora.` : { todos: '', melhores: 'Quem gastar primeiro aparece aqui.', sumidos: 'Ninguém passou do tempo de costume.', uma: `Ninguém com uma ${p.vez} só.` }[filtro]}</p>}
        {lista.length > quantos && <button className="texto mais" onClick={() => setQuantos(quantos + 40)}>Mostrar mais, de {lista.length}</button>}
      </section>
      {novo && <FormCliente aoFechar={() => setNovo(false)} />}
    </>
  );
}

export function Ficha({ id }: { id: string }) {
  const { base, ramoId } = useLoja();
  const { marcar, verHora } = useMesa();
  const p = RAMOS[ramoId].p;
  const [edita, setEdita] = useState(false);
  const [tudo, setTudo] = useState(false);
  const cliente = base.clientes.find(c => c.id === id);
  const r = useMemo(() => (cliente ? resumir({ ...base, clientes: [cliente] })[0] : undefined), [base, cliente]);
  if (!cliente || !r) return <><Topo titulo="Cadastro não encontrado" /><button className="botao claro" onClick={() => ir('clientes')}>Ver {p.clientes}</button></>;

  const servico = (sid?: string) => base.servicos.find(s => s.id === sid)?.nome;
  const prof = (pid?: string) => base.profs.find(x => x.id === pid)?.nome;
  const mes0 = hoje().slice(0, 7);
  const meses = Array.from({ length: 7 }, (_, i) => mudaMes(mes0, i - 6)).map(m => ({ m, n: r.feitas.filter(h => h.dia.startsWith(m)).length }));
  const max = Math.max(...meses.map(x => x.n), 1);
  const fav = maisComum(r.feitas.map(h => h.servicoId));
  const favProf = maisComum(r.feitas.map(h => h.profId));
  const favDia = maisComum(r.feitas.map(h => diaSemana(h.dia)));
  // só vale dizer o dia se ele se repete de verdade
  const diaCerto = r.feitas.filter(h => diaSemana(h.dia) === favDia).length / r.feitas.length >= 0.4;
  const favHora = maisComum(r.feitas.map(h => Math.floor(h.ini / 60)));
  const historico = base.horas.filter(h => h.clienteId === id && (h.dia < hoje() || h.status !== 'marcado')).sort((a, b) => b.dia.localeCompare(a.dia) || b.ini - a.ini);
  const maiorAtraso = !r.proxima && (r.situacao === 'atrasando' || r.situacao === 'sumiu');

  return (
    <>
      <button className="texto volta" onClick={() => ir('clientes')}><ArrowLeft />{p.Clientes}</button>
      <Topo titulo={cliente.nome} sub={[cliente.extra && `Pet: ${cliente.extra}`, cliente.tel || 'Sem telefone'].filter(Boolean).join(', ')}>
        <button className="botao claro" onClick={() => setEdita(true)}><Pencil />Editar</button>
        {cliente.tel && <a className="botao claro" target="_blank" rel="noreferrer" href={linkZap(cliente.tel, maiorAtraso ? mensagemDeVolta(cliente.nome, base.negocio, servico(fav)) : undefined)}><MessageCircle />Escrever</a>}
        <button className="botao" onClick={() => marcar({ clienteId: id, servicoId: fav, profId: favProf })}><CalendarPlus />Marcar</button>
      </Topo>
      <div className="ficha-grade">
        <Capa className="ritmo">
          <h2>{fraseDoRitmo(r).replace(/(\d+) dias/, '$1\u00a0dias')}</h2>
          <div className="meses" role="img" aria-label={`Vezes por mês: ${meses.map(x => `${MESES[Number(x.m.slice(5)) - 1]} ${x.n}`).join(', ')}`}>
            {meses.map(x => <div key={x.m}><b>{x.n || ''}</b><i style={{ height: x.n ? 14 + (x.n / Math.max(max, 3)) * 74 : 6 }} className={x.n ? '' : 'zero'} /><span>{MESES[Number(x.m.slice(5)) - 1].slice(0, 3)}</span></div>)}
          </div>
        </Capa>
        <div className="ladrilhos">
          <div className="cartao"><span>Já gastou aqui</span><strong>{dinheiro(r.gasto)}</strong></div>
          <div className="cartao"><span>Por {p.vez}</span><strong>{r.feitas.length ? dinheiro(Math.round(r.gasto / r.feitas.length)) : dinheiro(0)}</strong></div>
          <div className="cartao"><span>{p.vezes.charAt(0).toUpperCase() + p.vezes.slice(1)}</span><strong>{r.feitas.length}</strong></div>
          <div className="cartao"><span>Faltas</span><strong>{r.faltas}</strong></div>
          {r.proxima ? <button className="cartao largo" onClick={() => verHora(r.proxima!.id)}>Próximo horário {quando(r.proxima.dia)}, às {relogio(r.proxima.ini)}</button> : <div className="cartao largo">Nenhum horário marcado</div>}
        </div>
        <section className="cartao historico">
          <h2>Histórico</h2>
          {historico.length ? <ul>{historico.slice(0, tudo ? 200 : 8).map((h, i, l) => (
            <li key={h.id}>{h.dia.slice(0, 7) !== l[i - 1]?.dia.slice(0, 7) && <h3>{MESES[Number(h.dia.slice(5, 7)) - 1]} de {h.dia.slice(0, 4)}</h3>}<button onClick={() => verHora(h.id)}><time dateTime={h.dia}>{Number(h.dia.slice(8))}<span>{SEMANA[diaSemana(h.dia)]}</span></time><div><strong>{servico(h.servicoId)}</strong><span>{relogio(h.ini)} com {primeiroNome(prof(h.profId) ?? '')}</span></div><b className={h.status === 'feito' ? '' : 'fraco'}>{h.status === 'feito' ? dinheiro(h.preco) : h.status === 'faltou' ? 'Faltou' : h.status === 'cancelado' ? 'Cancelou' : 'Em aberto'}</b></button></li>
          ))}</ul> : <p className="vazio">O histórico começa no primeiro atendimento.</p>}
          {historico.length > 8 && !tudo && <button className="texto mais" onClick={() => setTudo(true)}>Ver os {historico.length}</button>}
        </section>
        <div className="pilha">
          <section className="cartao"><h2>Anotação</h2><p className={cliente.nota ? 'nota' : 'vazio'}>{cliente.nota || 'Nada anotado.'}</p><button className="texto" onClick={() => setEdita(true)}>{cliente.nota ? 'Mudar anotação' : 'Anotar algo'}</button></section>
          <section className="cartao"><h2>De costume</h2>
            {r.feitas.length > 1 ? <dl className="ficha">
              <div><dt>Faz</dt><dd>{servico(fav)}</dd></div><div><dt>Com</dt><dd>{prof(favProf)}</dd></div>
              <div><dt>Vem</dt><dd>{diaCerto ? `${['domingo', 'segunda', 'terça', 'quarta', 'quinta', 'sexta', 'sábado'][favDia ?? 0]}, por volta das ${favHora}h` : `por volta das ${favHora}h`}</dd></div>
              <div><dt>Desde</dt><dd>{MESES[paraData(r.feitas[0].dia).getMonth()]} de {r.feitas[0].dia.slice(0, 4)}</dd></div>
            </dl> : <p className="vazio">Depois de {plural(2, p.vez, p.vezes)} dá pra saber o costume.</p>}</section>
        </div>
      </div>
      {edita && <FormCliente cliente={cliente} aoFechar={() => setEdita(false)} />}
    </>
  );
}
