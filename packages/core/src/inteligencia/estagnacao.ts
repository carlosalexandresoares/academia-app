import { diaISO, diasEntre, somarDias } from '../logic/datas';
import { media } from '../logic/estatistica';
import { pontos1RM } from '../logic/evolucao';
import { FAIXA_VOLUME, seriesPorGrupo } from '../logic/volume';
import { NOMES_GRUPO } from '../tipos';
import { historicoExercicio, seriesDasSessoes, sessoesEntre, type Ctx } from './contexto';
import { semanasSemDeload } from './periodizacao';

/**
 * Estagnado: o melhor 1RM das últimas 3 semanas não passou de +2% sobre o melhor
 * das 6 semanas anteriores (com pelo menos 2 sessões em cada período).
 */
export function estaEstagnado(pontos: { data: string; valor: number }[], hoje: Date | string = new Date()): boolean {
  const janela = pontos.filter((p) => { const d = diasEntre(p.data, hoje); return d >= 0 && d < 21; });
  const antes = pontos.filter((p) => { const d = diasEntre(p.data, hoje); return d >= 21 && d < 63; });
  if (janela.length < 2 || antes.length < 2) return false;
  const maxJ = Math.max(...janela.map((p) => p.valor));
  const maxA = Math.max(...antes.map((p) => p.valor));
  return maxJ <= maxA * 1.02;
}

export type Causa = 'frequencia' | 'cansaco' | 'peso' | 'esforco' | 'volume' | 'nenhuma';

export interface Diagnostico {
  exercicio_id: string;
  nome: string;
  causa: Causa;
  titulo: string;
  sugestao: string;
  outras: string[];
}

const TEXTOS: Record<Causa, { titulo: string; sugestao: string }> = {
  frequencia: { titulo: 'A frequência caiu', sugestao: 'Volte à frequência planejada antes de mudar o treino.' },
  cansaco: { titulo: 'Cansaço acumulado', sugestao: 'Faça uma semana de deload.' },
  peso: { titulo: 'Peso corporal caindo', sugestao: 'Normal em fase de perda de peso: manter a carga já é uma vitória.' },
  esforco: { titulo: 'Esforço baixo', sugestao: 'Treine mais perto da falha (1 a 2 repetições sobrando).' },
  volume: { titulo: 'Volume baixo', sugestao: 'Adicione 2 séries semanais para este músculo.' },
  nenhuma: { titulo: 'Sem causa aparente', sugestao: 'Troque a variação do exercício ou mude a faixa de repetições por 4 semanas.' },
};

/** Procura a causa mais provável, na ordem do guia. */
export function diagnosticar(ctx: Ctx, exercicioId: string, hoje: Date | string = new Date()): Diagnostico {
  const h = diaISO(hoje);
  const ini = somarDias(h, -20);
  const amanha = somarDias(h, 1);
  const causas: Causa[] = [];

  // 1. Frequência: menos treinos que a meta nas últimas 3 semanas.
  const sessoes3 = sessoesEntre(ctx, ini, amanha);
  if (sessoes3.length < ctx.meta * 3) causas.push('frequencia');

  // 2. Cansaço: prontidão média baixa ou 6+ semanas sem deload.
  const notas = sessoes3.map((s) => s.prontidao).filter((n): n is number => n != null);
  if ((notas.length >= 2 && media(notas) < 50) || semanasSemDeload(ctx.sessoes, hoje) >= 6) causas.push('cansaco');

  // 3. Peso corporal caindo mais de 1% em 4 semanas.
  const pesos = ctx.banco.peso_corporal.filter((p) => !p.deleted);
  const recente = pesos.filter((p) => { const d = diasEntre(p.data, h); return d >= 0 && d < 7; }).map((p) => p.peso_kg);
  const antigo = pesos.filter((p) => { const d = diasEntre(p.data, h); return d >= 28 && d < 35; }).map((p) => p.peso_kg);
  if (recente.length && antigo.length && media(recente) < media(antigo) * 0.99) causas.push('peso');

  // 4. Esforço baixo: RIR médio 3 ou mais nas séries do exercício.
  const hist = historicoExercicio(ctx, exercicioId).filter((x) => diaISO(x.sessao.inicio) >= ini);
  const rirs = hist.flatMap((x) => x.series.map((s) => s.rir)).filter((r): r is number => r != null);
  if (rirs.length && media(rirs) >= 3) causas.push('esforco');

  // 5. Volume baixo: séries semanais do músculo abaixo da faixa do nível.
  const e = ctx.exercicios[exercicioId];
  if (e) {
    const porGrupo = seriesPorGrupo(seriesDasSessoes(ctx, sessoes3), ctx.exercicios);
    if (porGrupo[e.grupo] / 3 < FAIXA_VOLUME[ctx.nivel][0]) causas.push('volume');
  }

  const causa = causas[0] ?? 'nenhuma';
  return {
    exercicio_id: exercicioId,
    nome: e?.nome ?? exercicioId,
    causa,
    ...TEXTOS[causa],
    outras: causas.slice(1).map((c) => TEXTOS[c].titulo + (c === 'volume' && e ? ` (${NOMES_GRUPO[e.grupo]})` : '')),
  };
}

/** Exercícios feitos nas últimas 3 semanas que estão estagnados, com diagnóstico. */
export function detectarEstagnacoes(ctx: Ctx, hoje: Date | string = new Date()): Diagnostico[] {
  const h = diaISO(hoje);
  const recentes = new Set(seriesDasSessoes(ctx, sessoesEntre(ctx, somarDias(h, -20), somarDias(h, 1))).map((s) => s.exercicio_id));
  const out: Diagnostico[] = [];
  for (const id of recentes) {
    const pts = pontos1RM(id, ctx.sessoes, ctx.banco.series);
    if (estaEstagnado(pts, hoje)) out.push(diagnosticar(ctx, id, hoje));
  }
  return out;
}
