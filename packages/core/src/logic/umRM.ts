import type { SerieRow } from '../tipos';

/** 1RM estimado pela fórmula de Epley: carga × (1 + reps/30). */
export function umRM(carga: number, reps: number): number {
  if (reps <= 0 || carga <= 0) return 0;
  if (reps === 1) return carga;
  return carga * (1 + reps / 30);
}

/** Carga que permite fazer `reps` repetições deixando `rir` sobrando, a partir de um 1RM. */
export function cargaParaReps(umrm: number, reps: number, rir = 0): number {
  return umrm / (1 + (reps + rir) / 30);
}

export function seriesValidas<T extends Pick<SerieRow, 'tipo' | 'reps'>>(series: T[]): T[] {
  return series.filter((s) => s.tipo !== 'aquecimento' && s.reps > 0);
}

export function melhor1RM(series: Pick<SerieRow, 'carga_kg' | 'reps' | 'tipo'>[]): number {
  return seriesValidas(series).reduce((m, s) => Math.max(m, umRM(s.carga_kg, s.reps)), 0);
}

export function volumeKg(series: Pick<SerieRow, 'carga_kg' | 'reps' | 'tipo'>[]): number {
  return seriesValidas(series).reduce((t, s) => t + s.carga_kg * s.reps, 0);
}

export const arred1 = (n: number) => Math.round(n * 10) / 10;
