export type Nivel = 'iniciante' | 'intermediario' | 'avancado';
export type Objetivo = 'forca' | 'hipertrofia' | 'resistencia' | 'emagrecimento';

export type Grupo =
  | 'peito' | 'costas' | 'ombros' | 'biceps' | 'triceps' | 'antebraco' | 'trapezio'
  | 'abdomen' | 'lombar' | 'quadriceps' | 'posterior' | 'gluteos' | 'panturrilha';

export type Equipamento =
  | 'barra' | 'halteres' | 'maquina' | 'cabo' | 'peso_corporal' | 'barra_fixa' | 'kettlebell' | 'elastico';

export type Padrao =
  | 'empurrar_horizontal' | 'empurrar_vertical' | 'puxar_horizontal' | 'puxar_vertical'
  | 'agachar' | 'dobrar_quadril' | 'avanco' | 'gluteo'
  | 'isolar_peito' | 'isolar_ombro' | 'isolar_ombro_post' | 'isolar_biceps' | 'isolar_triceps'
  | 'extensao_joelho' | 'flexao_joelho' | 'panturrilha' | 'core' | 'trapezio' | 'antebraco';

export type Articulacao = 'ombro' | 'joelho' | 'lombar' | 'cotovelo' | 'punho' | 'quadril';

export const NIVEIS: Nivel[] = ['iniciante', 'intermediario', 'avancado'];

export const NOMES_GRUPO: Record<Grupo, string> = {
  peito: 'Peito', costas: 'Costas', ombros: 'Ombros', biceps: 'Bíceps', triceps: 'Tríceps',
  antebraco: 'Antebraço', trapezio: 'Trapézio', abdomen: 'Abdômen', lombar: 'Lombar',
  quadriceps: 'Quadríceps', posterior: 'Posterior de coxa', gluteos: 'Glúteos', panturrilha: 'Panturrilha',
};

export const NOMES_EQUIPAMENTO: Record<Equipamento, string> = {
  barra: 'Barra e anilhas', halteres: 'Halteres', maquina: 'Máquinas', cabo: 'Polia / cabo',
  peso_corporal: 'Peso corporal', barra_fixa: 'Barra fixa', kettlebell: 'Kettlebell', elastico: 'Elástico',
};

export const NOMES_PADRAO: Record<Padrao, string> = {
  empurrar_horizontal: 'Empurrar horizontal', empurrar_vertical: 'Empurrar vertical',
  puxar_horizontal: 'Puxar horizontal', puxar_vertical: 'Puxar vertical',
  agachar: 'Agachar', dobrar_quadril: 'Dobrar o quadril', avanco: 'Avanço (unilateral)', gluteo: 'Glúteo',
  isolar_peito: 'Isolador de peito', isolar_ombro: 'Isolador de ombro', isolar_ombro_post: 'Ombro posterior',
  isolar_biceps: 'Bíceps', isolar_triceps: 'Tríceps', extensao_joelho: 'Extensão de joelho',
  flexao_joelho: 'Flexão de joelho', panturrilha: 'Panturrilha', core: 'Core', trapezio: 'Trapézio', antebraco: 'Antebraço',
};

export const NOMES_ARTICULACAO: Record<Articulacao, string> = {
  ombro: 'Ombro', joelho: 'Joelho', lombar: 'Lombar', cotovelo: 'Cotovelo', punho: 'Punho', quadril: 'Quadril',
};

export const NOMES_OBJETIVO: Record<Objetivo, string> = {
  forca: 'Força', hipertrofia: 'Hipertrofia', resistencia: 'Resistência', emagrecimento: 'Emagrecimento',
};

export const NOMES_NIVEL: Record<Nivel, string> = {
  iniciante: 'Iniciante', intermediario: 'Intermediário', avancado: 'Avançado',
};

export interface Exercicio {
  id: string;
  nome: string;
  grupo: Grupo;
  secundarios: Grupo[];
  equipamento: Equipamento;
  padrao: Padrao;
  composto: boolean;
  nivel_min: Nivel;
  articulacoes: Articulacao[];
  instrucoes: string[];
  erros_comuns: string[];
  midia?: string | null;
  personalizado?: boolean;
  updated_at?: string;
  deleted?: boolean;
}

/* ---------- Linhas do banco (nomes de coluna iguais aos do banco) ---------- */

export interface Base { id: string; updated_at?: string; deleted?: boolean }

export interface Perfil extends Base {
  nome?: string | null;
  nascimento?: string | null;
  sexo?: string | null;
  altura_cm?: number | null;
  objetivo?: Objetivo | null;
  nivel?: Nivel | null;
  dias_semana?: number | null;
  minutos_treino?: number | null;
  equipamentos?: Equipamento[] | null;
  limitacoes?: Articulacao[] | null;
  meta_peso_kg?: number | null;
  meta_peso_data?: string | null;
  agua_ml_kg?: number | null;
  proteina_g_kg?: number | null;
}

export interface Ficha extends Base { nome: string; ordem: number; ativa: boolean }

export type Metodo = 'dupla' | 'linear';

export interface FichaExercicio extends Base {
  ficha_id: string;
  exercicio_id: string;
  ordem: number;
  series: number;
  reps_min: number;
  reps_max: number;
  carga_kg: number;
  descanso_seg: number;
  incremento_kg: number;
  metodo: Metodo;
}

export interface Sessao extends Base {
  ficha_id: string | null;
  inicio: string;
  fim: string | null;
  notas?: string | null;
  sono?: number | null;
  energia?: number | null;
  dor?: number | null;
  prontidao?: number | null;
  fase?: string | null;
}

export type TipoSerie = 'normal' | 'aquecimento';

export interface SerieRow extends Base {
  sessao_id: string;
  exercicio_id: string;
  numero: number;
  carga_kg: number;
  reps: number;
  rir: number | null;
  tipo: TipoSerie;
  feita_em: string;
  descanso_real_seg?: number | null;
}

export interface PesoRow extends Base { data: string; peso_kg: number }
export interface MedidaRow extends Base { data: string; tipo: string; valor_cm: number }
export interface FotoRow extends Base { data: string; pose: string; dados?: string | null }

export type TipoRecorde = 'carga' | 'reps_carga' | 'umrm' | 'volume';
export interface Recorde extends Base {
  exercicio_id: string;
  tipo: TipoRecorde;
  valor: number;
  data: string;
  serie_id?: string | null;
  sessao_id?: string | null;
  detalhe?: string | null;
}

export type Bloco = 'hipertrofia' | 'forca';
export interface Ciclo extends Base { inicio: string; semanas: number; bloco: Bloco }
export interface Relatorio extends Base { semana: string; texto: string }
export interface Configuracao extends Base { valor: string }
export interface Cardio extends Base { data: string; tipo: string; duracao_min: number; distancia_km?: number | null; calorias?: number | null }
/** id = data no formato AAAA-MM-DD */
export interface Diario extends Base { agua_ml: number; proteina_g: number }

export interface Banco {
  perfil: Perfil[];
  exercicios: Exercicio[];
  fichas: Ficha[];
  ficha_exercicios: FichaExercicio[];
  sessoes: Sessao[];
  series: SerieRow[];
  peso_corporal: PesoRow[];
  medidas: MedidaRow[];
  fotos: FotoRow[];
  recordes: Recorde[];
  ciclos: Ciclo[];
  relatorios: Relatorio[];
  configuracoes: Configuracao[];
  cardio: Cardio[];
  diario: Diario[];
}

export type NomeTabela = keyof Banco;

export const bancoVazio = (): Banco => ({
  perfil: [], exercicios: [], fichas: [], ficha_exercicios: [], sessoes: [], series: [],
  peso_corporal: [], medidas: [], fotos: [], recordes: [], ciclos: [], relatorios: [],
  configuracoes: [], cardio: [], diario: [],
});
