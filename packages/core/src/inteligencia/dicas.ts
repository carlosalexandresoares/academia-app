import { diaISO, diasEntre } from '../logic/datas';
import { media } from '../logic/estatistica';
import { pontos1RM } from '../logic/evolucao';
import { diasDeHistorico, historicoExercicio, type Ctx } from './contexto';
import { ultimaVezGrupo } from './equilibrio';

export interface Dica { id: string; texto: string; prioridade: number }

/** Regras "condição → texto", verificadas após cada treino. Mostra no máximo `max`. */
export function gerarDicas(ctx: Ctx, hoje: Date | string = new Date(), max = 2): Dica[] {
  const dicas: Dica[] = [];
  const ultima = ctx.sessoes[ctx.sessoes.length - 1];
  const h = diaISO(hoje);

  if (ultima) {
    const series = ctx.seriesPorSessao.get(ultima.id) ?? [];

    // Recorde batido na última sessão.
    const rec = ctx.banco.recordes.find((r) => !r.deleted && r.sessao_id === ultima.id && r.tipo === 'umrm');
    if (rec) {
      const pts = pontos1RM(rec.exercicio_id, ctx.sessoes, ctx.banco.series);
      const nome = ctx.exercicios[rec.exercicio_id]?.nome ?? 'exercício';
      if (pts.length >= 2 && pts[0].valor > 0) {
        const subiu = Math.round(((rec.valor - pts[0].valor) / pts[0].valor) * 100);
        dicas.push({ id: 'recorde', prioridade: 1, texto: `Parabéns pelo recorde no ${nome}! Seu 1RM estimado subiu ${subiu}% desde o início.` });
      } else {
        dicas.push({ id: 'recorde', prioridade: 1, texto: `Parabéns pelo recorde no ${nome}!` });
      }
    }

    // RIR 0 em todas as séries de um exercício por 2 sessões.
    const ids = [...new Set(series.map((s) => s.exercicio_id))];
    for (const id of ids) {
      const hist = historicoExercicio(ctx, id).slice(0, 2);
      if (hist.length === 2 && hist.every((x) => x.series.length && x.series.every((s) => s.rir === 0))) {
        dicas.push({ id: 'falha', prioridade: 2, texto: `${ctx.exercicios[id]?.nome ?? 'Um exercício'}: treinar sempre até a falha aumenta o cansaço; tente deixar 1 a 2 repetições sobrando.` });
        break;
      }
    }

    // Descanso real muito menor que o planejado.
    const planejado = new Map(ctx.banco.ficha_exercicios.filter((f) => f.ficha_id === ultima.ficha_id && !f.deleted).map((f) => [f.exercicio_id, f.descanso_seg]));
    const pares = series.filter((s) => s.descanso_real_seg != null && planejado.has(s.exercicio_id));
    if (pares.length >= 3) {
      const real = media(pares.map((s) => s.descanso_real_seg as number));
      const plan = media(pares.map((s) => planejado.get(s.exercicio_id) as number));
      if (plan > 0 && real < plan * 0.6) {
        dicas.push({ id: 'descanso', prioridade: 3, texto: `Você descansou em média ${Math.round(real)} s, bem menos que os ${Math.round(plan)} s planejados. Descansar pouco demais derruba as repetições das próximas séries.` });
      }
    }

    // Treino com mais de 90 minutos.
    if (ultima.fim) {
      const min = (new Date(ultima.fim).getTime() - new Date(ultima.inicio).getTime()) / 60000;
      if (min > 90) dicas.push({ id: 'longo', prioridade: 4, texto: `Seu último treino durou ${Math.round(min)} minutos. Treinos muito longos costumam perder qualidade no fim; considere dividir.` });
    }
  }

  // Pernas sem treino há 10 dias.
  if (diasDeHistorico(ctx, hoje) >= 10) {
    const datas = (['quadriceps', 'posterior', 'gluteos'] as const).map((g) => ultimaVezGrupo(ctx, g)).filter((d): d is string => !!d).sort();
    const ultimaPerna = datas[datas.length - 1];
    const dias = ultimaPerna ? diasEntre(ultimaPerna, h) : diasDeHistorico(ctx, hoje);
    if (dias >= 10) dicas.push({ id: 'pernas', prioridade: 5, texto: `Seu último treino de pernas foi há ${dias} dias.` });
  }

  return dicas.sort((a, b) => a.prioridade - b.prioridade).slice(0, max);
}
