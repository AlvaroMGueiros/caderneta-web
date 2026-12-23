import { ArrowLeft } from 'lucide-react';
import { useCallback, useEffect, useRef, useState, type FormEvent } from 'react';
import { Falha, textoDaFalha } from '../dados/api';
import { acoes, useLoja } from '../dados/loja';
import type { Fonte, PaginaPublica, Vagas } from '../dados/pagina';
import { RAMOS } from '../dados/ramos';
import { Campo, Erro, useCor, useEnvio } from '../pecas';
import { diaSemana, dinheiro, duracao, formataTel, hoje, paraData, primeiroNome, quando, relogio, SEMANA, soDigitos } from '../regras';

/** O que a pessoa de fora vê quando abre o link do negócio. */
export function Marcar({ fonte }: { fonte: Fonte }) {
  const { modo } = useLoja();
  const [pagina, setPagina] = useState<PaginaPublica>();
  const [falha, setFalha] = useState<Falha>();
  const abre = useCallback(() => {
    setFalha(undefined);
    fonte.pagina().then(setPagina, e => setFalha(e instanceof Falha ? e : new Falha(textoDaFalha(e))));
  }, [fonte]);
  useEffect(abre, [abre]);
  // de volta ao painel, o que foi marcado aqui já aparece
  useEffect(() => () => { void acoes.atualizar(); }, []);
  useEffect(() => { document.title = pagina ? `Marcar horário | ${pagina.negocio}` : 'Marcar horário'; }, [pagina]);

  const volta = (modo === 'conta' || modo === 'exemplo') && <a className="texto volta-painel" href="#/pagina"><ArrowLeft />Voltar pro painel</a>;
  if (falha) return (
    <div className="publica"><main><section className="cartao feito">
      <h2>{falha.codigo === 404 ? 'Essa página não existe' : 'Não deu pra abrir'}</h2>
      <p>{falha.codigo === 404 ? 'Confira o link com quem te mandou. Pode ter faltado um pedaço.' : falha.message}</p>
      {falha.codigo !== 404 && <button className="botao" onClick={abre}>Tentar de novo</button>}
    </section>{volta}</main></div>
  );
  if (!pagina) return <p className="abrindo" role="status">Abrindo</p>;
  return (
    <div className="publica">
      <header className="capa"><div><h1>{pagina.negocio}</h1><p>Marque seu horário</p></div></header>
      <main><Pedido pagina={pagina} fonte={fonte} />{volta}</main>
    </div>
  );
}

function Pedido({ pagina, fonte }: { pagina: PaginaPublica; fonte: Fonte }) {
  const p = RAMOS[pagina.ramo].p;
  useCor(pagina.ramo);
  const [servicoId, setServico] = useState('');
  const [quem, setQuem] = useState('');
  const [dias, setDias] = useState<Vagas[]>();
  const [dia, setDia] = useState('');
  const [ini, setIni] = useState<number>();
  const [nome, setNome] = useState('');
  const [tel, setTel] = useState('');
  const [extra, setExtra] = useState('');
  const [pronto, setPronto] = useState<string>();
  const [semVagas, setSemVagas] = useState('');
  const envio = useEnvio();
  const servico = pagina.servicos.find(s => s.id === servicoId);

  const pedido = useRef(0);
  const busca = useCallback(async () => {
    const n = ++pedido.current;
    setSemVagas('');
    try {
      const v = await fonte.vagas(servicoId, quem || undefined);
      if (n === pedido.current) setDias(v); // a pessoa pode ter trocado de serviço no meio
    } catch (e) { if (n === pedido.current) setSemVagas(textoDaFalha(e)); }
  }, [fonte, servicoId, quem]);
  useEffect(() => { if (servicoId && !pronto) { setDias(undefined); void busca(); } }, [servicoId, busca, pronto]);

  const vagas = dias?.find(x => x.dia === dia)?.vagas ?? [];
  const escolhe = (f: () => void) => { f(); setIni(undefined); envio.setErro(''); };

  function confirmar(e: FormEvent) {
    e.preventDefault();
    if (!servico || ini === undefined) return;
    if (nome.trim().length < 2) return envio.setErro('Escreva seu nome.');
    if (soDigitos(tel).length < 10) return envio.setErro('Confira o WhatsApp, com DDD.');
    void envio.envia(async () => {
      try {
        const m = await fonte.marcar({ servicoId, profId: quem || undefined, dia, ini, nome: nome.trim(), tel, ...(p.extra && extra.trim() ? { extra: extra.trim() } : {}) });
        setPronto(`${m.servico} ${quando(m.dia)}, às ${relogio(m.ini)}, com ${primeiroNome(m.prof)}`);
      } catch (x) {
        if (x instanceof Falha && x.codigo === 409) { setIni(undefined); void busca(); }
        throw x;
      }
    });
  }

  if (pronto) return <section className="cartao feito"><h2>Está marcado, {primeiroNome(nome.trim())}</h2><p>{pronto}.</p><p>Se precisar mudar, é só falar com a gente.</p><button className="botao claro" onClick={() => escolhe(() => { setPronto(undefined); setServico(''); setDia(''); })}>Marcar outro</button></section>;
  if (!pagina.servicos.length || !pagina.profs.length) return <section className="cartao feito"><h2>A agenda ainda não abriu</h2><p>Fale direto com o negócio pra marcar seu horário.</p></section>;
  return (
    <form onSubmit={confirmar} noValidate>
      <section><h2>O que você quer marcar?</h2><div className="opcoes">{pagina.servicos.map(s => <button type="button" key={s.id} aria-pressed={s.id === servicoId} onClick={() => escolhe(() => setServico(s.id))}><strong>{s.nome}</strong><span>{duracao(s.min)}</span><b>{dinheiro(s.preco)}</b></button>)}</div></section>
      {servico && pagina.profs.length > 1 && <section><h2>Com quem?</h2><div className="chips">{[{ id: '', nome: 'Tanto faz' }, ...pagina.profs].map(x => <button type="button" key={x.id} aria-pressed={x.id === quem} onClick={() => escolhe(() => setQuem(x.id))}>{x.id ? primeiroNome(x.nome) : x.nome}</button>)}</div></section>}
      {servico && <section><h2>Que dia?</h2>{semVagas ? <p className="erro" role="alert">{semVagas} <button type="button" className="texto" onClick={() => void busca()}>Tentar de novo</button></p>
        : !dias ? <p className="vazio espera" role="status">Buscando os horários livres</p>
          : dias.some(x => x.vagas.length) ? <div className="dias-pub">{dias.map(({ dia: d, vagas: v }) => <button type="button" key={d} disabled={!v.length} aria-pressed={d === dia} onClick={() => escolhe(() => setDia(d))}><span>{d === hoje() ? 'hoje' : SEMANA[diaSemana(d)]}</span><strong>{paraData(d).getDate()}</strong></button>)}</div>
            : <p className="vazio">Não sobrou horário nas próximas duas semanas. Fale direto com o negócio.</p>}</section>}
      {servico && dia && dias && <section><h2>Que horas?</h2>{ini === undefined && <Erro e={envio} />}{vagas.length ? <div className="chips">{vagas.map(t => <button type="button" key={t} aria-pressed={t === ini} onClick={() => { setIni(t); envio.setErro(''); }}>{relogio(t)}</button>)}</div> : <p className="vazio">Não sobrou horário nesse dia. Tente outro.</p>}</section>}
      {servico && ini !== undefined && <section><h2>Seus dados</h2><div className="dupla"><Campo rotulo="Nome"><input autoComplete="name" maxLength={80} value={nome} onChange={e => setNome(e.target.value)} /></Campo><Campo rotulo="WhatsApp"><input autoComplete="tel" inputMode="tel" value={tel} onChange={e => setTel(formataTel(e.target.value))} placeholder="(87) 90000-0000" /></Campo></div>{p.extra && <Campo rotulo={p.extra}><input maxLength={80} value={extra} onChange={e => setExtra(e.target.value)} /></Campo>}
        <Erro e={envio} /><button className="botao cheio" disabled={envio.enviando}>Marcar {servico.nome.toLowerCase()} {quando(dia)}, às {relogio(ini)}</button></section>}
    </form>
  );
}
