import type { SerieRow, TipoRecorde } from '../tipos';
import { seriesValidas, umRM, volumeKg } from './umRM';

export interface RecordeBatido {
  tipo: TipoRecorde;
  valor: number;
  anterior: number;
  descricao: string;
}

type S = Pick<SerieRow, 'carga_kg' | 'reps' | 'tipo'>;

const fmt = (n: number) => (Math.round(n * 10) / 10).toLocaleString('pt-BR');

/**
 * Compara uma série nova com o histórico do exercício (sessões anteriores).
 * Sem histórico, não há recorde (a primeira vez não conta).
 */
export function recordesDaSerie(historico: S[], nova: S): RecordeBatido[] {
  const hist = seriesValidas(historico);
  if (nova.tipo === 'aquecimento' || nova.reps <= 0 || hist.length === 0) return [];
  const out: RecordeBatido[] = [];

  const maiorCarga = Math.max(...hist.map((s) => s.carga_kg));
  if (nova.carga_kg > maiorCarga) {
    out.push({ tipo: 'carga', valor: nova.carga_kg, anterior: maiorCarga, descricao: `Maior carga: ${fmt(nova.carga_kg)} kg` });
  }

  const mesmaCarga = hist.filter((s) => Math.abs(s.carga_kg - nova.carga_kg) < 0.01);
  if (mesmaCarga.length) {
    const maisReps = Math.max(...mesmaCarga.map((s) => s.reps));
    if (nova.reps > maisReps) {
      out.push({ tipo: 'reps_carga', valor: nova.reps, anterior: maisReps, descricao: `Mais repetições com ${fmt(nova.carga_kg)} kg: ${nova.reps}` });
    }
  }

  const melhor = Math.max(...hist.map((s) => umRM(s.carga_kg, s.reps)));
  const atual = umRM(nova.carga_kg, nova.reps);
  if (atual > melhor + 0.01) {
    out.push({ tipo: 'umrm', valor: atual, anterior: melhor, descricao: `1RM estimado: ${fmt(atual)} kg` });
  }
  return out;
}

/** Recorde de volume de um exercício na sessão, contra o volume das sessões anteriores. */
export function recordeVolume(volumesAnteriores: number[], seriesSessao: S[]): RecordeBatido | null {
  const v = volumeKg(seriesSessao);
  if (!volumesAnteriores.length || v <= 0) return null;
  const maior = Math.max(...volumesAnteriores);
  return v > maior ? { tipo: 'volume', valor: v, anterior: maior, descricao: `Maior volume na sessão: ${fmt(v)} kg` } : null;
}
