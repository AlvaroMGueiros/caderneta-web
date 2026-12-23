import { useLoja } from '../dados/loja';
import { useMesa } from '../pecas';
import { diaSemana, hoje, movimento, primeiroNome, proximasVagas, quando, relogio, SEMANA } from '../regras';
import { useAgora } from './Hoje';

/** "Tem vaga hoje?" respondido de qualquer tela: quanto cada hora está cheia e os próximos lugares. */
export function Vagas() {
  const { base } = useLoja();
  const { marcar } = useMesa();
  const agora = useAgora();
  const tem = proximasVagas(base, hoje(), agora);
  if (!tem) return null;
  const { dia, vagas } = tem;
  const eHoje = dia === hoje();
  const horas = movimento(base, dia);
  // um botão por hora do relógio: duas pessoas livres às 15:00 contam como um lugar na lista
  const primeiras = vagas.filter((v, i) => !i || v.ini !== vagas[i - 1].ini).slice(0, 3);
  const nomeDoDia = quando(dia) === 'hoje' || quando(dia) === 'amanhã' ? quando(dia) : SEMANA[diaSemana(dia)];
  const cheio = Math.round((horas.reduce((s, h) => s + h.cheio, 0) / horas.length) * 100);
  return (
    <section className="vagas" aria-label={`Vagas ${nomeDoDia}`}>
      <header><h2>Vagas {nomeDoDia}</h2><span>{cheio}% cheio</span></header>
      <div className="vagas-dia" aria-hidden>{horas.map(h => <i key={h.hora} className={eHoje && h.hora + 60 <= agora ? 'foi' : ''}><b style={{ height: `${Math.max(h.cheio * 100, 8)}%` }} /></i>)}</div>
      <p aria-hidden><span>{relogio(base.abre)}</span><span>{relogio(base.fecha % 1440)}</span></p>
      <ul>{primeiras.map(v => <li key={v.ini}><button title={`Marcar com ${v.p.nome}`} onClick={() => marcar({ dia, ini: v.ini, profId: v.p.id })}><strong>{relogio(v.ini)}</strong><span>{primeiroNome(v.p.nome)}</span></button></li>)}</ul>
    </section>
  );
}
