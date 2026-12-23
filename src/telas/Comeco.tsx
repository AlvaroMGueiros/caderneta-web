import { Check, Plus } from 'lucide-react';
import { useState } from 'react';
import { acoes, useLoja } from '../dados/loja';
import { RAMOS } from '../dados/ramos';
import { Capa, Erro, Topo, useEnvio } from '../pecas';
import { deReais, duracao, plural, relogio } from '../regras';
import { CamposHorario, CamposProf, DURACOES, lerHorario, lerProf, type RascunhoProf } from './Negocio';

/** Conta nova: sem serviço e sem equipe não dá pra marcar nada, então começa por aqui. */
export function Comeco() {
  const { base, ramoId } = useLoja();
  const ramo = RAMOS[ramoId];
  const [passo, setPasso] = useState(base.servicos.length ? 2 : 0);
  const passos = [
    { t: 'Horário', feito: `Das ${relogio(base.abre)} às ${relogio(base.fecha)}` },
    { t: ramo.p.Servicos, feito: plural(base.servicos.length, 'cadastrado', 'cadastrados') },
    { t: 'Quem atende', feito: '' },
  ];
  return (
    <>
      <Topo titulo="Monte sua agenda" sub="São três passos, e tudo pode mudar depois." />
      <div className="comeco">
        <Capa><ol>{passos.map((p, i) => <li key={p.t} aria-current={i === passo ? 'step' : undefined} className={i < passo ? 'feita' : ''}><i>{i < passo ? <Check /> : i + 1}</i><div><strong>{p.t}</strong>{i < passo && <span>{p.feito}</span>}</div></li>)}</ol></Capa>
        <section className="cartao">{passo === 0 ? <PassoHorario depois={() => setPasso(1)} /> : passo === 1 ? <PassoServicos depois={() => setPasso(2)} /> : <PassoEquipe />}</section>
      </div>
    </>
  );
}

function PassoHorario({ depois }: { depois: () => void }) {
  const { base } = useLoja();
  const envio = useEnvio();
  const [abre, setAbre] = useState(relogio(base.abre));
  const [fecha, setFecha] = useState(relogio(base.fecha % 1440));
  function salvar() {
    const h = lerHorario(abre, fecha);
    if (typeof h === 'string') return envio.setErro(h);
    void envio.envia(async () => { if (h.abre !== base.abre || h.fecha !== base.fecha) await acoes.negocio(h, ''); depois(); });
  }
  return (
    <form onSubmit={e => { e.preventDefault(); salvar(); }} noValidate><h2>Que horas abre e fecha?</h2><p className="sub">Ninguém marca fora desse horário. Os dias de cada pessoa você escolhe no último passo.</p>
      <CamposHorario {...{ abre, fecha, setAbre, setFecha }} /><Erro e={envio} /><button className="botao" disabled={envio.enviando}>Continuar</button></form>
  );
}

interface Linha { nome: string; min: number; preco: string }

function PassoServicos({ depois }: { depois: () => void }) {
  const { ramoId } = useLoja();
  const p = RAMOS[ramoId].p;
  const envio = useEnvio();
  const [linhas, setLinhas] = useState<Linha[]>(() => RAMOS[ramoId].servicos.map(([nome, min]) => ({ nome, min, preco: '' })));
  const muda = (i: number, m: Partial<Linha>) => { envio.setErro(''); setLinhas(linhas.map((l, k) => (k === i ? { ...l, ...m } : l))); };
  function salvar() {
    const cheias = linhas.filter(l => l.preco.trim());
    if (!cheias.length) return envio.setErro('Escreva o preço de pelo menos um.');
    if (cheias.some(l => !l.nome.trim())) return envio.setErro('Dê um nome pra cada um que tem preço.');
    if (cheias.some(l => !(deReais(l.preco) >= 0))) return envio.setErro('Confira os preços, por exemplo 40 ou 39,90.');
    void envio.envia(async () => {
      for (const l of cheias) {
        await acoes.salvarServico({ nome: l.nome.trim(), min: l.min, preco: deReais(l.preco) }, '');
        // o que já foi não vai de novo se o próximo falhar
        setLinhas(ls => ls.filter(x => x !== l));
      }
      depois();
    });
  }
  return (
    <form onSubmit={e => { e.preventDefault(); salvar(); }} noValidate><h2>O que você faz e quanto cobra?</h2><p className="sub">Mude os nomes à vontade. Só entra o que tiver preço.</p>
      <ul className="precos"><li aria-hidden><span>Nome</span><span>Duração</span><span>Preço em reais</span></li>{linhas.map((l, i) => (
        <li key={i}><input aria-label="Nome" maxLength={80} value={l.nome} placeholder={`Nome do ${p.servico}`} onChange={e => muda(i, { nome: e.target.value })} />
          <select aria-label={`Duração de ${l.nome || 'novo'}`} value={l.min} onChange={e => muda(i, { min: Number(e.target.value) })}>{DURACOES.map(m => <option key={m} value={m}>{duracao(m)}</option>)}</select>
          <input aria-label={`Preço de ${l.nome || 'novo'}`} inputMode="decimal" placeholder="Preço" value={l.preco} onChange={e => muda(i, { preco: e.target.value.replace(/[^\d.,]/g, '') })} /></li>
      ))}</ul>
      <button type="button" className="texto" onClick={() => setLinhas([...linhas, { nome: '', min: 30, preco: '' }])}><Plus />Adicionar outro</button>
      <Erro e={envio} /><button className="botao" disabled={envio.enviando}>Continuar</button></form>
  );
}

function PassoEquipe() {
  const envio = useEnvio();
  const [x, setX] = useState<RascunhoProf>({ nome: '', papel: '', com: '0', dias: [1, 2, 3, 4, 5] });
  function salvar() {
    const d = lerProf(x);
    if (typeof d === 'string') return envio.setErro(d);
    void envio.envia(() => acoes.salvarProf(d, `${d.nome.split(' ')[0]} já pode receber horários`));
  }
  return (
    <form onSubmit={e => { e.preventDefault(); salvar(); }} noValidate><h2>Quem vai atender?</h2><p className="sub">Comece por uma pessoa, que pode ser você. As outras entram depois, em Equipe.</p>
      <CamposProf x={x} aoMudar={setX} ajudaCom="Deixe 0 se for você ou se não houver comissão" /><Erro e={envio} /><button className="botao" disabled={envio.enviando}>Abrir minha agenda</button></form>
  );
}

