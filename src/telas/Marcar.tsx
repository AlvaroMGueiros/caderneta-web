import { ArrowLeft } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { acoes, useLoja } from '../dados/loja';
import { RAMOS } from '../dados/ramos';
import { Campo } from '../pecas';
import { diaSemana, dinheiro, duracao, formataTel, hoje, livres, minutoAgora, paraData, primeiroNome, quando, relogio, SEMANA, soDigitos, somaDias } from '../regras';

/** O que a pessoa de fora vê quando abre o link do negócio. */
export function Marcar() {
  const { base, ramoId } = useLoja();
  const p = RAMOS[ramoId].p;
  const [servicoId, setServico] = useState('');
  const [quem, setQuem] = useState('tanto');
  const [dia, setDia] = useState('');
  const [ini, setIni] = useState<number>();
  const [nome, setNome] = useState('');
  const [tel, setTel] = useState('');
  const [extra, setExtra] = useState('');
  const [erro, setErro] = useState('');
  const [pronto, setPronto] = useState<string>();
  useEffect(() => { document.title = `Marcar horário | ${base.negocio}`; }, [base.negocio]);

  const servico = base.servicos.find(s => s.id === servicoId);
  const candidatos = quem === 'tanto' ? base.profs : base.profs.filter(x => x.id === quem);
  const vagasDe = (d: string) => {
    if (!servico) return [];
    const cedo = d === hoje() ? minutoAgora() + 60 : -1; // uma hora de antecedência
    return [...new Set(candidatos.flatMap(x => livres(base, x, d, servico.min, cedo)))].sort((a, b) => a - b);
  };
  const dias = useMemo(() => (servico ? Array.from({ length: 14 }, (_, i) => somaDias(hoje(), i)).map(d => ({ d, v: vagasDe(d) })) : []), [servico, quem, base]); // eslint-disable-line
  const vagas = dias.find(x => x.d === dia)?.v ?? [];

  function confirmar(e: React.FormEvent) {
    e.preventDefault();
    if (!servico || ini === undefined) return;
    if (nome.trim().length < 2) return setErro('Escreva seu nome.');
    if (soDigitos(tel).length < 10) return setErro('Confira o WhatsApp, com DDD.');
    const x = candidatos.find(c => livres(base, c, dia, servico.min, -1).includes(ini));
    if (!x) { setIni(undefined); return setErro('Esse horário acabou de ser ocupado. Escolha outro.'); }
    const ja = base.clientes.find(c => soDigitos(c.tel) === soDigitos(tel));
    const clienteId = ja?.id ?? acoes.salvarCliente({ nome: nome.trim(), tel, nota: '', ...(p.extra ? { extra: extra.trim() } : {}) });
    const falhou = acoes.salvarHora({ clienteId, servicoId, profId: x.id, dia, ini, min: servico.min, preco: servico.preco, status: 'marcado', peloLink: true }, 'Horário marcado pela página');
    if (falhou) return setErro(falhou);
    setPronto(`${servico.nome} ${quando(dia)}, às ${relogio(ini)}, com ${primeiroNome(x.nome)}`);
  }

  return (
    <div className="publica">
      <header className="capa"><div><h1>{base.negocio}</h1><p>Marque seu horário</p></div></header>
      <main>
        {pronto ? (
          <section className="cartao feito"><h2>Está marcado, {primeiroNome(nome)}</h2><p>{pronto}.</p><p>Se precisar mudar, é só falar com a gente.</p><button className="botao claro" onClick={() => { setPronto(undefined); setIni(undefined); setServico(''); setDia(''); }}>Marcar outro</button></section>
        ) : (
          <form onSubmit={confirmar} noValidate>
            <section><h2>O que você quer marcar?</h2><div className="opcoes">{base.servicos.map(s => <button type="button" key={s.id} aria-pressed={s.id === servicoId} onClick={() => { setServico(s.id); setIni(undefined); }}><strong>{s.nome}</strong><span>{duracao(s.min)}</span><b>{dinheiro(s.preco)}</b></button>)}</div></section>
            {servico && <section><h2>Com quem?</h2><div className="chips">{[['tanto', 'Tanto faz'], ...base.profs.map(x => [x.id, primeiroNome(x.nome)])].map(([v, t]) => <button type="button" key={v} aria-pressed={v === quem} onClick={() => { setQuem(v); setIni(undefined); }}>{t}</button>)}</div></section>}
            {servico && <section><h2>Que dia?</h2><div className="dias-pub">{dias.map(({ d, v }) => <button type="button" key={d} disabled={!v.length} aria-pressed={d === dia} onClick={() => { setDia(d); setIni(undefined); }}><span>{d === hoje() ? 'hoje' : SEMANA[diaSemana(d)]}</span><strong>{paraData(d).getDate()}</strong></button>)}</div></section>}
            {servico && dia && <section><h2>Que horas?</h2>{vagas.length ? <div className="chips">{vagas.map(t => <button type="button" key={t} aria-pressed={t === ini} onClick={() => { setIni(t); setErro(''); }}>{relogio(t)}</button>)}</div> : <p className="vazio">Não sobrou horário nesse dia. Tente outro.</p>}</section>}
            {servico && ini !== undefined && <section><h2>Seus dados</h2><div className="dupla"><Campo rotulo="Nome"><input autoComplete="name" value={nome} onChange={e => setNome(e.target.value)} /></Campo><Campo rotulo="WhatsApp"><input autoComplete="tel" inputMode="tel" value={tel} onChange={e => setTel(formataTel(e.target.value))} placeholder="(87) 90000-0000" /></Campo></div>{p.extra && <Campo rotulo={p.extra}><input value={extra} onChange={e => setExtra(e.target.value)} /></Campo>}
              {erro && <p className="erro" role="alert">{erro}</p>}<button className="botao cheio">Marcar {servico.nome.toLowerCase()} {quando(dia)}, às {relogio(ini)}</button></section>}
            {ini === undefined && erro && <p className="erro" role="alert">{erro}</p>}
          </form>
        )}
        <a className="texto volta-painel" href="#/pagina"><ArrowLeft />Voltar pro painel</a>
      </main>
    </div>
  );
}
