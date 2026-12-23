import { hoje } from '../regras';
import { gerarExemplo } from './exemplo';
import type { Base } from './tipos';
import { SO_VITRINE } from './vitrine';

/** Os exemplos ficam só no navegador, um negócio por chave. Várias janelas abertas veem o mesmo. */
const PREFIXO = 'caderneta:2:';
export const chaveGuardada = (chave: string) => PREFIXO + chave;

// sem localStorage (janela anônima travada, por exemplo), vale enquanto a página estiver aberta
const naMemoria = new Map<string, Base>();

/** Exemplo de outro dia, sem nenhuma mudança, é jogado fora pra agenda não ficar velha. Na vitrine, cada dia começa do zero. */
export function leExemplo(chave: string): Base | undefined {
  try {
    const b = JSON.parse(localStorage.getItem(PREFIXO + chave) ?? 'null') as Base | null;
    if (b) return b.criado === hoje() || (b.mexido && !SO_VITRINE) ? b : undefined;
  } catch { /* dado ilegível ou bloqueado */ }
  return naMemoria.get(chave);
}

/** Devolve se coube. Quando falta espaço, sai primeiro o que ninguém mexeu. */
export function guardaExemplo(chave: string, base: Base) {
  naMemoria.set(chave, base);
  const texto = JSON.stringify(base);
  try { localStorage.setItem(PREFIXO + chave, texto); return true; } catch { /* sem espaço: tenta abrir */ }
  try {
    for (const k of Object.keys(localStorage)) {
      if (k.startsWith(PREFIXO) && k !== PREFIXO + chave && !(JSON.parse(localStorage.getItem(k) ?? '{}') as Base).mexido) localStorage.removeItem(k);
    }
    localStorage.setItem(PREFIXO + chave, texto);
    return true;
  } catch { return false; }
}

export function exemploDe(chave: string): Base {
  const tem = leExemplo(chave);
  if (tem) return tem;
  const nova = gerarExemplo(chave);
  guardaExemplo(chave, nova);
  return nova;
}
