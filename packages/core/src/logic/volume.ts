import type { Exercicio, Grupo, SerieRow } from '../tipos';

export const GRUPOS: Grupo[] = [
  'peito', 'costas', 'ombros', 'biceps', 'triceps', 'antebraco', 'trapezio',
  'abdomen', 'lombar', 'quadriceps', 'posterior', 'gluteos', 'panturrilha',
];

/** Grupos avaliados contra a faixa de volume do nível. */
export const GRUPOS_PRINCIPAIS: Grupo[] = ['peito', 'costas', 'ombros', 'quadriceps', 'posterior', 'gluteos', 'biceps', 'triceps'];

export const FAIXA_VOLUME = {
  iniciante: [8, 10],
  intermediario: [12, 16],
  avancado: [16, 20],
} as const;

export function grupoVazio(): Record<Grupo, number> {
  return Object.fromEntries(GRUPOS.map((g) => [g, 0])) as Record<Grupo, number>;
}

/**
 * Séries válidas por grupo muscular. O músculo principal conta 1 série;
 * nos compostos, cada secundário conta meia série.
 */
export function seriesPorGrupo(series: Pick<SerieRow, 'exercicio_id' | 'tipo' | 'reps'>[], exercicios: Record<string, Exercicio>) {
  const r = grupoVazio();
  for (const s of series) {
    if (s.tipo === 'aquecimento' || s.reps <= 0) continue;
    const e = exercicios[s.exercicio_id];
    if (!e) continue;
    r[e.grupo] += 1;
    if (e.composto) for (const g of e.secundarios) r[g] += 0.5;
  }
  return r;
}

/** Séries de empurrar e de puxar (pelo padrão de movimento). */
export function empurrarPuxar(series: Pick<SerieRow, 'exercicio_id' | 'tipo' | 'reps'>[], exercicios: Record<string, Exercicio>) {
  let empurrar = 0, puxar = 0;
  for (const s of series) {
    if (s.tipo === 'aquecimento' || s.reps <= 0) continue;
    const p = exercicios[s.exercicio_id]?.padrao;
    if (p === 'empurrar_horizontal' || p === 'empurrar_vertical') empurrar++;
    if (p === 'puxar_horizontal' || p === 'puxar_vertical') puxar++;
  }
  return { empurrar, puxar };
}
