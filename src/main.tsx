import { CalendarDays, ChevronsUpDown, ClipboardList, Ellipsis, Globe, LayoutGrid, Search, UserRound, UsersRound, Wallet } from 'lucide-react';
import { StrictMode, useEffect, useMemo, useRef, useState, type CSSProperties } from 'react';
import { createRoot } from 'react-dom/client';
import { acoes, useLoja } from './dados/loja';
import { LISTA_RAMOS, RAMOS } from './dados/ramos';
import { doExemplo, doServidor } from './dados/pagina';
import { Gaveta, ir, Marca, Mesa, useCor, useRota, type Rascunho } from './pecas';
import { hoje, minutoAgora, semAcento, semBaixa, soDigitos } from './regras';
import { Agenda } from './telas/Agenda';
import { Clientes, Ficha } from './telas/Clientes';
import { Comeco } from './telas/Comeco';
import { Dinheiro } from './telas/Dinheiro';
import { Conta, CriarConta, Entrar, SemServidor } from './telas/Entrar';
import { Hoje } from './telas/Hoje';
import { FormHora, VerHora } from './telas/Horario';
import { Marcar } from './telas/Marcar';
import { Equipe, Pagina, Servicos } from './telas/Negocio';
import './estilo.css';

function Busca({ telas, aoFechar }: { telas: { r: string; t: string }[]; aoFechar: () => void }) {
  const { base } = useLoja();
  const [q, setQ] = useState('');
  const [i, setI] = useState(0);
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => { const d = ref.current!; if (!d.open) d.showModal(); return () => d.close(); }, []);
  const achados = useMemo(() => {
    const b = semAcento(q.trim());
    const d = soDigitos(q);
    const ts = telas.filter(t => semAcento(t.t).includes(b)).map(t => ({ r: t.r, t: t.t, s: 'Tela' }));
    const cs = b.length < 2 ? [] : base.clientes.filter(c => semAcento(c.nome).includes(b) || (c.extra && semAcento(c.extra).includes(b)) || (d.length > 3 && soDigitos(c.tel).includes(d))).slice(0, 7).map(c => ({ r: `clientes/${c.id}`, t: c.nome, s: c.extra ? `${c.extra}, ${c.tel}` : c.tel }));
    return b ? [...cs, ...ts] : ts;
  }, [q, telas, base.clientes]);
  const vai = (r?: string) => { if (r) { ir(r); aoFechar(); } };
  return (
    <dialog ref={ref} className="paleta" aria-label="Buscar" onCancel={e => { e.preventDefault(); aoFechar(); }} onMouseDown={e => { if (e.target === ref.current) aoFechar(); }}>
      <div><label className="busca"><Search /><input autoFocus aria-label="Buscar pessoa ou tela" placeholder="Pessoa, telefone ou tela" value={q} onChange={e => { setQ(e.target.value); setI(0); }}
        onKeyDown={e => { if (e.key === 'ArrowDown') { e.preventDefault(); setI(Math.min(i + 1, achados.length - 1)); } if (e.key === 'ArrowUp') { e.preventDefault(); setI(Math.max(i - 1, 0)); } if (e.key === 'Enter') vai(achados[i]?.r); }} /></label>
        <ul>{achados.map((a, k) => <li key={a.r}><button className={k === i ? 'foco' : ''} onMouseEnter={() => setI(k)} onClick={() => vai(a.r)}><strong>{a.t}</strong><span>{a.s}</span></button></li>)}{!achados.length && <li className="vazio">Nada com “{q}”.</li>}</ul></div>
    </dialog>
  );
}

function Painel() {
  const { modo, ramoId, base, aviso } = useLoja();
  const ramo = RAMOS[ramoId];
  const { tela, arg } = useRota();
  const [hora, setHora] = useState<string>();
  const [rasc, setRasc] = useState<Rascunho>();
  const [busca, setBusca] = useState(false);
  const [menu, setMenu] = useState<'negocio' | 'mais'>();
  const pronto = base.servicos.length > 0 && base.profs.length > 0;
  // sem serviço ou sem equipe, marcar leva pros primeiros passos
  const mesa = useMemo(() => ({ marcar: (r: Rascunho = {}) => (pronto ? setRasc(r) : ir('hoje')), verHora: setHora }), [pronto]);
  useCor(ramoId);

  useEffect(() => { window.scrollTo(0, 0); }, [tela, arg]);
  useEffect(() => {
    const f = (e: KeyboardEvent) => { if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); setBusca(true); } };
    window.addEventListener('keydown', f);
    return () => window.removeEventListener('keydown', f);
  }, []);
  useEffect(() => {
    if (!aviso) return;
    const t = setTimeout(() => acoes.fecharAviso(aviso.n), aviso.desfaz ? 7000 : 3500);
    return () => clearTimeout(t);
  }, [aviso]);


  const pend = semBaixa(base.horas, hoje(), minutoAgora()).length;
  const telas = [
    { r: 'hoje', t: 'Hoje', I: LayoutGrid, n: pend }, { r: 'agenda', t: 'Agenda', I: CalendarDays }, { r: 'clientes', t: ramo.p.Clientes, I: UsersRound }, { r: 'dinheiro', t: 'Dinheiro', I: Wallet },
    { r: 'servicos', t: ramo.p.Servicos, I: ClipboardList }, { r: 'equipe', t: 'Equipe', I: UserRound }, { r: 'pagina', t: 'Página de marcação', I: Globe },
  ];

  const avisoEl = <div className="aviso-area" role="status">{aviso && <div className="aviso" key={aviso.n}><span>{aviso.texto}</span>{aviso.desfaz && <button onClick={acoes.desfazer}>Desfazer</button>}</div>}</div>;
  const negocio = (sub: boolean) => <button className="negocio" title={modo === 'conta' ? 'Sua conta' : 'Trocar de ramo'} onClick={() => setMenu('negocio')}><i className="selo-ramo" aria-hidden><Marca ramo={ramoId} /></i><span><strong>{base.negocio}</strong>{sub && <small>{ramo.nome}</small>}</span><ChevronsUpDown /></button>;

  const link = (t: (typeof telas)[number]) => <a key={t.r} href={`#/${t.r}`} aria-current={tela === t.r ? 'page' : undefined} onClick={() => setMenu(undefined)}><t.I /><span>{t.t}</span>{!!t.n && <b title="Horários em aberto">{t.n}</b>}</a>;

  return (
    <Mesa.Provider value={mesa}>
      <div className="mesa" key={ramoId}>
        <aside className="lado">
          {negocio(true)}
          <nav aria-label="Principal">{telas.slice(0, 1).map(link)}<p>Dia a dia</p>{telas.slice(1, 4).map(link)}<p>Negócio</p>{telas.slice(4).map(link)}</nav>
          {modo === 'exemplo' && <div className="versao"><p>Dados de exemplo</p><button className="texto" onClick={criarConta}>Criar minha conta</button></div>}
        </aside>
        <main className="folha">
          <div className="faixa"><button className="abre-busca" onClick={() => setBusca(true)}><Search /><span>Buscar</span></button><a className="abre-busca" href={base.link ? `#/marcar/${base.link}` : '#/marcar'}><Globe /><span>Ver página do cliente</span></a></div>
          <div className="topo-movel">{negocio(false)}<button className="icone" aria-label="Buscar" onClick={() => setBusca(true)}><Search /></button></div>
          <div className="conteudo">
            {!pronto && ['hoje', 'agenda'].includes(tela) ? <Comeco /> : tela === 'agenda' ? <Agenda /> : tela === 'clientes' ? (arg && arg !== 'sumidos' ? <Ficha key={arg} id={arg} /> : <Clientes key={arg} inicial={arg} />) : tela === 'dinheiro' ? <Dinheiro /> : tela === 'servicos' ? <Servicos /> : tela === 'equipe' ? <Equipe /> : tela === 'pagina' ? <Pagina /> : <Hoje />}
          </div>
        </main>
        <nav className="barra" aria-label="Principal">{telas.slice(0, 4).map(t => ({ ...t, t: t.t.split(' ')[0] })).map(link)}<button aria-current={telas.slice(4).some(t => t.r === tela) ? 'page' : undefined} onClick={() => setMenu('mais')}><Ellipsis /><span>Mais</span></button></nav>
      </div>
      {menu === 'negocio' && modo === 'conta' && <Gaveta titulo="Sua conta" aoFechar={() => setMenu(undefined)}><Conta aoFechar={() => setMenu(undefined)} /></Gaveta>}
      {menu === 'negocio' && modo === 'exemplo' && <Gaveta titulo="Ramo do exemplo" aoFechar={() => setMenu(undefined)} rodape={<button className="botao cheio" onClick={criarConta}>Criar minha conta</button>}><p className="dica">As palavras, os serviços e a cor da capa mudam junto. Cada ramo guarda os próprios dados.</p><ul className="ramos">{LISTA_RAMOS.map(r => <li key={r.id}><button aria-pressed={r.id === ramoId} onClick={() => { acoes.ramo(r.id); setMenu(undefined); ir('hoje'); }}><i className="selo-ramo" style={{ '--capa': r.cor.capa, '--destaque': r.cor.destaque } as CSSProperties}><Marca ramo={r.id} /></i><span><strong>{r.nome}</strong><small>{r.p.Clientes}, {r.p.Servicos.toLowerCase()}</small></span></button></li>)}</ul></Gaveta>}
      {menu === 'mais' && <Gaveta titulo="Mais" aoFechar={() => setMenu(undefined)}><nav className="mais-nav">{telas.slice(4).map(link)}</nav></Gaveta>}
      {hora && <VerHora id={hora} aoFechar={() => setHora(undefined)} />}
      {rasc && <FormHora rascunho={rasc} aoFechar={() => setRasc(undefined)} />}
      {busca && <Busca telas={telas} aoFechar={() => setBusca(false)} />}
      {avisoEl}
    </Mesa.Provider>
  );
}

const criarConta = () => { ir('criar'); acoes.sairDoExemplo(); };

/** Decide o que abrir: a página de quem marca, a porta de entrada ou o painel. */
function App() {
  const { modo, ramoId, base } = useLoja();
  const { tela, arg } = useRota();
  // quem chega pelo link do negócio não precisa de conta nem espera por ela
  const deFora = tela === 'marcar' && !!arg;
  useEffect(() => { if (!deFora) acoes.abrir(); }, [deFora]);
  const link = arg ?? base?.link;
  const fonte = useMemo(() => (link ? doServidor(link) : doExemplo(ramoId)), [link, ramoId]);

  if (deFora) return <Marcar key={arg} fonte={fonte} />;
  if (modo === 'abrindo') return <p className="abrindo" role="status">Abrindo</p>;
  if (modo === 'semrede') return <SemServidor />;
  if (modo === 'fora') return tela === 'criar' ? <CriarConta /> : <Entrar />;
  return tela === 'marcar' ? <Marcar key={ramoId} fonte={fonte} /> : <Painel />;
}

createRoot(document.getElementById('raiz')!).render(<StrictMode><App /></StrictMode>);
