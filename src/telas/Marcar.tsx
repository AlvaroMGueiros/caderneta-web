import { ArrowLeft, CalendarPlus } from 'lucide-react';
import { useCallback, useEffect, useRef, useState, type FormEvent, type ReactNode } from 'react';
import { Falha, textoDaFalha } from '../dados/api';
import { acoes, useLoja } from '../dados/loja';
import type { Fonte, Marcado, PaginaPublica, Vagas } from '../dados/pagina';
import type { Ramo } from '../dados/ramos';
import { RAMOS } from '../dados/ramos';
import { Campo, DENTRO, Erro, Logo, Marca, useCor, useEnvio } from '../pecas';
import { baixa, convite, diaCurto, diaSemana, dinheiro, duracao, formataTel, hoje, paraData, primeiroNome, quando, relogio, SEMANA, soDigitos } from '../regras';

/** O que já veio escolhido do site do negócio. */
export interface Inicio { servicoId?: string; profId?: string; dia?: string; ini?: number }

/** O que a pessoa de fora vê quando abre o link do negócio. */
export function Marcar({ fonte, inicio }: { fonte: Fonte; inicio?: Inicio }) {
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

  const volta = !DENTRO && (modo === 'conta' || modo === 'exemplo') && <a className="texto volta-painel" href="#/pagina"><ArrowLeft />Voltar pro painel</a>;
  if (falha) return (
    <main className="pub-falha"><h1>{falha.codigo === 404 ? 'Essa página não existe' : 'Não deu pra abrir'}</h1>
      <p>{falha.codigo === 404 ? 'Confira o link com quem te mandou. Pode ter faltado um pedaço.' : falha.message}</p>
      {falha.codigo !== 404 && <button className="botao" onClick={abre}>Tentar de novo</button>}{volta}</main>
  );
  if (!pagina) return <p className="abrindo" role="status">Abrindo</p>;
  return <Pedido pagina={pagina} fonte={fonte} volta={volta} inicio={inicio} />;
}

const Linha = ({ t, children, largo = false }: { t: string; children?: ReactNode; largo?: boolean }) => <div className={largo ? 'largo' : ''}><dt>{t}</dt><dd key={String(!!children)}>{children || <span className="so-leitor">a escolher</span>}</dd></div>;

/** O cartãozinho de horário que se leva pra casa. Vai se preenchendo conforme a pessoa escolhe. */
function Cartao({ pagina, rosto, dia, ini, servico, preco, com, nome }: { pagina: PaginaPublica; rosto: Ramo; dia?: string; ini?: number; servico?: string; preco?: number; com?: string; nome?: string }) {
  return (
    <section className="cartao-hora" aria-label="Seu horário">
      <header><Marca ramo={rosto.marca ?? rosto.id} /><strong>{pagina.negocio}</strong></header>
      <dl className="quando"><Linha t="Dia">{dia && quando(dia)}</Linha><Linha t="Hora">{ini !== undefined && relogio(ini)}</Linha></dl>
      <dl><Linha t={rosto.p.servico.replace(/^./, x => x.toUpperCase())}>{servico}</Linha><Linha t="Valor">{preco !== undefined && dinheiro(preco)}</Linha><Linha t="Com">{com}</Linha><Linha t="Nome">{nome}</Linha></dl>
    </section>
  );
}

const TURNOS: [string, number, number][] = [['Manhã', 0, 720], ['Tarde', 720, 1080], ['Noite', 1080, 1441]];

function Pedido({ pagina, fonte, volta, inicio = {} }: { pagina: PaginaPublica; fonte: Fonte; volta: ReactNode; inicio?: Inicio }) {
  const rosto = pagina.rosto ?? RAMOS[pagina.ramo];
  const p = rosto.p;
  useCor(rosto);
  const veio = pagina.servicos.some(s => s.id === inicio.servicoId) ? inicio.servicoId! : '';
  const horaVinda = veio && inicio.dia && inicio.ini ? { dia: inicio.dia, ini: inicio.ini } : undefined;
  const [passo, setPasso] = useState<'servico' | 'hora' | 'dados'>(horaVinda ? 'dados' : veio ? 'hora' : 'servico');
  const [servicoId, setServico] = useState(veio);
  const [quem, setQuem] = useState(inicio.profId ?? '');
  const [dias, setDias] = useState<Vagas[]>();
  const [diaVisto, setDiaVisto] = useState('');
  const [hora, setHora] = useState<{ dia: string; ini: number } | undefined>(horaVinda);
  const [nome, setNome] = useState('');
  const [tel, setTel] = useState('');
  const [extra, setExtra] = useState('');
  const [pronto, setPronto] = useState<Marcado>();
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

  // cada pergunta nova começa do topo, também pra quem usa leitor de tela
  const pergunta = useRef<HTMLHeadingElement>(null);
  const primeira = useRef(true);
  useEffect(() => {
    if (primeira.current) { primeira.current = false; return; }
    window.scrollTo(0, 0);
    pergunta.current?.focus({ preventScroll: true });
  }, [passo, pronto]);

  // sem dia escolhido, já abre no primeiro que tem vaga
  const aberto = dias?.find(x => x.dia === diaVisto && x.vagas.length) ?? dias?.find(x => x.vagas.length);
  const vai = (x: typeof passo) => { envio.setErro(''); setPasso(x); };

  function confirmar(e: FormEvent) {
    e.preventDefault();
    if (!hora) return;
    if (nome.trim().length < 2) return envio.setErro('Escreva seu nome.');
    if (soDigitos(tel).length < 10) return envio.setErro('Confira o WhatsApp, com DDD.');
    void envio.envia(async () => {
      try {
        setPronto(await fonte.marcar({ servicoId, profId: quem || undefined, ...hora, nome: nome.trim(), tel, ...(p.extra && extra.trim() ? { extra: extra.trim() } : {}) }));
      } catch (x) {
        if (x instanceof Falha && x.codigo === 409) { setHora(undefined); setPasso('hora'); void busca(); }
        throw x;
      }
    });
  }

  const titulo = (t: string) => <h2 ref={pergunta} tabIndex={-1}>{t}</h2>;
  const atras = (x: typeof passo) => <button type="button" className="texto pub-volta" onClick={() => vai(x)}><ArrowLeft />Voltar</button>;
  const semAgenda = !pagina.servicos.length || !pagina.profs.length;
  const unico = pagina.profs.length === 1 ? pagina.profs[0].id : quem;
  const com = pagina.profs.find(x => x.id === unico)?.nome;

  return (
    <div className={`pub em-${pronto ? 'pronto' : passo}`}>
      <aside className="capa">
        <i className="pub-marca" aria-hidden><Marca ramo={rosto.marca ?? rosto.id} /></i>
        <h1>{pagina.negocio}</h1>
        {!semAgenda && <Cartao pagina={pagina} rosto={rosto} dia={pronto?.dia ?? hora?.dia} ini={pronto?.ini ?? hora?.ini} servico={pronto?.servico ?? servico?.nome} preco={servico?.preco}
          com={pronto ? primeiroNome(pronto.prof) : servico && (com ? primeiroNome(com) : 'Quem estiver livre')} nome={passo === 'dados' ? primeiroNome(nome.trim()) : undefined} />}
      </aside>
      <main>
        <div className="pub-meio">
          {semAgenda ? <>{titulo('A agenda ainda não abriu')}<p className="pub-sub">Fale direto com o negócio pra marcar seu horário.</p></>
            : pronto ? (
              <>{titulo(`Está marcado, ${primeiroNome(nome.trim())}`)}<p className="pub-sub">Esperamos você {quando(pronto.dia)}, às {relogio(pronto.ini)}. Se precisar mudar, é só falar com a gente.</p>
                <div className="pub-fim"><button className="botao" onClick={() => baixa('meu-horario.ics', convite(`${pronto.servico}, ${pagina.negocio}`, pronto.dia, pronto.ini, servico?.min ?? 30), 'text/calendar')}><CalendarPlus />Guardar no calendário</button>
                  <button className="botao claro" onClick={() => { setPronto(undefined); setHora(undefined); setServico(''); setDiaVisto(''); vai('servico'); }}>Marcar outro</button></div></>
            ) : passo === 'servico' ? (
              <>{titulo('O que você quer marcar?')}
                <ul className="pub-servicos">{pagina.servicos.map(s => <li key={s.id}><button aria-pressed={s.id === servicoId} onClick={() => { if (s.id !== servicoId) { setServico(s.id); setHora(undefined); } vai('hora'); }}><strong>{s.nome}</strong><span>{duracao(s.min)}</span><b>{dinheiro(s.preco)}</b></button></li>)}</ul></>
            ) : passo === 'hora' ? (
              <>{atras('servico')}{titulo('Quando fica bom?')}
                {pagina.profs.length > 1 && <div className="pub-quem" role="group" aria-label="Com quem">{[{ id: '', nome: 'Tanto faz' }, ...pagina.profs].map(x => <button key={x.id} aria-pressed={x.id === quem} onClick={() => { setQuem(x.id); setHora(undefined); envio.setErro(''); }}>{x.id ? primeiroNome(x.nome) : x.nome}</button>)}</div>}
                {semVagas ? <p className="erro" role="alert">{semVagas} <button className="texto" onClick={() => void busca()}>Tentar de novo</button></p>
                  : !dias ? <p className="vazio espera" role="status">Buscando os horários livres</p>
                    : !aberto ? <p className="vazio">Não sobrou horário nas próximas duas semanas. Fale direto com o negócio.</p>
                      : <><div className="pub-dias">{dias.map(({ dia: d, vagas: v }) => <button key={d} disabled={!v.length} aria-pressed={d === aberto.dia} aria-label={`${quando(d)}${v.length ? '' : ', sem vaga'}`} onClick={() => { setDiaVisto(d); envio.setErro(''); }}><span>{d === hoje() ? 'hoje' : SEMANA[diaSemana(d)]}</span><strong>{paraData(d).getDate()}</strong></button>)}</div>
                        <Erro e={envio} />
                        {TURNOS.map(([t, de, ate]) => ({ t, v: aberto.vagas.filter(m => m >= de && m < ate) })).filter(x => x.v.length).map(({ t, v }, i) => (
                          <section key={t} className="pub-turno"><h3>{t}{!i && <span>{diaCurto(aberto.dia)}</span>}</h3><div className="pub-horas">{v.map(m => <button key={m} aria-pressed={hora?.dia === aberto.dia && hora.ini === m} onClick={() => { setHora({ dia: aberto.dia, ini: m }); vai('dados'); }}>{relogio(m)}</button>)}</div></section>
                        ))}</>}</>
            ) : (
              <form onSubmit={confirmar} noValidate>{atras('hora')}{titulo('Em nome de quem?')}
                <Campo rotulo="Nome"><input autoComplete="name" maxLength={80} value={nome} onChange={e => setNome(e.target.value)} /></Campo>
                <Campo rotulo="WhatsApp" ajuda="Só pra falar com você sobre este horário"><input autoComplete="tel" inputMode="tel" value={tel} onChange={e => setTel(formataTel(e.target.value))} placeholder="(87) 90000-0000" /></Campo>
                {p.extra && <Campo rotulo={p.extra}><input maxLength={80} value={extra} onChange={e => setExtra(e.target.value)} /></Campo>}
                <Erro e={envio} /><button className="botao cheio" disabled={envio.enviando}>Confirmar horário</button></form>
            )}
        </div>
        <footer className="pub-pe">{volta}<span className="pub-feito">Agenda por <Logo /></span></footer>
      </main>
    </div>
  );
}
