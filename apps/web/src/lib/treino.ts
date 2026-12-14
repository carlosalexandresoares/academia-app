import {
  agoraISO, cicloAtual, diaISO, faixaDoBloco, faseDoCiclo, gerarAquecimento, historicoExercicio, novoCiclo,
  sugerirCarga, type Banco, type Bloco, type Ciclo, type Ctx, type Exercicio, type Fase, type FichaExercicio,
} from '@academia/core';
import { uuid } from './api';
import type { ConfigItem, ItemTreino, SerieTreino, TreinoAtivo } from '../store/treino';

/** Ciclo da semana atual; cria o próximo se não houver ou se o anterior terminou. */
export function cicloDeHoje(banco: Banco, alternarBlocos: boolean): { ciclo: Ciclo; novo: boolean } {
  const atual = cicloAtual(banco.ciclos);
  if (atual && !faseDoCiclo(atual).terminou) return { ciclo: atual, novo: false };
  return { ciclo: { id: uuid(), ...novoCiclo(atual, new Date(), alternarBlocos) }, novo: true };
}

export function configDe(fe: Pick<FichaExercicio, 'series' | 'reps_min' | 'reps_max' | 'incremento_kg' | 'metodo' | 'descanso_seg'>): ConfigItem {
  return { series: fe.series, repsMin: fe.reps_min, repsMax: fe.reps_max, incremento: fe.incremento_kg, metodo: fe.metodo ?? 'dupla', descanso: fe.descanso_seg };
}

export function montarItem(
  ctx: Ctx, e: Exercicio, cfgFicha: ConfigItem, cargaFicha: number, feId: string | null,
  opts: { prontidao: number; fase: Fase | null; bloco: Bloco | null },
): ItemTreino {
  const faixa = faixaDoBloco(opts.bloco, e.composto, { repsMin: cfgFicha.repsMin, repsMax: cfgFicha.repsMax });
  const config = { ...cfgFicha, ...faixa };
  const hist = historicoExercicio(ctx, e.id);
  const paraSerie = (ss: typeof hist[number]['series']) => ss.map((s) => ({ carga: s.carga_kg, reps: s.reps, rir: s.rir }));
  const ultima = hist[0] ? paraSerie(hist[0].series) : null;
  const penultima = hist[1] ? paraSerie(hist[1].series) : null;
  const sugestao = sugerirCarga(ultima, penultima, config, { cargaFicha, prontidao: opts.prontidao, fase: opts.fase, composto: e.composto });
  const series: SerieTreino[] = Array.from({ length: sugestao.series }, (_, i) => ({
    id: uuid(), numero: i + 1, carga: sugestao.carga, reps: sugestao.reps, rir: null, feita: false, tipo: 'normal',
  }));
  return {
    uid: uuid(), exercicio_id: e.id, fe_id: feId, config, sugestao, series, pulado: false,
    ultimaVez: hist[0] ? { data: diaISO(hist[0].sessao.inicio), series: ultima! } : null,
  };
}

/** Séries de aquecimento antes do primeiro exercício composto pesado. */
export function aplicarAquecimento(itens: ItemTreino[], exercicios: Record<string, Exercicio>, barraKg: number) {
  const i = itens.findIndex((it) => exercicios[it.exercicio_id]?.composto && it.sugestao.carga > 0);
  if (i < 0) return;
  const it = itens[i];
  const e = exercicios[it.exercicio_id];
  const barra = e.equipamento === 'barra' ? barraKg : 0;
  const aq = gerarAquecimento(it.sugestao.carga, barra, it.config.incremento > 0 ? Math.min(2.5, it.config.incremento) : 2.5);
  const series: SerieTreino[] = aq.map((a) => ({ id: uuid(), numero: 0, carga: a.carga, reps: a.reps, rir: null, feita: false, tipo: 'aquecimento' }));
  it.series = [...series, ...it.series];
}

export function montarTreino(args: {
  ctx: Ctx; fichaId: string; fichaNome: string; itens: FichaExercicio[];
  checkin: { sono: number; energia: number; dor: number }; prontidao: number; ciclo: Ciclo | null; barraKg: number; aquecimento: boolean;
}): TreinoAtivo {
  const { ctx } = args;
  const fase = args.ciclo ? faseDoCiclo(args.ciclo).fase : null;
  const bloco = args.ciclo?.bloco ?? null;
  const itens = args.itens
    .filter((fe) => ctx.exercicios[fe.exercicio_id])
    .map((fe) => montarItem(ctx, ctx.exercicios[fe.exercicio_id], configDe(fe), fe.carga_kg, fe.id, { prontidao: args.prontidao, fase, bloco }));
  if (args.aquecimento) aplicarAquecimento(itens, ctx.exercicios, args.barraKg);
  return {
    sessao_id: uuid(), ficha_id: args.fichaId, ficha_nome: args.fichaNome, inicio: agoraISO(), checkin: args.checkin,
    prontidao: args.prontidao, fase, bloco, itens, atual: 0, descanso: null, ultimaSerieEm: null, recordes: [],
  };
}

/** Próxima ficha na rotação: a seguinte à última treinada. */
export function proximaFicha(banco: Banco) {
  const fichas = banco.fichas.filter((f) => f.ativa && !f.deleted).sort((a, b) => a.ordem - b.ordem);
  if (!fichas.length) return null;
  const ultimas = banco.sessoes.filter((s) => s.fim && !s.deleted && s.ficha_id).sort((a, b) => b.inicio.localeCompare(a.inicio));
  for (const s of ultimas) {
    const i = fichas.findIndex((f) => f.id === s.ficha_id);
    if (i >= 0) return fichas[(i + 1) % fichas.length];
  }
  return fichas[0];
}

export const fmtKg = (n: number) => (Math.round(n * 100) / 100).toLocaleString('pt-BR');
export const fmtDuracao = (seg: number) => {
  const m = Math.round(seg / 60);
  return m >= 60 ? `${Math.floor(m / 60)}h${String(m % 60).padStart(2, '0')}` : `${m} min`;
};
export const fmtTempo = (seg: number) => {
  const s = Math.max(0, Math.round(seg));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
};
