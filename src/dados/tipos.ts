export type RamoId = 'clinica' | 'barbearia' | 'pet' | 'estudio';

export type Status = 'marcado' | 'chegou' | 'feito' | 'faltou' | 'cancelado';
export type Pagamento = 'Pix' | 'Cartão' | 'Dinheiro';

export interface Servico {
  id: string;
  nome: string;
  min: number;
  preco: number;
}

export interface Profissional {
  id: string;
  nome: string;
  papel: string;
  /** fração do valor do atendimento, de 0 a 1 */
  comissao: number;
  /** dias da semana em que atende, 0 = domingo */
  dias: number[];
}

export interface Cliente {
  id: string;
  nome: string;
  tel: string;
  nota: string;
  /** nome do pet, por exemplo */
  extra?: string;
}

export interface Hora {
  id: string;
  clienteId: string;
  servicoId: string;
  profId: string;
  /** AAAA-MM-DD */
  dia: string;
  /** minutos desde a meia-noite */
  ini: number;
  min: number;
  preco: number;
  status: Status;
  pag?: Pagamento;
  /** marcado pela página pública */
  peloLink?: boolean;
  /** a comissão combinada quando o atendimento foi concluído */
  comissao?: number;
}

export interface Gasto {
  id: string;
  dia: string;
  desc: string;
  valor: number;
}

export interface Base {
  negocio: string;
  /** endereço da página de marcação, só em conta de verdade */
  link?: string;
  abre: number;
  fecha: number;
  servicos: Servico[];
  profs: Profissional[];
  clientes: Cliente[];
  horas: Hora[];
  gastos: Gasto[];
  /** quanto a pessoa quer que entre no mês */
  meta?: number;
  /** dia em que o exemplo foi gerado */
  criado: string;
  /** a pessoa já mudou alguma coisa */
  mexido: boolean;
}
