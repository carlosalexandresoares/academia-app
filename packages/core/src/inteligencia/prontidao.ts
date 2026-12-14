import type { SerieRow } from '../tipos';
import type { Ctx } from './contexto';

/**
 * Nota de prontidão de 0 a 100.
 * sono, energia e dor de 1 a 5; quedaReps = % de repetições a menos que o normal na última sessão.
 */
export function prontidao(sono: number, energia: number, dor: number, quedaReps = 0): number {
  const base = (((sono - 1) + (energia - 1) + (5 - dor)) / 12) * 100;
  return Math.max(0, Math.min(100, Math.round(base - quedaReps)));
}

/** % de repetições a menos na sessão `ultima` comparada à `anterior`, nas mesmas cargas. */
export function quedaReps(ultima: SerieRow[], anterior: SerieRow[]): number {
  let feitas = 0, normais = 0;
  const chave = (s: SerieRow) => `${s.exercicio_id}|${s.carga_kg.toFixed(2)}`;
  const ant = new Map<string, number[]>();
  for (const s of anterior) {
    if (s.tipo === 'aquecimento') continue;
    const l = ant.get(chave(s)) ?? []; l.push(s.reps); ant.set(chave(s), l);
  }
  const usados = new Map<string, number>();
  for (const s of ultima) {
    if (s.tipo === 'aquecimento') continue;
    const l = ant.get(chave(s));
    if (!l) continue;
    const i = usados.get(chave(s)) ?? 0;
    if (i >= l.length) continue;
    usados.set(chave(s), i + 1);
    feitas += s.reps; normais += l[i];
  }
  if (!normais) return 0;
  return Math.max(0, Math.round((1 - feitas / normais) * 100));
}

/** Queda de repetições da última sessão em relação à anterior com os mesmos exercícios. */
export function quedaRepsRecente(ctx: Ctx): number {
  const n = ctx.sessoes.length;
  if (n < 2) return 0;
  const ultima = ctx.seriesPorSessao.get(ctx.sessoes[n - 1].id) ?? [];
  const ids = new Set(ultima.map((s) => s.exercicio_id));
  for (let i = n - 2; i >= 0; i--) {
    const ant = ctx.seriesPorSessao.get(ctx.sessoes[i].id) ?? [];
    if (ant.some((s) => ids.has(s.exercicio_id))) return quedaReps(ultima, ant);
  }
  return 0;
}

export type FaixaProntidao = 'alta' | 'media' | 'baixa';

export function classificarProntidao(nota: number): { faixa: FaixaProntidao; titulo: string; texto: string } {
  if (nota >= 70) return { faixa: 'alta', titulo: 'Pronto para treinar', texto: 'Treino normal, pode tentar recorde.' };
  if (nota >= 40) return { faixa: 'media', titulo: 'Prontidão média', texto: 'Mantenha a carga, sem subir hoje.' };
  return { faixa: 'baixa', titulo: 'Prontidão baixa', texto: 'Treino leve (carga 10% menor e 1 série a menos) ou descanso.' };
}

export function avisoDor(dor: number): string | null {
  return dor >= 4
    ? 'Dor alta hoje: evite o exercício que dói e, se a dor persistir, procure um profissional de saúde.'
    : null;
}
