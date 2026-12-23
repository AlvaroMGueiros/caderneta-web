import { ArrowUpRight, Dumbbell, Flower2, PawPrint, Scissors, X, type LucideIcon } from 'lucide-react';
import { createContext, useContext, useEffect, useId, useRef, useState, useSyncExternalStore, type ReactNode } from 'react';
import { textoDaFalha } from './dados/api';
import { RAMOS } from './dados/ramos';
import type { Hora, RamoId } from './dados/tipos';
import { NOME_SITUACAO, type Situacao } from './regras';

/* ---------- rota pelo #, sem biblioteca ---------- */

const ouvirRota = (f: () => void) => { window.addEventListener('hashchange', f); return () => window.removeEventListener('hashchange', f); };
export function useRota() {
  const h = useSyncExternalStore(ouvirRota, () => location.hash);
  const [tela = '', arg] = h.replace(/^#\/?/, '').split('/');
  return { tela: tela || 'hoje', arg: arg ? decodeURIComponent(arg) : undefined };
}
export const ir = (r: string) => { location.hash = `#/${r}`; };

/** As cores do ramo valem pra página inteira, gavetas incluídas. */
export function useCor(ramo: RamoId) {
  useEffect(() => { for (const [k, v] of Object.entries(RAMOS[ramo].cor)) document.documentElement.style.setProperty(`--${k}`, v); }, [ramo]);
}

/* ---------- formulários ---------- */

/** Segura o segundo clique enquanto grava e guarda o erro pra tela. */
export function useEnvio() {
  const [erro, setErro] = useState('');
  const [enviando, setEnviando] = useState(false);
  const preso = useRef(false);
  async function envia(f: () => Promise<unknown>) {
    if (preso.current) return;
    preso.current = true;
    setEnviando(true);
    setErro('');
    try { await f(); } catch (e) { setErro(textoDaFalha(e)); }
    preso.current = false;
    setEnviando(false);
  }
  return { erro, setErro, enviando, envia };
}
export type Envio = ReturnType<typeof useEnvio>;

export const Erro = ({ e }: { e: Envio }) => (e.erro ? <p className="erro" role="alert">{e.erro}</p> : null);
/** Rodapé de gaveta: o erro, se houver, e o botão de gravar. */
export const Salvar = ({ e, ao, children = 'Salvar' }: { e: Envio; ao: () => void; children?: ReactNode }) => <><Erro e={e} /><button className="botao cheio" disabled={e.enviando} onClick={ao}>{children}</button></>;

/* ---------- gavetas abertas de qualquer lugar ---------- */

export type Rascunho = Partial<Pick<Hora, 'id' | 'clienteId' | 'servicoId' | 'profId' | 'dia' | 'ini'>>;
export const Mesa = createContext<{ marcar: (r?: Rascunho) => void; verHora: (id: string) => void }>({ marcar: () => {}, verHora: () => {} });
export const useMesa = () => useContext(Mesa);

export function Gaveta({ titulo, aoFechar, children, rodape }: { titulo: string; aoFechar: () => void; children: ReactNode; rodape?: ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null);
  const id = useId();
  useEffect(() => { const d = ref.current!; if (!d.open) d.showModal(); return () => d.close(); }, []);
  return (
    <dialog ref={ref} className="gaveta" aria-labelledby={id} onCancel={e => { e.preventDefault(); aoFechar(); }} onMouseDown={e => { if (e.target === ref.current) aoFechar(); }}>
      <div className="gaveta-corpo">
        <header><h2 id={id}>{titulo}</h2><button className="icone" onClick={aoFechar} aria-label="Fechar"><X /></button></header>
        <div className="gaveta-meio">{children}</div>
        {rodape && <footer>{rodape}</footer>}
      </div>
    </dialog>
  );
}

/** O destaque de cada tela, na cor do ramo. */
export const Capa = ({ children, className = '' }: { children: ReactNode; className?: string }) => <section className={`capa ${className}`}>{children}</section>;

export function Abas<T extends string>({ valor, opcoes, aoMudar, nome }: { valor: T; opcoes: [T, string, number?][]; aoMudar: (v: T) => void; nome: string }) {
  return (
    <div className="abas" role="group" aria-label={nome}>
      {opcoes.map(([v, t, n]) => (
        <button key={v} aria-pressed={v === valor} onClick={() => aoMudar(v)}>{t}{n !== undefined && <span>{n}</span>}</button>
      ))}
    </div>
  );
}

export function Campo({ rotulo, children, ajuda }: { rotulo: string; children: ReactNode; ajuda?: ReactNode }) {
  return <label className="campo"><span>{rotulo}</span>{children}{ajuda && <small>{ajuda}</small>}</label>;
}

export const Sit = ({ s }: { s: Situacao }) => <span className={`sit sit-${s}`}>{NOME_SITUACAO[s]}</span>;

export function Topo({ titulo, sub, children }: { titulo: string; sub?: ReactNode; children?: ReactNode }) {
  useEffect(() => { document.title = `${titulo} | Caderneta`; }, [titulo]);
  return <header className="topo"><div><h1>{titulo}</h1>{sub && <p>{sub}</p>}</div>{children && <div className="acoes">{children}</div>}</header>;
}

export const linkZap = (tel: string, texto?: string) => `https://wa.me/55${tel.replace(/\D/g, '')}${texto ? `?text=${encodeURIComponent(texto)}` : ''}`;

/** Cabeçalho de cartão: ícone, título e, se houver, o atalho pra tela completa. */
export const Cab = ({ I, t, para, children }: { I: LucideIcon; t: ReactNode; para?: string; children?: ReactNode }) => (
  <header className="cab"><i className="selo"><I /></i><h2>{t}</h2>{children}{para && <a className="cab-ir" href={`#/${para}`} aria-label="Ver tudo"><ArrowUpRight /></a>}</header>
);

const DESENHO: Record<RamoId, LucideIcon> = { clinica: Flower2, barbearia: Scissors, pet: PawPrint, estudio: Dumbbell };
export const Desenho = ({ ramo }: { ramo: RamoId }) => { const D = DESENHO[ramo]; return <D className="desenho" aria-hidden />; };

/** A fichinha do ramo: poste de barbeiro, pata, folha ou anel de pilates. */
export function Marca({ ramo }: { ramo: RamoId }) {
  return (
    <svg className="marca" viewBox="0 0 20 28" aria-hidden fill="currentColor">
      {ramo === 'barbearia' && <><path d="M3 9.500a7 7 0 0 1 14-1.200L3.300 14.800z" /><path d="M3 17.300 17 10.700v4.600L3.200 21.700z" /><path d="M4.200 23.500 17 17.600v1.400a7 7 0 0 1-12.800 4.500z" /></>}
      {ramo === 'clinica' && <><path d="M9 26C2.500 22 1 13 9 3z" /><path d="M11 26c6.500-4 8-13 0-23z" opacity=".62" /></>}
      {ramo === 'pet' && <><ellipse cx="3.600" cy="12.500" rx="2.200" ry="3" /><ellipse cx="7.700" cy="7.600" rx="2.200" ry="3.200" /><ellipse cx="12.300" cy="7.600" rx="2.200" ry="3.200" /><ellipse cx="16.400" cy="12.500" rx="2.200" ry="3" /><path d="M10 13c3 0 6 4 6 7 0 2.400-2 3-3.300 2.500-1.800-.6-3.600-.6-5.400 0C6 23 4 22.400 4 20c0-3 3-7 6-7z" /></>}
      {ramo === 'estudio' && <><path d="M2 13a8 8 0 0 1 16 0h-4a4 4 0 0 0-8 0z" /><path d="M2 15.500a8 8 0 0 0 16 0h-4a4 4 0 0 1-8 0z" opacity=".62" /></>}
    </svg>
  );
}
