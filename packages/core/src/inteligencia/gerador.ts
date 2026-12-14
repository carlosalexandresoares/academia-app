import { EXERCICIOS } from '../exercicios';
import { FAIXA_VOLUME } from '../logic/volume';
import type { Articulacao, Equipamento, Exercicio, Grupo, Nivel, Objetivo, Padrao } from '../tipos';
import { NIVEIS } from '../tipos';

export interface Questionario {
  objetivo: Objetivo;
  nivel: Nivel;
  dias_semana: number;
  minutos_treino: number;
  equipamentos: Equipamento[];
  limitacoes: Articulacao[];
}

export function escolherDivisao(dias: number) {
  if (dias <= 3) return { nome: 'Full Body', fichas: ['Full Body A', 'Full Body B', 'Full Body C'].slice(0, Math.max(1, dias)) };
  if (dias === 4) return { nome: 'Superior/Inferior', fichas: ['Superior A', 'Inferior A', 'Superior B', 'Inferior B'] };
  return { nome: 'Push/Pull/Legs', fichas: ['Push', 'Pull', 'Legs', 'Push B', 'Pull B', 'Legs B'].slice(0, dias) };
}

/** Vagas por padrão de movimento em cada tipo de ficha, em ordem de prioridade. */
export const VAGAS: Record<string, Padrao[]> = {
  'Full Body A': ['agachar', 'empurrar_horizontal', 'puxar_vertical', 'dobrar_quadril', 'empurrar_vertical', 'puxar_horizontal', 'isolar_biceps', 'isolar_triceps', 'core', 'panturrilha'],
  'Full Body B': ['dobrar_quadril', 'empurrar_vertical', 'puxar_horizontal', 'avanco', 'empurrar_horizontal', 'puxar_vertical', 'isolar_ombro', 'flexao_joelho', 'core', 'panturrilha'],
  'Full Body C': ['agachar', 'puxar_vertical', 'empurrar_horizontal', 'gluteo', 'puxar_horizontal', 'isolar_ombro', 'isolar_triceps', 'isolar_biceps', 'core'],
  'Superior A': ['empurrar_horizontal', 'puxar_horizontal', 'empurrar_vertical', 'puxar_vertical', 'isolar_biceps', 'isolar_triceps', 'isolar_ombro', 'isolar_peito'],
  'Superior B': ['empurrar_vertical', 'puxar_vertical', 'empurrar_horizontal', 'puxar_horizontal', 'isolar_ombro', 'isolar_triceps', 'isolar_biceps', 'isolar_ombro_post'],
  'Inferior A': ['agachar', 'dobrar_quadril', 'avanco', 'extensao_joelho', 'flexao_joelho', 'panturrilha', 'core', 'gluteo'],
  'Inferior B': ['dobrar_quadril', 'agachar', 'gluteo', 'flexao_joelho', 'extensao_joelho', 'panturrilha', 'core', 'avanco'],
  Push: ['empurrar_horizontal', 'empurrar_vertical', 'empurrar_horizontal', 'isolar_peito', 'isolar_ombro', 'isolar_triceps', 'isolar_triceps', 'isolar_ombro'],
  Pull: ['puxar_vertical', 'puxar_horizontal', 'puxar_horizontal', 'isolar_ombro_post', 'isolar_biceps', 'isolar_biceps', 'trapezio', 'puxar_vertical'],
  Legs: ['agachar', 'dobrar_quadril', 'avanco', 'extensao_joelho', 'flexao_joelho', 'panturrilha', 'core', 'gluteo'],
};
VAGAS['Push B'] = VAGAS.Push;
VAGAS['Pull B'] = VAGAS.Pull;
VAGAS['Legs B'] = VAGAS.Legs;

export function exerciciosPorTempo(minutos: number): number {
  if (minutos <= 30) return 3;
  if (minutos <= 45) return 5;
  if (minutos <= 60) return 6;
  if (minutos <= 75) return 7;
  return 8;
}

export function faixaPorObjetivo(objetivo: Objetivo, composto: boolean) {
  switch (objetivo) {
    case 'forca': return composto ? { reps_min: 3, reps_max: 6, descanso_seg: 180 } : { reps_min: 6, reps_max: 10, descanso_seg: 150 };
    case 'hipertrofia': return composto ? { reps_min: 6, reps_max: 12, descanso_seg: 120 } : { reps_min: 8, reps_max: 12, descanso_seg: 90 };
    default: return composto ? { reps_min: 12, reps_max: 20, descanso_seg: 60 } : { reps_min: 12, reps_max: 20, descanso_seg: 45 };
  }
}

export function incrementoPadrao(e: Exercicio): number {
  if (e.equipamento === 'peso_corporal' || e.equipamento === 'barra_fixa' || e.equipamento === 'elastico') return 0;
  if (e.equipamento === 'halteres' || e.equipamento === 'kettlebell') return 2;
  if (e.equipamento === 'barra' && e.composto && ['agachar', 'dobrar_quadril'].includes(e.padrao)) return 5;
  return 2.5;
}

/** Filtros obrigatórios: equipamento disponível, nível compatível e fora das limitações. */
export function exercicioPermitido(e: Exercicio, q: Pick<Questionario, 'nivel' | 'equipamentos' | 'limitacoes'>): boolean {
  const equip = new Set<Equipamento>([...q.equipamentos, 'peso_corporal']);
  if (!equip.has(e.equipamento)) return false;
  if (NIVEIS.indexOf(e.nivel_min) > NIVEIS.indexOf(q.nivel)) return false;
  if (e.articulacoes.some((a) => q.limitacoes.includes(a))) return false;
  return true;
}

export interface ItemGerado {
  exercicio_id: string;
  series: number;
  reps_min: number;
  reps_max: number;
  descanso_seg: number;
  incremento_kg: number;
  carga_kg: number;
}
export interface PlanoGerado { divisao: string; fichas: { nome: string; itens: ItemGerado[] }[]; avisos: string[] }

export function gerarPlano(q: Questionario, biblioteca: Exercicio[] = EXERCICIOS): PlanoGerado {
  const divisao = escolherDivisao(q.dias_semana);
  const n = exerciciosPorTempo(q.minutos_treino);
  const usadosNoPlano = new Set<string>();
  const avisos: string[] = [];
  const candidatos = biblioteca.filter((e) => exercicioPermitido(e, q));

  const fichas = divisao.fichas.map((nomeFicha) => {
    const vagas = VAGAS[nomeFicha];
    const escolhidos: Exercicio[] = [];
    const naFicha = new Set<string>();
    for (const [i, padrao] of vagas.entries()) {
      if (escolhidos.length >= n) break;
      const op = candidatos.filter((e) => e.padrao === padrao && !naFicha.has(e.id));
      if (!op.length) continue;
      const prefereComposto = i < 2;
      op.sort((a, b) => {
        if (prefereComposto && a.composto !== b.composto) return a.composto ? -1 : 1;
        const ua = usadosNoPlano.has(a.id) ? 1 : 0, ub = usadosNoPlano.has(b.id) ? 1 : 0;
        // Nas fichas "B", prefere variar o exercício; nas outras, repetir os mesmos é bom para progredir.
        if (/ B$/.test(nomeFicha) && ua !== ub) return ua - ub;
        return 0;
      });
      const e = op[0];
      escolhidos.push(e); naFicha.add(e.id); usadosNoPlano.add(e.id);
    }
    return { nome: nomeFicha, escolhidos };
  });

  // Quantas vezes por semana cada músculo aparece como principal, para dividir o volume.
  const ocorrencias = new Map<Grupo, number>();
  for (const f of fichas) for (const e of f.escolhidos) ocorrencias.set(e.grupo, (ocorrencias.get(e.grupo) ?? 0) + 1);
  const [vMin, vMax] = FAIXA_VOLUME[q.nivel];
  const alvo = (vMin + vMax) / 2;

  const out = fichas.map((f) => ({
    nome: f.nome,
    itens: f.escolhidos.map((e): ItemGerado => {
      const faixa = faixaPorObjetivo(q.objetivo, e.composto);
      const porExercicio = alvo / (ocorrencias.get(e.grupo) ?? 1);
      const maxSeries = q.nivel === 'iniciante' ? 4 : 5;
      const series = Math.min(maxSeries, Math.max(2, Math.round(porExercicio)));
      return { exercicio_id: e.id, series: e.composto ? series : Math.min(series, 4), ...faixa, incremento_kg: incrementoPadrao(e), carga_kg: 0 };
    }),
  }));

  for (const f of out) if (f.itens.length < n) avisos.push(`${f.nome}: só ${f.itens.length} exercícios compatíveis com seus equipamentos e limitações.`);
  return { divisao: divisao.nome, fichas: out, avisos };
}
