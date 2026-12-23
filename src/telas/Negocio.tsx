import { Copy, ExternalLink, Plus } from 'lucide-react';
import { useState } from 'react';
import { acoes, useLoja } from '../dados/loja';
import { RAMOS } from '../dados/ramos';
import type { Profissional, Servico } from '../dados/tipos';
import { Campo, Capa, Gaveta, Topo } from '../pecas';
import { contasDoMes, dinheiro, duracao, hoje, plural, SEMANA } from '../regras';

function FormServico({ s, aoFechar }: { s?: Servico; aoFechar: () => void }) {
  const [nome, setNome] = useState(s?.nome ?? '');
  const [min, setMin] = useState(s?.min ?? 30);
  const [preco, setPreco] = useState(s ? String(s.preco).replace('.', ',') : '');
  const [erro, setErro] = useState('');
  function salvar() {
    const v = Number(preco.replace(/\./g, '').replace(',', '.'));
    if (!nome.trim()) return setErro('Dê um nome.');
    if (!(v >= 0) || preco === '') return setErro('Escreva o preço.');
    acoes.salvarServico({ id: s?.id, nome: nome.trim(), min, preco: v });
    aoFechar();
  }
  return (
    <Gaveta titulo={s ? s.nome : 'Adicionar'} aoFechar={aoFechar} rodape={<>{erro && <p className="erro" role="alert">{erro}</p>}<button className="botao cheio" onClick={salvar}>Salvar</button></>}>
      <Campo rotulo="Nome"><input autoFocus value={nome} onChange={e => setNome(e.target.value)} /></Campo>
      <div className="dupla">
        <Campo rotulo="Duração"><select value={min} onChange={e => setMin(Number(e.target.value))}>{[...new Set([15, 20, 25, 30, 40, 45, 50, 60, 75, 90, 120, 150, 180, min])].sort((a, b) => a - b).map(m => <option key={m} value={m}>{duracao(m)}</option>)}</select></Campo>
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
      </table></section>
      {edita && <FormServico s={edita === 'novo' ? undefined : edita} aoFechar={() => setEdita(undefined)} />}
    </>
  );
}

function FormProf({ x, aoFechar }: { x?: Profissional; aoFechar: () => void }) {
  const [nome, setNome] = useState(x?.nome ?? '');
  const [papel, setPapel] = useState(x?.papel ?? '');
  const [com, setCom] = useState(String(Math.round((x?.comissao ?? 0.4) * 100)));
  const [dias, setDias] = useState(x?.dias ?? [1, 2, 3, 4, 5]);
  const [erro, setErro] = useState('');
  function salvar() {
    const v = Number(com);
    if (nome.trim().length < 2) return setErro('Escreva o nome.');
    if (!(v >= 0 && v <= 100)) return setErro('A comissão vai de 0 a 100.');
    if (!dias.length) return setErro('Marque pelo menos um dia de trabalho.');
    acoes.salvarProf({ id: x?.id, nome: nome.trim(), papel: papel.trim(), comissao: v / 100, dias: [...dias].sort() });
    aoFechar();
  }
  return (
    <Gaveta titulo={x ? x.nome : 'Adicionar à equipe'} aoFechar={aoFechar} rodape={<>{erro && <p className="erro" role="alert">{erro}</p>}<button className="botao cheio" onClick={salvar}>Salvar</button></>}>
      <Campo rotulo="Nome"><input autoFocus value={nome} onChange={e => setNome(e.target.value)} /></Campo>
      <Campo rotulo="O que faz"><input value={papel} onChange={e => setPapel(e.target.value)} /></Campo>
      <Campo rotulo="Comissão, em %"><input inputMode="numeric" value={com} onChange={e => setCom(e.target.value.replace(/\D/g, '').slice(0, 3))} /></Campo>
      <div className="campo"><span>Dias em que atende</span><div className="chips dias">{[1, 2, 3, 4, 5, 6, 0].map(d => <button key={d} aria-pressed={dias.includes(d)} onClick={() => setDias(dias.includes(d) ? dias.filter(y => y !== d) : [...dias, d])}>{SEMANA[d]}</button>)}</div></div>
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
    return { x, n: f.length, v: f.reduce((s, h) => s + h.preco, 0) };
  }).sort((a, b) => b.v - a.v);
  const topo = Math.max(...linhas.map(l => l.v), 1);
  return (
    <>
      <Topo titulo="Equipe" sub={`Neste mês, ${dinheiro(Math.round(c.comissoes))} em comissões`}><button className="botao" onClick={() => setEdita('novo')}><Plus />Adicionar pessoa</button></Topo>
      <ul className="equipe">{linhas.map(({ x, n, v }) => (
        <li key={x.id} className="cartao">
          <div className="eq-topo"><div><h2>{x.nome}</h2><p>{x.papel}</p></div><button className="botao claro mini" onClick={() => setEdita(x)}>Editar</button></div>
          <strong className="grande">{dinheiro(v)}</strong><p>{plural(n, 'atendimento', 'atendimentos')} neste mês</p>
          <div className="trilho"><i style={{ width: `${(v / topo) * 100}%` }} /></div>
          <div className="eq-dias" role="img" aria-label={`Atende ${x.dias.map(d => SEMANA[d]).join(', ')}`}>{[1, 2, 3, 4, 5, 6, 0].map(d => <i key={d} className={x.dias.includes(d) ? 'sim' : ''}>{SEMANA[d]}</i>)}</div>
          <p className="eq-com"><span>A receber, {Math.round(x.comissao * 100)}%</span><b>{dinheiro(Math.round(v * x.comissao))}</b></p>
        </li>
      ))}</ul>
      {edita && <FormProf x={edita === 'novo' ? undefined : edita} aoFechar={() => setEdita(undefined)} />}
    </>
  );
}

export function Pagina() {
  const { base } = useLoja();
  const [nome, setNome] = useState(base.negocio);
  const link = `${location.origin}${location.pathname}#/marcar`;
  const pelo = base.horas.filter(h => h.peloLink && h.dia.startsWith(hoje().slice(0, 7))).length;
  async function copiar() {
    try { await navigator.clipboard.writeText(link); acoes.avisar('Link copiado'); } catch { acoes.avisar('Não consegui copiar. Selecione o link e copie à mão.'); }
  }
  return (
    <>
      <Topo titulo="Página de marcação" />
      <Capa className="pagina"><p>As pessoas marcam sozinhas por aqui</p><h2 className="link">{link.replace(/^https?:\/\//, '')}</h2>
        <div><button className="botao na-capa" onClick={copiar}><Copy />Copiar link</button><a className="botao vazado" href="#/marcar"><ExternalLink />Ver como o cliente vê</a></div>
        <p>{pelo ? `${plural(pelo, 'horário deste mês veio', 'horários deste mês vieram')} por aqui` : 'Os horários marcados por aqui aparecem direto na agenda'}</p></Capa>
      <div className="duas iguais">
      <section className="cartao "><h2>Nome do negócio</h2><p className="sub">Aparece no topo da página e nas mensagens</p>
        <form onSubmit={e => { e.preventDefault(); if (nome.trim()) { acoes.negocio(nome.trim()); acoes.avisar('Nome salvo'); } }}><Campo rotulo="Nome"><input value={nome} onChange={e => setNome(e.target.value)} /></Campo><button className="botao" disabled={!nome.trim() || nome === base.negocio}>Salvar</button></form></section>
      <section className="cartao "><h2>Dados de exemplo</h2><p className="sub">Tudo o que aparece aqui é inventado e fica só neste navegador. Você pode mexer à vontade e recomeçar quando quiser.</p><button className="botao claro" onClick={acoes.recomecar}>Recomeçar o exemplo</button></section>
      </div>
    </>
  );
}
