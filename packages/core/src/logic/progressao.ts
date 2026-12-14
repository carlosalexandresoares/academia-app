import type { Metodo } from '../tipos';
import { cargaParaReps, umRM } from './umRM';

export type Serie = { carga: number; reps: number; rir: number | null };
export type Config = { series: number; repsMin: number; repsMax: number; incremento: number; metodo?: Metodo };

export interface Sugestao {
  carga: number;
  reps: number;
  series: number;
  motivo: string;
  /** Ajustes extras aplicados (prontidão, fase do ciclo...). */
  ajustes: string[];
  podeRecorde: boolean;
  calibrar: boolean;
}

export const arredondar = (kg: number, passo = 2.5) => Math.max(0, Math.round(kg / passo) * passo);

const passoDe = (c: Config) => (c.incremento > 0 ? Math.min(c.incremento, 2.5) : 2.5);

/**
 * Dupla progressão (padrão): sobe repetições até o topo da faixa, depois sobe a carga.
 * Regras da Etapa 7 do guia.
 */
export function sugerirProxima(ultima: Serie[], penultima: Serie[] | null, c: Config) {
  const carga = Math.max(...ultima.map((s) => s.carga));
  const falhou = (ss: Serie[]) => ss.some((s) => s.reps < c.repsMin);
  const bateuTopo = ultima.length >= c.series && ultima.every((s) => s.reps >= c.repsMax && (s.rir ?? 0) >= 1);

  if (bateuTopo) {
    if (c.incremento <= 0) {
      return { carga, reps: c.repsMax, motivo: 'Topo da faixa com folga: acrescente carga (colete, anilha) ou aumente a faixa de repetições.' };
    }
    return { carga: carga + c.incremento, reps: c.repsMin, motivo: 'Todas as séries no topo com folga: suba a carga.' };
  }
  if (falhou(ultima) && penultima && falhou(penultima)) {
    return { carga: arredondar(carga * 0.9, passoDe(c)), reps: c.repsMin, motivo: 'Duas sessões abaixo do mínimo: reduza 10% e reconstrua.' };
  }
  const menorReps = Math.min(...ultima.map((s) => s.reps));
  return { carga, reps: Math.min(Math.max(menorReps + 1, c.repsMin), c.repsMax), motivo: 'Mantenha a carga e busque +1 repetição.' };
}

/** Progressão linear: sobe a carga toda sessão em que todas as séries foram completadas. */
export function sugerirLinear(ultima: Serie[], penultima: Serie[] | null, c: Config) {
  const carga = Math.max(...ultima.map((s) => s.carga));
  const alvo = c.repsMax;
  const completou = ultima.length >= c.series && ultima.every((s) => s.reps >= alvo);
  const falhou = (ss: Serie[]) => ss.some((s) => s.reps < alvo);
  if (completou) return { carga: carga + c.incremento, reps: alvo, motivo: 'Séries completas: suba a carga (progressão linear).' };
  if (falhou(ultima) && penultima && falhou(penultima)) {
    return { carga: arredondar(carga * 0.9, passoDe(c)), reps: alvo, motivo: 'Duas sessões sem completar: reduza 10% e reconstrua.' };
  }
  return { carga, reps: alvo, motivo: 'Repita a carga até completar todas as séries.' };
}

export interface Contexto {
  /** Carga cadastrada na ficha (usada quando não há histórico). */
  cargaFicha: number;
  /** Nota de prontidão do dia (0–100). */
  prontidao?: number | null;
  /** Fase do ciclo de periodização. */
  fase?: 'base' | 'acumulo' | 'pico' | 'deload' | null;
  composto?: boolean;
}

/**
 * Sugestão completa: progressão + recalibragem pela faixa + periodização + prontidão.
 * `ultima` e `penultima` devem conter só séries válidas (sem aquecimento).
 */
export function sugerirCarga(ultima: Serie[] | null, penultima: Serie[] | null, c: Config, ctx: Contexto): Sugestao {
  const ajustes: string[] = [];
  let series = c.series;
  let carga: number;
  let reps: number;
  let motivo: string;
  let calibrar = false;

  if (!ultima || ultima.length === 0) {
    if (ctx.cargaFicha > 0) {
      carga = ctx.cargaFicha; reps = c.repsMin;
      motivo = 'Primeira vez com esta ficha: comece pela carga cadastrada.';
    } else {
      carga = 0; reps = c.repsMax; calibrar = true;
      motivo = `Calibragem: ache uma carga que complete ${c.repsMax} repetições com 2 sobrando.`;
    }
  } else {
    const mediaReps = ultima.reduce((t, s) => t + s.reps, 0) / ultima.length;
    const fora = mediaReps > c.repsMax + 2 || mediaReps < c.repsMin - 2;
    if (fora && Math.max(...ultima.map((s) => s.carga)) > 0) {
      // A faixa mudou (ex.: bloco de força): recalcula a carga a partir do 1RM.
      const rm = Math.max(...ultima.map((s) => umRM(s.carga, s.reps)));
      carga = arredondar(cargaParaReps(rm, c.repsMin, 2), passoDe(c));
      reps = c.repsMin;
      motivo = `A faixa mudou para ${c.repsMin}–${c.repsMax}: carga recalculada pelo seu 1RM estimado.`;
    } else {
      const s = c.metodo === 'linear' ? sugerirLinear(ultima, penultima, c) : sugerirProxima(ultima, penultima, c);
      carga = s.carga; reps = s.reps; motivo = s.motivo;
    }
  }

  const cargaAnterior = ultima && ultima.length ? Math.max(...ultima.map((s) => s.carga)) : carga;
  let podeRecorde = true;

  switch (ctx.fase) {
    case 'acumulo':
      if (ctx.composto) { series += 1; ajustes.push('Semana de acúmulo: +1 série nos principais.'); }
      break;
    case 'pico':
      if (ctx.composto) { series += 2; ajustes.push('Semana de pico: +2 séries nos principais.'); }
      break;
    case 'deload':
      series = Math.max(1, Math.ceil(series / 2));
      carga = arredondar(cargaAnterior * 0.9, passoDe(c));
      podeRecorde = false;
      ajustes.push('Semana de deload: metade das séries, carga 10% menor, sem tentar recordes.');
      break;
  }

  const p = ctx.prontidao;
  if (p != null && ctx.fase !== 'deload') {
    if (p < 40) {
      carga = arredondar(Math.min(carga, cargaAnterior) * 0.9, passoDe(c));
      series = Math.max(1, series - 1);
      podeRecorde = false;
      ajustes.push(`Prontidão baixa (${p}): treino leve, carga 10% menor e 1 série a menos.`);
    } else if (p < 70) {
      if (carga > cargaAnterior) { carga = cargaAnterior; ajustes.push(`Prontidão média (${p}): mantenha a carga, sem subir.`); }
      podeRecorde = false;
    }
  }

  return { carga, reps, series, motivo, ajustes, podeRecorde, calibrar };
}
