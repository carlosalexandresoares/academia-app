import { arredondar } from './progressao';

export const ANILHAS_PADRAO = [25, 20, 15, 10, 5, 2.5, 1.25];

/** O que colocar de cada lado da barra para chegar na carga total. */
export function anilhasPorLado(total: number, barra = 20, disponiveis = ANILHAS_PADRAO) {
  if (total <= barra) return { lado: [] as number[], falta: Math.max(0, total - barra) };
  let resto = (total - barra) / 2;
  const lado: number[] = [];
  const ordenadas = [...disponiveis].sort((a, b) => b - a);
  for (const p of ordenadas) while (resto >= p - 1e-9) { lado.push(p); resto -= p; }
  return { lado, falta: Math.round(resto * 2 * 100) / 100 };
}

export interface SerieAquecimento { carga: number; reps: number; pct: number }

/**
 * Aquecimento automático: 40% × 10, 60% × 5, 80% × 2 da carga do dia,
 * arredondado para anilhas reais. Cargas leves demais não precisam de aquecimento.
 */
export function gerarAquecimento(cargaDia: number, barra = 20, passo = 2.5): SerieAquecimento[] {
  if (cargaDia < barra + 10) return [];
  const esquema: [number, number][] = [[0.4, 10], [0.6, 5], [0.8, 2]];
  const out: SerieAquecimento[] = [];
  for (const [pct, reps] of esquema) {
    const carga = Math.max(barra, arredondar(cargaDia * pct, passo));
    if (carga >= cargaDia) continue;
    if (out.length && out[out.length - 1].carga === carga) continue;
    out.push({ carga, reps, pct: Math.round(pct * 100) });
  }
  return out;
}
