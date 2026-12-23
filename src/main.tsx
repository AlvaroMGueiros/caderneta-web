import { CalendarDays, ChevronsUpDown, ClipboardList, Ellipsis, Globe, LayoutGrid, Search, UserRound, UsersRound, Wallet, type LucideIcon } from 'lucide-react';
import { StrictMode, useEffect, useMemo, useRef, useState, type CSSProperties } from 'react';
import { createRoot } from 'react-dom/client';
import { acoes, useLoja } from './dados/loja';
import { ehExemplo, EXEMPLOS, SO_VITRINE } from './dados/vitrine';
import { doExemplo, doServidor } from './dados/pagina';
import { Gaveta, ir, Logo, Marca, Mesa, troca, useCor, useRota, type Rascunho } from './pecas';
import { aSeguir, hoje, minutoAgora, semAcento, semBaixa, soDigitos } from './regras';
import { Agenda } from './telas/Agenda';
import { Clientes, Ficha } from './telas/Clientes';
import { Comeco } from './telas/Comeco';
import { Dinheiro } from './telas/Dinheiro';
import { Conta, CriarConta, Entrar, SemServidor } from './telas/Entrar';
import { Hoje } from './telas/Hoje';
import { FormHora, VerHora } from './telas/Horario';
import { Marcar } from './telas/Marcar';
import { Equipe, Pagina, Servicos } from './telas/Negocio';
import { Vagas } from './telas/Vagas';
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
  const { modo, chave, ramo, base, aviso } = useLoja();
  const marca = ramo.marca ?? ramo.id;
  const { tela, arg, resto } = useRota();
  const [hora, setHora] = useState<string>();
  const [rasc, setRasc] = useState<Rascunho>();
  const [busca, setBusca] = useState(false);
  const [menu, setMenu] = useState<'negocio' | 'mais'>();
  const pronto = base.servicos.length > 0 && base.profs.length > 0;
  // sem serviço ou sem equipe, marcar leva pros primeiros passos
  const mesa = useMemo(() => ({ marcar: (r: Rascunho = {}) => (pronto ? setRasc(r) : ir('hoje')), verHora: setHora }), [pronto]);
  useCor(ramo);

  // quem chega com um horário apontado já vai pro lugar certo sozinho
  useEffect(() => { if (tela !== 'agenda' || !resto[0]) window.scrollTo(0, 0); }, [tela, arg]);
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
  const falta = aSeguir(base.horas, hoje(), minutoAgora()).filter(h => h.dia === hoje()).length;
  const telas: { r: string; t: string; I: LucideIcon; n?: number; falta?: number }[] = [
    { r: 'hoje', t: 'Hoje', I: LayoutGrid, n: pend }, { r: 'agenda', t: 'Agenda', I: CalendarDays, falta }, { r: 'clientes', t: ramo.p.Clientes, I: UsersRound }, { r: 'dinheiro', t: 'Dinheiro', I: Wallet },
    { r: 'servicos', t: ramo.p.Servicos, I: ClipboardList }, { r: 'equipe', t: 'Equipe', I: UserRound }, { r: 'pagina', t: 'Página de marcação', I: Globe },
  ];

  const avisoEl = <div className="aviso-area" role="status">{aviso && <div className="aviso" key={aviso.n}><span>{aviso.texto}</span>{aviso.desfaz && <button onClick={acoes.desfazer}>Desfazer</button>}{aviso.ver && <button onClick={() => { ir(aviso.ver!); acoes.fecharAviso(aviso.n); }}>Ver na agenda</button>}</div>}</div>;
  const negocio = (sub: boolean) => <button className="negocio" title={modo === 'conta' ? 'Sua conta' : 'Trocar de ramo'} onClick={() => setMenu('negocio')}><i className="selo-ramo" aria-hidden><Marca ramo={marca} /></i><span><strong>{base.negocio}</strong>{sub && <small>{ramo.nome}</small>}</span><ChevronsUpDown /></button>;

  const link = (t: (typeof telas)[number]) => <a key={t.r} href={`#/${t.r}`} aria-current={tela === t.r ? 'page' : undefined} onClick={() => setMenu(undefined)}><t.I /><span>{t.t}</span>{t.n ? <b title="Horários em aberto">{t.n}</b> : !!t.falta && <small title="Ainda vêm hoje">{t.falta}</small>}</a>;

  return (
    <Mesa.Provider value={mesa}>
      <div className="mesa" key={chave}>
        <aside className="lado">
          {negocio(true)}
          <nav aria-label="Principal">{telas.slice(0, 1).map(link)}<p>Dia a dia</p>{telas.slice(1, 4).map(link)}<p>Negócio</p>{telas.slice(4).map(link)}</nav>
          {pronto && <Vagas />}
          <div className="lado-pe"><Logo />{modo === 'exemplo' && (SO_VITRINE ? <span>Exemplo</span> : <button className="texto" onClick={criarConta}>Criar conta</button>)}</div>
        </aside>
        <main className="folha">
          <div className="faixa"><button className="abre-busca" onClick={() => setBusca(true)}><Search /><span>Buscar</span></button><a className="abre-busca" href={base.link ? `#/marcar/${base.link}` : '#/marcar'}><Globe /><span>Ver página do cliente</span></a></div>
          <div className="topo-movel">{negocio(false)}<button className="icone" aria-label="Buscar" onClick={() => setBusca(true)}><Search /></button></div>
          <div className="conteudo">
            {!pronto && ['hoje', 'agenda'].includes(tela) ? <Comeco /> : tela === 'agenda' ? <Agenda key={`${arg}${resto[0]}`} inicial={arg} nova={resto[0]} /> : tela === 'clientes' ? (arg && arg !== 'sumidos' ? <Ficha key={arg} id={arg} /> : <Clientes key={arg} inicial={arg} />) : tela === 'dinheiro' ? <Dinheiro /> : tela === 'servicos' ? <Servicos /> : tela === 'equipe' ? <Equipe /> : tela === 'pagina' ? <Pagina /> : <Hoje />}
          </div>
        </main>
        <nav className="barra" aria-label="Principal">{telas.slice(0, 4).map(t => ({ ...t, t: t.t.split(' ')[0] })).map(link)}<button aria-current={telas.slice(4).some(t => t.r === tela) ? 'page' : undefined} onClick={() => setMenu('mais')}><Ellipsis /><span>Mais</span></button></nav>
      </div>
      {menu === 'negocio' && modo === 'conta' && <Gaveta titulo="Sua conta" aoFechar={() => setMenu(undefined)}><Conta aoFechar={() => setMenu(undefined)} /></Gaveta>}
      {menu === 'negocio' && modo === 'exemplo' && <Gaveta titulo="Ramo do exemplo" aoFechar={() => setMenu(undefined)} rodape={SO_VITRINE ? undefined : <button className="botao cheio" onClick={criarConta}>Criar minha conta</button>}><p className="dica">As palavras, os serviços e a cor da capa mudam junto. Cada um guarda os próprios dados.</p><ul className="ramos">{EXEMPLOS.map(([k, r]) => <li key={k}><button aria-pressed={k === chave} onClick={() => { acoes.verExemplo(k); setMenu(undefined); ir('hoje'); }}><i className="selo-ramo" style={{ '--capa': r.cor.capa, '--destaque': r.cor.destaque } as CSSProperties}><Marca ramo={r.marca ?? r.id} /></i><span><strong>{SO_VITRINE ? r.negocio : r.nome}</strong><small>{SO_VITRINE ? r.nome : `${r.p.Clientes}, ${r.p.Servicos.toLowerCase()}`}</small></span></button></li>)}</ul></Gaveta>}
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
  const { modo, chave, base } = useLoja();
  const { tela, arg, resto } = useRota();
  // quem chega pelo link do negócio não precisa de conta nem espera por ela
  const deFora = tela === 'marcar' && !!arg;
  // #/exemplo/derme abre o painel da Derme; #/exemplo/derme/marcar, a página dela
  const amostra = tela === 'exemplo' && ehExemplo(arg) ? arg : undefined;
  const marcando = !!amostra && resto[0] === 'marcar';
  const destino = resto.join('/') || 'hoje';
  useEffect(() => {
    if (deFora) return;
    if (!amostra) return acoes.abrir();
    acoes.verExemplo(amostra);
    if (!marcando) troca(destino);
  }, [deFora, amostra, marcando, destino]);
  const [, servicoId, dia, ini, profId] = marcando ? resto : [];
  const link = amostra ? undefined : arg ?? base?.link;
  const exemplo = amostra ?? chave;
  const fonte = useMemo(() => (link ? doServidor(link) : doExemplo(exemplo)), [link, exemplo]);

  if (deFora) return <Marcar key={arg} fonte={fonte} />;
  if (marcando) return modo === 'exemplo' && chave === amostra ? <Marcar key={amostra} fonte={fonte} inicio={{ servicoId, dia, ini: Number(ini) || undefined, profId }} /> : null;
  if (modo === 'abrindo') return <p className="abrindo" role="status">Abrindo</p>;
  if (modo === 'semrede') return <SemServidor />;
  if (modo === 'fora') return tela === 'criar' ? <CriarConta /> : <Entrar />;
  return tela === 'marcar' ? <Marcar key={chave} fonte={fonte} /> : <Painel />;
}

createRoot(document.getElementById('raiz')!).render(<StrictMode><App /></StrictMode>);
