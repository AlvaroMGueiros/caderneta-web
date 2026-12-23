import { RAMOS, type Ramo } from './ramos';

/** Os negócios dos sites de demonstração. Serviços, preços, equipe e horário são os mesmos que cada site mostra. */
export interface Vitrine extends Ramo { chave: string }

const { clinica, barbearia } = RAMOS;

const LISTA: Vitrine[] = [
  {
    ...barbearia, chave: 'ze-navalha', negocio: 'Zé Navalha', abre: 9 * 60, fecha: 20 * 60,
    cor: { capa: '#1d1a17', dado: '#a5532f', suave: '#e6cfb4', destaque: '#e9a257', claro: '#eee4d8' },
    servicos: [['Corte', 40, 40, 5], ['Barba com navalha quente', 30, 30, 3], ['Degradê', 50, 45, 4], ['Pezinho e sobrancelha', 15, 15, 1], ['Corte e barba', 70, 60, 4], ['Corte infantil', 30, 35, 2]],
    profs: [['Zé Cordeiro', 'Tesoura, navalha e corte clássico', 0.5, [2, 3, 4, 5, 6]], ['Kaio Lemos', 'Degradê e cabelo crespo', 0.4, [2, 3, 4, 5, 6]], ['Duda Ferraz', 'Barba desenhada e infantil', 0.4, [2, 3, 4, 5, 6]]],
  },
  {
    ...clinica, chave: 'derme', negocio: 'Derme', abre: 9 * 60, fecha: 19 * 60, gente: 150,
    cor: { capa: '#5f2f28', dado: '#a86b60', suave: '#ecd0c8', destaque: '#f0b79a', claro: '#f4e6e1' },
    servicos: [['Limpeza de pele', 80, 180, 5], ['Microagulhamento', 60, 350, 2], ['Peeling químico', 50, 280, 3], ['Drenagem linfática', 60, 150, 4]],
    profs: [['Bianca Freitas', 'Biomédica esteta', 0.5, [1, 2, 3, 4, 5, 6]], ['Joana Prates', 'Esteticista', 0.4, [1, 2, 3, 4, 5]]],
  },
  {
    ...clinica, chave: 'arcada', nome: 'Odontologia', negocio: 'Arcada Odontologia', marca: 'dente', fecha: 18 * 60, gente: 235,
    p: { ...clinica.p, servico: 'tratamento', Servicos: 'Tratamentos', vez: 'consulta', vezes: 'consultas' },
    cor: { capa: '#2b4034', dado: '#64856f', suave: '#cbdccd', destaque: '#ecc57f', claro: '#e3eae1' },
    servicos: [['Avaliação com panorâmica', 45, 120, 4], ['Limpeza', 40, 150, 5], ['Restauração em resina', 60, 180, 4], ['Manutenção do aparelho', 30, 180, 5], ['Clareamento', 60, 690, 1]],
    profs: [['Helena Vasconcelos', 'Implante, prótese e canal', 0.5, [1, 3, 5]], ['Marina Cavalcanti', 'Ortodontia e clínica geral', 0.5, [2, 4, 6]]],
    ritmo: [24, 45],
    notas: ['Prefere anestesia sem adrenalina', 'Aparelho estético, troca de elástico', 'Alergia a dipirona', 'Clareamento caseiro em andamento', 'Pediu lembrete um dia antes'],
    material: ['Resinas e descartáveis', 380, 760],
  },
  {
    ...clinica, chave: 'bruno', nome: 'Nutrição', negocio: 'Bruno Teles', marca: 'maca', fecha: 18 * 60, gente: 165,
    p: { ...clinica.p, servico: 'atendimento', Servicos: 'Atendimentos', vez: 'consulta', vezes: 'consultas' },
    cor: { capa: '#a93a08', dado: '#ee6421', suave: '#ffd6bd', destaque: '#ffc48f', claro: '#fdebdf' },
    servicos: [['Primeira consulta', 60, 220, 2], ['Retorno', 40, 140, 5], ['Consulta online', 50, 180, 3]],
    profs: [['Bruno Teles', 'Nutricionista esportivo', 0, [1, 2, 3, 4, 5]]],
    ritmo: [24, 36],
    notas: ['Treina às 6h, em jejum', 'Intolerância a lactose', 'Meta: 4 kg de massa magra', 'Prova de 10 km em março', 'Viaja a trabalho toda semana'],
    gastos: [['Sala compartilhada', 5, 900], ['Internet', 12, 99], ['Contador', 15, 220]],
    material: ['Impressos e materiais', 40, 120],
  },
];

export const VITRINE: Record<string, Vitrine> = Object.fromEntries(LISTA.map(v => [v.chave, v]));

/** A versão publicada junto dos sites: só exemplo, sem servidor e sem conta. */
export const SO_VITRINE = import.meta.env.MODE === 'vitrine';

export const ehExemplo = (chave?: string | null): chave is string => !!chave && (chave in VITRINE || chave in RAMOS);
export const ramoDe = (chave: string): Ramo => VITRINE[chave] ?? RAMOS[chave as keyof typeof RAMOS] ?? clinica;
/** O que dá pra escolher em "Ramo do exemplo". */
export const EXEMPLOS: [chave: string, ramo: Ramo][] = SO_VITRINE
  ? [...LISTA.map(v => [v.chave, v] as [string, Ramo]), ['pet', RAMOS.pet], ['estudio', RAMOS.estudio]]
  : Object.values(RAMOS).map(r => [r.id, r]);
