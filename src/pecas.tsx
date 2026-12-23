import { Apple, ArrowUpRight, Dumbbell, Flower2, PawPrint, Scissors, Toothbrush, X, type LucideIcon } from 'lucide-react';
import { createContext, useContext, useEffect, useId, useRef, useState, useSyncExternalStore, type ReactNode } from 'react';
import { textoDaFalha } from './dados/api';
import type { MarcaId, Ramo } from './dados/ramos';
import type { Hora } from './dados/tipos';
import { NOME_SITUACAO, type Situacao } from './regras';

/* ---------- rota pelo #, sem biblioteca ---------- */

const ouvirRota = (f: () => void) => { window.addEventListener('hashchange', f); return () => window.removeEventListener('hashchange', f); };
export function useRota() {
  const h = useSyncExternalStore(ouvirRota, () => location.hash);
  const [tela = '', arg, ...resto] = h.replace(/^#\/?/, '').split('/');
  return { tela: tela || 'hoje', arg: arg ? decodeURIComponent(arg) : undefined, resto };
}
export const ir = (r: string) => { location.hash = `#/${r}`; };
/** Vai sem deixar o passo no botão de voltar. */
export const troca = (r: string) => location.replace(`#/${r}`);
/** Dentro de outra página, como a dos sites de demonstração. */
export const DENTRO = window.self !== window.top;

/** As cores do ramo valem pra página inteira, gavetas incluídas. */
export function useCor({ cor }: Ramo) {
  useEffect(() => { for (const [k, v] of Object.entries(cor)) document.documentElement.style.setProperty(`--${k}`, v); }, [cor]);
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

const DESENHO: Record<MarcaId, LucideIcon> = { dente: Toothbrush, maca: Apple, clinica: Flower2, barbearia: Scissors, pet: PawPrint, estudio: Dumbbell };
export const Desenho = ({ ramo }: { ramo: MarcaId }) => { const D = DESENHO[ramo]; return <D className="desenho" aria-hidden />; };

/** A fichinha do ramo: poste de barbeiro, pata, folha ou anel de pilates. */
export function Marca({ ramo }: { ramo: MarcaId }) {
  return (
    <svg className="marca" viewBox="0 0 20 28" aria-hidden fill="currentColor">
      {ramo === 'barbearia' && <><path d="M3 9.500a7 7 0 0 1 14-1.200L3.300 14.800z" /><path d="M3 17.300 17 10.700v4.600L3.200 21.700z" /><path d="M4.200 23.500 17 17.600v1.400a7 7 0 0 1-12.800 4.500z" /></>}
      {ramo === 'clinica' && <><path d="M9 26C2.500 22 1 13 9 3z" /><path d="M11 26c6.500-4 8-13 0-23z" opacity=".62" /></>}
      {ramo === 'pet' && <><ellipse cx="3.600" cy="12.500" rx="2.200" ry="3" /><ellipse cx="7.700" cy="7.600" rx="2.200" ry="3.200" /><ellipse cx="12.300" cy="7.600" rx="2.200" ry="3.200" /><ellipse cx="16.400" cy="12.500" rx="2.200" ry="3" /><path d="M10 13c3 0 6 4 6 7 0 2.400-2 3-3.300 2.500-1.800-.6-3.600-.6-5.400 0C6 23 4 22.400 4 20c0-3 3-7 6-7z" /></>}
      {ramo === 'dente' && <path d="M5.200 4C2.300 4 1 6.600 1.300 10c.3 3.200 1.500 4.600 2 8.200C3.800 22 4.200 25.500 6.400 25.500c2.400 0 1.500-6.500 3.600-6.500s1.200 6.500 3.600 6.500c2.200 0 2.600-3.500 3.100-7.300.5-3.600 1.700-5 2-8.200.3-3.400-1-6-3.900-6-2 0-2.900 1.200-4.800 1.200S7.200 4 5.200 4z" />}
      {ramo === 'maca' && <><path d="M10 10.200C7.400 7.600 1 8.600 1 15.600 1 21 4.600 26 7.600 26c1.100 0 1.500-.6 2.400-.6s1.300.6 2.400.6c3 0 6.600-5 6.600-10.400 0-7-6.400-8-9-5.400z" /><path d="M10.300 7.800c0-3.200 2-5.300 5.200-5.300 0 3.200-2 5.300-5.200 5.300z" opacity=".62" /></>}
      {ramo === 'estudio' && <><path d="M2 13a8 8 0 0 1 16 0h-4a4 4 0 0 0-8 0z" /><path d="M2 15.500a8 8 0 0 0 16 0h-4a4 4 0 0 1-8 0z" opacity=".62" /></>}
    </svg>
  );
}

/** A marca da casa: o C é a caderneta, a fita é o marcador de página. As letras são curvas da Mona Sans. */
export const Logo = () => (
  <svg className="logo" viewBox="0 0 407 64" role="img" aria-label="Caderneta" fill="currentColor">
    <path d="M19 2H34.500V18.500H25A5.500 5.500 0 0 0 19.500 24V40A5.500 5.500 0 0 0 25 45.500H49.500A6.500 6.500 0 0 1 56 52V55.500A6.500 6.500 0 0 1 49.500 62H19A16 16 0 0 1 3 46V18A16 16 0 0 1 19 2Z" />
    <path className="logo-fita" d="M39.500 2H49.500A6.500 6.500 0 0 1 56 8.500V34.600A1.400 1.400 0 0 1 53.680 35.650L47.750 30.500L41.820 35.650A1.400 1.400 0 0 1 39.500 34.600Z" />
    <path d="M80.31 62.74Q76.27 62.74 72.98 61.22Q69.69 59.7 67.3 56.77Q64.91 53.85 63.64 49.57Q62.36 45.29 62.36 39.94Q62.36 32.7 64.63 27.56Q66.89 22.41 70.92 19.74Q74.96 17.06 80.31 17.06Q83.68 17.06 86.4 18.09Q89.11 19.12 91.09 20.97Q93.06 22.82 93.97 25.29L94.63 25.29L95.12 17.88L106.56 17.88L106.56 62L95.12 62L94.63 54.51L93.97 54.51Q92.65 58.21 88.99 60.48Q85.33 62.74 80.31 62.74ZM84.67 52.95Q87.96 52.95 90.14 51.55Q92.32 50.15 93.39 47.68Q94.46 45.21 94.46 42.08L94.46 37.72Q94.46 34.51 93.35 32.08Q92.24 29.65 90.06 28.26Q87.88 26.86 85 26.86Q81.54 26.86 79.28 28.42Q77.01 29.98 75.86 32.91Q74.71 35.83 74.71 39.94Q74.71 43.89 75.78 46.86Q76.85 49.82 79.07 51.38Q81.29 52.95 84.67 52.95ZM129.19 62.74Q125.16 62.74 121.87 61.22Q118.58 59.7 116.19 56.77Q113.8 53.85 112.53 49.57Q111.25 45.29 111.25 39.94Q111.25 32.7 113.52 27.56Q115.78 22.41 119.81 19.74Q123.84 17.06 129.19 17.06Q132.57 17.06 135.28 18.09Q138 19.12 139.98 20.97Q141.95 22.82 142.86 25.29L143.35 25.29L143.35 2L155.45 2L155.45 62L144.01 62L143.52 54.51L142.86 54.51Q141.54 58.21 137.88 60.48Q134.21 62.74 129.19 62.74ZM133.56 52.95Q136.85 52.95 139.03 51.55Q141.21 50.15 142.28 47.68Q143.35 45.21 143.35 42.08L143.35 37.72Q143.35 34.51 142.24 32.08Q141.13 29.65 138.95 28.26Q136.77 26.86 133.89 26.86Q130.43 26.86 128.17 28.42Q125.9 29.98 124.75 32.91Q123.6 35.83 123.6 39.94Q123.6 43.89 124.67 46.86Q125.74 49.82 127.96 51.38Q130.18 52.95 133.56 52.95ZM181.38 62.82Q174.46 62.82 169.65 60.02Q164.83 57.23 162.28 52.12Q159.73 47.02 159.73 40.27Q159.73 33.11 162.32 27.93Q164.91 22.74 169.65 19.9Q174.38 17.06 180.88 17.06Q188.45 17.06 193.27 20.35Q198.08 23.65 200.22 29.41Q202.36 35.17 201.62 42.58L171.58 42.58Q171.58 46.2 172.77 48.71Q173.97 51.22 176.19 52.45Q178.41 53.69 181.38 53.69Q184.83 53.69 186.97 52.29Q189.11 50.89 189.85 48.58L201.29 48.58Q200.63 52.95 197.92 56.12Q195.2 59.28 190.96 61.05Q186.73 62.82 181.38 62.82ZM171.58 36.24L170.51 35.09L190.92 35.09L189.77 36.24Q189.93 32.78 188.82 30.6Q187.71 28.42 185.7 27.27Q183.68 26.12 180.88 26.12Q178.08 26.12 175.98 27.31Q173.89 28.5 172.77 30.77Q171.66 33.03 171.58 36.24ZM205.9 62L205.9 17.88L216.85 17.88L217.34 24.96L217.75 24.96Q219.24 20.68 222.49 19Q225.74 17.31 229.93 17.31Q230.68 17.31 231.25 17.31Q231.83 17.31 232.4 17.31L232.4 28.67Q231.99 28.67 231.25 28.67Q230.51 28.67 229.69 28.67Q225.66 28.67 223.1 29.86Q220.55 31.05 219.32 33.36Q218.08 35.66 218 38.95L218 62ZM235.78 62L235.78 17.88L247.38 17.88L247.88 25.87L248.37 25.87Q250.18 21.42 253.97 19.24Q257.75 17.06 262.45 17.06Q265.74 17.06 268.58 18.09Q271.42 19.12 273.52 21.26Q275.61 23.4 276.81 26.9Q278 30.4 278 35.33L278 62L265.9 62L265.9 37.97Q265.9 34.26 265.04 31.79Q264.17 29.33 262.36 28.13Q260.55 26.94 257.59 26.94Q254.46 26.94 252.32 28.42Q250.18 29.9 249.03 32.29Q247.88 34.67 247.88 37.47L247.88 62ZM303.84 62.82Q296.93 62.82 292.12 60.02Q287.3 57.23 284.75 52.12Q282.2 47.02 282.2 40.27Q282.2 33.11 284.79 27.93Q287.38 22.74 292.12 19.9Q296.85 17.06 303.35 17.06Q310.92 17.06 315.74 20.35Q320.55 23.65 322.69 29.41Q324.83 35.17 324.09 42.58L294.05 42.58Q294.05 46.2 295.24 48.71Q296.44 51.22 298.66 52.45Q300.88 53.69 303.84 53.69Q307.3 53.69 309.44 52.29Q311.58 50.89 312.32 48.58L323.76 48.58Q323.1 52.95 320.39 56.12Q317.67 59.28 313.43 61.05Q309.19 62.82 303.84 62.82ZM294.05 36.24L292.98 35.09L313.39 35.09L312.24 36.24Q312.4 32.78 311.29 30.6Q310.18 28.42 308.17 27.27Q306.15 26.12 303.35 26.12Q300.55 26.12 298.45 27.31Q296.35 28.5 295.24 30.77Q294.13 33.03 294.05 36.24ZM343.68 62Q338 62 335.28 59.33Q332.57 56.65 332.57 50.81L332.57 27.6L324.67 27.6L324.67 17.88L332.57 17.88L332.57 5.87L344.67 4.72L344.67 17.88L353.56 17.88L353.56 27.6L344.67 27.6L344.67 48.58Q344.67 50.64 345.66 51.38Q346.64 52.12 348.45 52.12L353.56 52.12L353.56 62ZM373.47 62.74Q369.44 62.74 366.15 61.22Q362.86 59.7 360.47 56.77Q358.08 53.85 356.81 49.57Q355.53 45.29 355.53 39.94Q355.53 32.7 357.8 27.56Q360.06 22.41 364.09 19.74Q368.12 17.06 373.47 17.06Q376.85 17.06 379.56 18.09Q382.28 19.12 384.26 20.97Q386.23 22.82 387.14 25.29L387.8 25.29L388.29 17.88L399.73 17.88L399.73 62L388.29 62L387.8 54.51L387.14 54.51Q385.82 58.21 382.16 60.48Q378.49 62.74 373.47 62.74ZM377.84 52.95Q381.13 52.95 383.31 51.55Q385.49 50.15 386.56 47.68Q387.63 45.21 387.63 42.08L387.63 37.72Q387.63 34.51 386.52 32.08Q385.41 29.65 383.23 28.26Q381.05 26.86 378.17 26.86Q374.71 26.86 372.45 28.42Q370.18 29.98 369.03 32.91Q367.88 35.83 367.88 39.94Q367.88 43.89 368.95 46.86Q370.02 49.82 372.24 51.38Q374.46 52.95 377.84 52.95Z" />
  </svg>
);
