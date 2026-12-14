import { EXERCICIOS } from '../exercicios';
import { diaISO, diasEntre } from '../logic/datas';
import type { Banco, Exercicio, Nivel, Perfil, Sessao, SerieRow } from '../tipos';

/** Dados já organizados para as funções inteligentes. */
export interface Ctx {
  banco: Banco;
  exercicios: Record<string, Exercicio>;
  perfil: Perfil | null;
  /** Sessões finalizadas, em ordem de início. */
  sessoes: Sessao[];
  seriesPorSessao: Map<string, SerieRow[]>;
  meta: number;
  nivel: Nivel;
}

export function mapaExercicios(custom: Exercicio[] = [], biblioteca: Exercicio[] = EXERCICIOS): Record<string, Exercicio> {
  const m: Record<string, Exercicio> = {};
  for (const e of biblioteca) m[e.id] = e;
  for (const e of custom) if (!e.deleted) m[e.id] = { ...e, personalizado: true };
  return m;
}

export function criarContexto(banco: Banco, biblioteca: Exercicio[] = EXERCICIOS): Ctx {
  const sessoes = banco.sessoes.filter((s) => s.fim && !s.deleted).sort((a, b) => a.inicio.localeCompare(b.inicio));
  const seriesPorSessao = new Map<string, SerieRow[]>();
  for (const s of banco.series) {
    if (s.deleted) continue;
    const l = seriesPorSessao.get(s.sessao_id) ?? [];
    l.push(s);
    seriesPorSessao.set(s.sessao_id, l);
  }
  for (const l of seriesPorSessao.values()) l.sort((a, b) => a.feita_em.localeCompare(b.feita_em));
  const perfil = banco.perfil.find((p) => !p.deleted) ?? null;
  return {
    banco,
    exercicios: mapaExercicios(banco.exercicios, biblioteca),
    perfil,
    sessoes,
    seriesPorSessao,
    meta: perfil?.dias_semana ?? 3,
    nivel: perfil?.nivel ?? 'iniciante',
  };
}

/** Sessões com início no intervalo [desde, ate) em dias (AAAA-MM-DD). */
export function sessoesEntre(ctx: Ctx, desde: string, ate: string): Sessao[] {
  return ctx.sessoes.filter((s) => { const d = diaISO(s.inicio); return d >= desde && d < ate; });
}

export function seriesDasSessoes(ctx: Ctx, sessoes: Sessao[]): SerieRow[] {
  return sessoes.flatMap((s) => ctx.seriesPorSessao.get(s.id) ?? []);
}

/** Sessões (mais recentes primeiro) em que o exercício foi feito, com as séries válidas. */
export function historicoExercicio(ctx: Ctx, exercicioId: string, antesDe?: string) {
  const out: { sessao: Sessao; series: SerieRow[] }[] = [];
  for (let i = ctx.sessoes.length - 1; i >= 0; i--) {
    const ses = ctx.sessoes[i];
    if (antesDe && ses.id === antesDe) continue;
    const series = (ctx.seriesPorSessao.get(ses.id) ?? []).filter((s) => s.exercicio_id === exercicioId && s.tipo !== 'aquecimento' && s.reps > 0);
    if (series.length) out.push({ sessao: ses, series });
  }
  return out;
}

export function diasDeHistorico(ctx: Ctx, hoje: Date | string = new Date()): number {
  if (!ctx.sessoes.length) return 0;
  return diasEntre(ctx.sessoes[0].inicio, hoje);
}
