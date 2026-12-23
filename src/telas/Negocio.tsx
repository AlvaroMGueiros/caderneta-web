import { Copy, ExternalLink, Plus } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { acoes, useLoja } from '../dados/loja';
import { RAMOS } from '../dados/ramos';
import type { Profissional, Servico } from '../dados/tipos';
import { Campo, Capa, Erro, Gaveta, Salvar, Topo, useEnvio } from '../pecas';
import { comissaoDe, contasDoMes, deReais, deRelogio, dinheiro, duracao, hoje, plural, relogio, SEMANA } from '../regras';

export const DURACOES = [15, 20, 25, 30, 40, 45, 50, 60, 75, 90, 120, 150, 180];

function FormServico({ s, aoFechar }: { s?: Servico; aoFechar: () => void }) {
  const [nome, setNome] = useState(s?.nome ?? '');
  const [min, setMin] = useState(s?.min ?? 30);
  const [preco, setPreco] = useState(s ? String(s.preco).replace('.', ',') : '');
  const envio = useEnvio();
  function salvar() {
    const v = deReais(preco);
    if (!nome.trim()) return envio.setErro('Dê um nome.');
    if (!(v >= 0)) return envio.setErro('Escreva o preço.');
    void envio.envia(async () => { await acoes.salvarServico({ id: s?.id, nome: nome.trim(), min, preco: v }); aoFechar(); });
  }
  return (
    <Gaveta titulo={s ? s.nome : 'Adicionar'} aoFechar={aoFechar} rodape={<Salvar e={envio} ao={salvar} />}>
      <Campo rotulo="Nome"><input autoFocus value={nome} onChange={e => setNome(e.target.value)} /></Campo>
      <div className="dupla">
        <Campo rotulo="Duração"><select value={min} onChange={e => setMin(Number(e.target.value))}>{[...new Set([...DURACOES, min])].sort((a, b) => a - b).map(m => <option key={m} value={m}>{duracao(m)}</option>)}</select></Campo>
        <Campo rotulo="Preço em reais"><input inputMode="decimal" value={preco} onChange={e => setPreco(e.target.value.replace(/[^\d.,]/g, ''))} /></Campo>
      </div>
      {s && <p className="dica">O preço novo vale pros próximos horários. O que já foi marcado fica como estava.</p>}
    </Gaveta>
  );
}

export function Servicos() {
  const { base, ramoId } = useLoja();
  const p = RAMOS[ramoId].p;
  const [edita, setEdita] = useState<Servico | 'novo'>();
  const c = contasDoMes(base, hoje().slice(0, 7));
  return (
    <>
      <Topo titulo={p.Servicos}><button className="botao" onClick={() => setEdita('novo')}><Plus />Adicionar</button></Topo>
      <section className="cartao lista"><table className="tabela">
        <thead><tr><th>Nome</th><th className="n">Duração</th><th className="n">Preço</th><th className="n">Por hora de trabalho</th><th className="n">Neste mês</th></tr></thead>
        <tbody>{base.servicos.map(s => (
          <tr key={s.id} onClick={() => setEdita(s)}><td><button onClick={e => { e.stopPropagation(); setEdita(s); }}>{s.nome}</button></td><td className="n">{duracao(s.min)}</td><td className="n">{dinheiro(s.preco)}</td><td className="n">{dinheiro(Math.round((s.preco / s.min) * 60))}</td><td className="n">{plural(c.feitas.filter(h => h.servicoId === s.id).length, 'vez', 'vezes')}</td></tr>
        ))}</tbody>
      </table>{!base.servicos.length && <p className="vazio">Nada cadastrado. Sem isso não dá pra marcar horário.</p>}</section>
      {edita && <FormServico s={edita === 'novo' ? undefined : edita} aoFechar={() => setEdita(undefined)} />}
    </>
  );
}

export interface RascunhoProf { nome: string; papel: string; com: string; dias: number[] }

/** Devolve a pessoa pronta pra salvar, ou o que falta corrigir. */
export function lerProf({ nome, papel, com, dias }: RascunhoProf) {
  const v = Number(com);
  if (nome.trim().length < 2) return 'Escreva o nome.';
  if (!com || !(v >= 0 && v <= 100)) return 'A comissão vai de 0 a 100.';
  if (!dias.length) return 'Marque pelo menos um dia de trabalho.';
  return { nome: nome.trim(), papel: papel.trim(), comissao: v / 100, dias: [...dias].sort() };
}

export function CamposProf({ x, aoMudar, ajudaCom }: { x: RascunhoProf; aoMudar: (x: RascunhoProf) => void; ajudaCom?: string }) {
  const { dias } = x;
  return (
    <>
      <Campo rotulo="Nome"><input autoFocus maxLength={80} value={x.nome} onChange={e => aoMudar({ ...x, nome: e.target.value })} /></Campo>
      <Campo rotulo="O que faz"><input maxLength={80} value={x.papel} onChange={e => aoMudar({ ...x, papel: e.target.value })} /></Campo>
      <Campo rotulo="Comissão, em %" ajuda={ajudaCom}><input inputMode="numeric" value={x.com} onChange={e => aoMudar({ ...x, com: e.target.value.replace(/\D/g, '').slice(0, 3) })} /></Campo>
      <div className="campo" role="group" aria-label="Dias em que atende"><span>Dias em que atende</span><div className="chips dias">{[1, 2, 3, 4, 5, 6, 0].map(d => <button type="button" key={d} aria-pressed={dias.includes(d)} onClick={() => aoMudar({ ...x, dias: dias.includes(d) ? dias.filter(y => y !== d) : [...dias, d] })}>{SEMANA[d]}</button>)}</div></div>
    </>
  );
}

function FormProf({ x, aoFechar }: { x?: Profissional; aoFechar: () => void }) {
  const [r, setR] = useState<RascunhoProf>({ nome: x?.nome ?? '', papel: x?.papel ?? '', com: String(Math.round((x?.comissao ?? 0.4) * 100)), dias: x?.dias ?? [1, 2, 3, 4, 5] });
  const envio = useEnvio();
  function salvar() {
    const d = lerProf(r);
    if (typeof d === 'string') return envio.setErro(d);
    void envio.envia(async () => { await acoes.salvarProf({ id: x?.id, ...d }); aoFechar(); });
  }
  return (
    <Gaveta titulo={x ? x.nome : 'Adicionar à equipe'} aoFechar={aoFechar} rodape={<Salvar e={envio} ao={salvar} />}>
      <CamposProf x={r} aoMudar={setR} ajudaCom={x && 'O que já foi concluído fica com a comissão da época'} />
    </Gaveta>
  );
}

export function Equipe() {
  const { base } = useLoja();
  const [edita, setEdita] = useState<Profissional | 'novo'>();
  const mes = hoje().slice(0, 7);
  const c = contasDoMes(base, mes);
  const linhas = base.profs.map(x => {
    const f = c.feitas.filter(h => h.profId === x.id);
    return { x, n: f.length, v: f.reduce((s, h) => s + h.preco, 0), com: f.reduce((s, h) => s + comissaoDe(base, h), 0) };
  }).sort((a, b) => b.v - a.v);
  const topo = Math.max(...linhas.map(l => l.v), 1);
  return (
    <>
      <Topo titulo="Equipe" sub={base.profs.length ? `Neste mês, ${dinheiro(Math.round(c.comissoes))} em comissões` : 'Ninguém cadastrado ainda'}><button className="botao" onClick={() => setEdita('novo')}><Plus />Adicionar pessoa</button></Topo>
      <ul className="equipe">{linhas.map(({ x, n, v, com }) => (
        <li key={x.id} className="cartao">
          <div className="eq-topo"><div><h2>{x.nome}</h2><p>{x.papel}</p></div><button className="botao claro mini" onClick={() => setEdita(x)}>Editar</button></div>
          <strong className="grande">{dinheiro(v)}</strong><p>{plural(n, 'atendimento', 'atendimentos')} neste mês</p>
          <div className="trilho"><i style={{ width: `${(v / topo) * 100}%` }} /></div>
          <div className="eq-dias" role="img" aria-label={`Atende ${x.dias.map(d => SEMANA[d]).join(', ')}`}>{[1, 2, 3, 4, 5, 6, 0].map(d => <i key={d} className={x.dias.includes(d) ? 'sim' : ''}>{SEMANA[d]}</i>)}</div>
          <p className="eq-com"><span>A receber, {Math.round(x.comissao * 100)}%</span><b>{dinheiro(Math.round(com))}</b></p>
        </li>
      ))}</ul>
      {edita && <FormProf x={edita === 'novo' ? undefined : edita} aoFechar={() => setEdita(undefined)} />}
    </>
  );
}

/** Meia-noite no campo de fechar quer dizer o fim do dia. */
export function lerHorario(abre: string, fecha: string) {
  if (!abre || !fecha) return 'Escreva a hora de abrir e a de fechar.';
  const h = { abre: deRelogio(abre), fecha: deRelogio(fecha) || 1440 };
  return h.abre < h.fecha ? h : 'O negócio precisa fechar depois de abrir.';
}
export const CamposHorario = ({ abre, fecha, setAbre, setFecha }: { abre: string; fecha: string; setAbre: (v: string) => void; setFecha: (v: string) => void }) => (
  <div className="dupla"><Campo rotulo="Abre às"><input type="time" step={900} value={abre} onChange={e => setAbre(e.target.value)} /></Campo><Campo rotulo="Fecha às"><input type="time" step={900} value={fecha} onChange={e => setFecha(e.target.value)} /></Campo></div>
);

export function Pagina() {
  const { base, modo } = useLoja();
  const [nome, setNome] = useState(base.negocio);
  const [abre, setAbre] = useState(relogio(base.abre));
  const [fecha, setFecha] = useState(relogio(base.fecha % 1440));
  const eNome = useEnvio();
  const eHora = useEnvio();
  const rota = base.link ? `#/marcar/${base.link}` : '#/marcar';
  const link = `${location.origin}${location.pathname}${rota}`;
  const pelo = base.horas.filter(h => h.peloLink && h.dia.startsWith(hoje().slice(0, 7))).length;
  async function copiar() {
    try { await navigator.clipboard.writeText(link); acoes.avisar('Link copiado'); } catch { acoes.avisar('Não consegui copiar. Selecione o link e copie à mão.'); }
  }
  function salvarHorario(e: FormEvent) {
    e.preventDefault();
    const h = lerHorario(abre, fecha);
    if (typeof h === 'string') return eHora.setErro(h);
    void eHora.envia(() => acoes.negocio(h, 'Horário salvo'));
  }
  return (
    <>
      <Topo titulo="Página de marcação" />
      <Capa className="pagina"><p>As pessoas marcam sozinhas por aqui</p><h2 className="link">{link.replace(/^https?:\/\//, '')}</h2>
        <div><button className="botao na-capa" onClick={copiar}><Copy />Copiar link</button><a className="botao vazado" href={rota}><ExternalLink />Ver como o cliente vê</a></div>
        <p>{pelo ? `${plural(pelo, 'horário deste mês veio', 'horários deste mês vieram')} por aqui` : 'Os horários marcados por aqui aparecem direto na agenda'}</p></Capa>
      <div className="duas iguais">
        <section className="cartao"><h2>Nome do negócio</h2><p className="sub">Aparece no topo da página e nas mensagens. O link continua o mesmo.</p>
          <form onSubmit={e => { e.preventDefault(); if (nome.trim()) void eNome.envia(() => acoes.negocio({ negocio: nome.trim() }, 'Nome salvo')); }}><Campo rotulo="Nome"><input maxLength={80} value={nome} onChange={e => setNome(e.target.value)} /></Campo><button className="botao" disabled={eNome.enviando || !nome.trim() || nome.trim() === base.negocio}>Salvar</button></form><Erro e={eNome} /></section>
        <section className="cartao"><h2>Horário de funcionamento</h2><p className="sub">A página só oferece vagas dentro dele, nos dias de cada pessoa da equipe.</p>
          <form onSubmit={salvarHorario}><CamposHorario {...{ abre, fecha, setAbre, setFecha }} /><button className="botao" disabled={eHora.enviando || (abre === relogio(base.abre) && fecha === relogio(base.fecha % 1440))}>Salvar</button></form><Erro e={eHora} /></section>
        {modo === 'exemplo' && <section className="cartao"><h2>Dados de exemplo</h2><p className="sub">Tudo o que aparece aqui é inventado e fica só neste navegador. Você pode mexer à vontade e recomeçar quando quiser.</p><button className="botao claro" onClick={acoes.recomecar}>Recomeçar o exemplo</button></section>}
      </div>
    </>
  );
}
