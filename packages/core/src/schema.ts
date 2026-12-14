import type { NomeTabela } from './tipos';

/**
 * Fonte única da estrutura do banco. A API gera as tabelas do Postgres a partir daqui
 * e o app de celular vai gerar as do SQLite. Para mudar a estrutura, acrescente colunas
 * (nunca renomeie): a migração cria as que faltam sem perder dados.
 */
export type TipoColuna = 'text' | 'int' | 'real' | 'bool' | 'json';

export const VERSAO_SCHEMA = 1;

export const TABELAS: Record<NomeTabela, Record<string, TipoColuna>> = {
  perfil: {
    nome: 'text', nascimento: 'text', sexo: 'text', altura_cm: 'real', objetivo: 'text', nivel: 'text',
    dias_semana: 'int', minutos_treino: 'int', equipamentos: 'json', limitacoes: 'json',
    meta_peso_kg: 'real', meta_peso_data: 'text', agua_ml_kg: 'real', proteina_g_kg: 'real',
  },
  exercicios: {
    nome: 'text', grupo: 'text', secundarios: 'json', equipamento: 'text', padrao: 'text', composto: 'bool',
    nivel_min: 'text', articulacoes: 'json', instrucoes: 'json', erros_comuns: 'json', midia: 'text', personalizado: 'bool',
  },
  fichas: { nome: 'text', ordem: 'int', ativa: 'bool' },
  ficha_exercicios: {
    ficha_id: 'text', exercicio_id: 'text', ordem: 'int', series: 'int', reps_min: 'int', reps_max: 'int',
    carga_kg: 'real', descanso_seg: 'int', incremento_kg: 'real', metodo: 'text',
  },
  sessoes: {
    ficha_id: 'text', inicio: 'text', fim: 'text', notas: 'text', sono: 'int', energia: 'int', dor: 'int',
    prontidao: 'int', fase: 'text',
  },
  series: {
    sessao_id: 'text', exercicio_id: 'text', numero: 'int', carga_kg: 'real', reps: 'int', rir: 'int',
    tipo: 'text', feita_em: 'text', descanso_real_seg: 'int',
  },
  peso_corporal: { data: 'text', peso_kg: 'real' },
  medidas: { data: 'text', tipo: 'text', valor_cm: 'real' },
  fotos: { data: 'text', pose: 'text', dados: 'text' },
  recordes: { exercicio_id: 'text', tipo: 'text', valor: 'real', data: 'text', serie_id: 'text', sessao_id: 'text', detalhe: 'text' },
  ciclos: { inicio: 'text', semanas: 'int', bloco: 'text' },
  relatorios: { semana: 'text', texto: 'text' },
  configuracoes: { valor: 'text' },
  cardio: { data: 'text', tipo: 'text', duracao_min: 'real', distancia_km: 'real', calorias: 'real' },
  diario: { agua_ml: 'real', proteina_g: 'real' },
};

export const NOMES_TABELAS = Object.keys(TABELAS) as NomeTabela[];
