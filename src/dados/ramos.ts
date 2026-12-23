import type { RamoId } from './tipos';

export type MarcaId = RamoId | 'dente' | 'maca';

/** Tudo o que muda de um ramo pro outro: palavras, cores da capa e exemplos. */
export interface Ramo {
  id: RamoId;
  nome: string;
  negocio: string;
  p: {
    cliente: string;
    clientes: string;
    Clientes: string;
    novoCliente: string;
    servico: string;
    Servicos: string;
    /** "3 sessões" */
    vez: string;
    vezes: string;
    extra?: string;
  };
  cor: { capa: string; dado: string; suave: string; destaque: string; claro: string };
  servicos: [nome: string, min: number, preco: number, peso: number][];
  profs: [nome: string, papel: string, comissao: number, dias: number[]][];
  /** de quantos em quantos dias as pessoas costumam voltar */
  ritmo: [number, number];
  notas: string[];
  extras?: string[];
  gastos: [desc: string, dia: number, valor: number][];
  material: [desc: string, de: number, ate: number];
  /** quando o desenho não é o do ramo */
  marca?: MarcaId;
  /** só no exemplo: expediente e tamanho da lista de clientes */
  abre?: number;
  fecha?: number;
  gente?: number;
}

export const RAMOS: Record<RamoId, Ramo> = {
  clinica: {
    id: 'clinica',
    nome: 'Clínica e estética',
    negocio: 'Clínica Jardim',
    p: {
      cliente: 'paciente', clientes: 'pacientes', Clientes: 'Pacientes', novoCliente: 'Novo paciente',
      servico: 'procedimento', Servicos: 'Procedimentos', vez: 'sessão', vezes: 'sessões',
    },
    cor: { capa: '#112B34', dado: '#4F8494', suave: '#B9DAE1', destaque: '#F2B24C', claro: '#DCE8EB' },
    servicos: [
      ['Limpeza de pele', 60, 160, 5], ['Drenagem linfática', 60, 140, 4], ['Massagem relaxante', 50, 130, 3],
      ['Peeling', 45, 220, 2], ['Avaliação', 30, 80, 2], ['Design de sobrancelha', 30, 55, 3],
    ],
    profs: [
      ['Lívia Torres', 'Esteticista', 0.4, [1, 2, 3, 4, 5]],
      ['Renata Lins', 'Fisioterapeuta', 0.45, [1, 2, 3, 4, 5, 6]],
      ['Caio Brandão', 'Massoterapeuta', 0.4, [2, 3, 4, 5, 6]],
    ],
    ritmo: [10, 32],
    notas: ['Pele sensível, evitar ácido', 'Prefere sala sem música', 'Alergia a lavanda', 'Pediu lembrete um dia antes', 'Está no terceiro mês do tratamento'],
    gastos: [['Aluguel', 5, 2800], ['Energia', 10, 640], ['Internet', 12, 119], ['Contador', 15, 320]],
    material: ['Cosméticos e descartáveis', 180, 420],
  },
  barbearia: {
    id: 'barbearia',
    nome: 'Barbearia',
    negocio: 'Barbearia Central',
    p: {
      cliente: 'cliente', clientes: 'clientes', Clientes: 'Clientes', novoCliente: 'Novo cliente',
      servico: 'serviço', Servicos: 'Serviços', vez: 'visita', vezes: 'visitas',
    },
    cor: { capa: '#231F1E', dado: '#A0673F', suave: '#E3C9AE', destaque: '#F0A63A', claro: '#EDE3DA' },
    servicos: [
      ['Corte', 30, 40, 5], ['Corte e barba', 50, 65, 5], ['Barba', 25, 30, 3],
      ['Sobrancelha', 15, 15, 1], ['Pigmentação', 45, 60, 1], ['Corte infantil', 30, 35, 2],
    ],
    profs: [
      ['Tiago Mendes', 'Corte e barba', 0.4, [1, 2, 3, 4, 5, 6]],
      ['Davi Rocha', 'Degradê e desenho', 0.4, [2, 3, 4, 5, 6]],
      ['Hugo Farias', 'Barba e acabamento', 0.35, [1, 2, 4, 5, 6]],
    ],
    ritmo: [9, 28],
    notas: ['Máquina 2 dos lados, tesoura em cima', 'Não gosta de navalha no pescoço', 'Traz o filho junto', 'Sempre chega dez minutos antes', 'Barba desenhada, sem tirar muito'],
    gastos: [['Aluguel', 5, 1500], ['Energia', 10, 380], ['Internet', 12, 99]],
    material: ['Lâminas e pomadas', 90, 240],
  },
  pet: {
    id: 'pet',
    nome: 'Pet shop',
    negocio: 'Pet da Praça',
    p: {
      cliente: 'tutor', clientes: 'tutores', Clientes: 'Tutores e pets', novoCliente: 'Novo tutor',
      servico: 'serviço', Servicos: 'Serviços', vez: 'visita', vezes: 'visitas', extra: 'Nome do pet',
    },
    cor: { capa: '#16294F', dado: '#4F74BE', suave: '#BCCFF2', destaque: '#FFC94A', claro: '#DEE6F5' },
    servicos: [
      ['Banho', 45, 55, 6], ['Banho e tosa', 90, 95, 4], ['Tosa higiênica', 40, 45, 3],
      ['Corte de unha', 15, 20, 2], ['Hidratação', 50, 75, 1], ['Escovação de dentes', 20, 25, 1],
    ],
    profs: [
      ['Bia Nogueira', 'Banho e tosa', 0.35, [1, 2, 3, 4, 5, 6]],
      ['Marcos Vidal', 'Tosa na tesoura', 0.4, [2, 3, 4, 5, 6]],
      ['Jéssica Prado', 'Banho', 0.3, [1, 2, 3, 5, 6]],
    ],
    ritmo: [8, 30],
    notas: ['Tem medo do secador', 'Usar xampu hipoalergênico', 'Fica agitado com outros cachorros', 'Lacinho azul no fim', 'Buscar pela porta lateral'],
    extras: ['Mel', 'Thor', 'Amora', 'Bento', 'Pipoca', 'Luna', 'Fumaça', 'Nina', 'Paçoca', 'Simba', 'Cacau', 'Tapioca', 'Bidu', 'Frida', 'Chico'],
    gastos: [['Aluguel', 5, 1900], ['Energia', 10, 720], ['Água', 11, 410], ['Internet', 12, 99]],
    material: ['Xampu e toalhas', 120, 330],
  },
  estudio: {
    id: 'estudio',
    nome: 'Estúdio e aulas',
    negocio: 'Estúdio Eixo',
    p: {
      cliente: 'aluno', clientes: 'alunos', Clientes: 'Alunos', novoCliente: 'Novo aluno',
      servico: 'aula', Servicos: 'Aulas', vez: 'aula', vezes: 'aulas',
    },
    cor: { capa: '#3B1B30', dado: '#9C5C80', suave: '#E6C3D5', destaque: '#F4A98E', claro: '#F0E1E9' },
    servicos: [
      ['Pilates individual', 50, 90, 5], ['Pilates em dupla', 50, 65, 4], ['Funcional', 45, 60, 3],
      ['Alongamento', 40, 50, 2], ['Avaliação física', 40, 100, 1],
    ],
    profs: [
      ['Helena Duarte', 'Pilates', 0.5, [1, 2, 3, 4, 5]],
      ['Igor Santana', 'Funcional', 0.45, [1, 2, 3, 4, 5, 6]],
      ['Paula Meireles', 'Pilates e alongamento', 0.5, [1, 3, 4, 5, 6]],
    ],
    ritmo: [5, 16],
    notas: ['Hérnia lombar, sem impacto', 'Joelho direito em recuperação', 'Quer treinar pra corrida', 'Prefere o primeiro horário'],
    gastos: [['Aluguel', 5, 2200], ['Energia', 10, 430], ['Internet', 12, 119], ['Manutenção dos aparelhos', 18, 260]],
    material: ['Acessórios', 60, 190],
  },
};

export const LISTA_RAMOS = Object.values(RAMOS);
