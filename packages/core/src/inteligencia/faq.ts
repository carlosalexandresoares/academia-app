import { media } from '../logic/estatistica';
import type { Ctx } from './contexto';
import { semanasSemDeload } from './periodizacao';

export interface Pergunta {
  id: string;
  pergunta: string;
  resposta: string;
  tags: string[];
  /** Complemento com os dados do usuário, quando faz sentido. */
  pessoal?: (ctx: Ctx) => string | null;
}

export const PERGUNTAS: Pergunta[] = [
  {
    id: 'rir', pergunta: 'O que é RIR?', tags: ['rir', 'falha', 'esforço', 'repetições'],
    resposta: 'RIR (repetições em reserva) é quantas repetições você ainda conseguiria fazer ao terminar a série. RIR 0 = falha; RIR 2 = sobraram 2. Para ganhar força e músculo, a maioria das séries deve ficar entre 1 e 3 de RIR.',
    pessoal: (ctx) => {
      const rirs = ctx.banco.series.filter((s) => !s.deleted && s.rir != null && s.tipo !== 'aquecimento').slice(-60).map((s) => s.rir as number);
      return rirs.length ? `Seu RIR médio nas últimas séries: ${media(rirs).toFixed(1)}.` : null;
    },
  },
  {
    id: 'descanso', pergunta: 'Quanto descansar entre séries?', tags: ['descanso', 'intervalo', 'tempo'],
    resposta: 'Exercícios compostos pesados: 2 a 3 minutos. Isoladores: 60 a 90 segundos. Para resistência: 45 a 60 segundos. Descansar pouco demais derruba as repetições das próximas séries.',
    pessoal: (ctx) => {
      const d = ctx.banco.series.filter((s) => !s.deleted && s.descanso_real_seg != null).slice(-60).map((s) => s.descanso_real_seg as number);
      return d.length ? `Seu descanso médio recente: ${Math.round(media(d))} segundos.` : null;
    },
  },
  {
    id: 'deload', pergunta: 'O que é deload?', tags: ['deload', 'cansaço', 'recuperação', 'ciclo'],
    resposta: 'Uma semana mais leve (metade das séries e cerca de 10% menos carga) para o corpo se recuperar do cansaço acumulado. O app agenda um deload a cada 4 semanas, ou antes se a prontidão ou o detector de estagnação pedirem.',
    pessoal: (ctx) => { const s = semanasSemDeload(ctx.sessoes); return ctx.sessoes.length ? `Você está há ${s} semana(s) sem deload.` : null; },
  },
  {
    id: 'dor', pergunta: 'Posso treinar com dor muscular?', tags: ['dor', 'dor muscular', 'lesão'],
    resposta: 'Dor muscular tardia (aquela 1 a 3 dias depois do treino) não impede o treino; aquecer bem costuma aliviar. Dor aguda, na articulação, ou que piora com o movimento é diferente: evite o exercício e procure um profissional de saúde se persistir.',
  },
  {
    id: 'progressao', pergunta: 'Como o app sugere a carga?', tags: ['carga', 'progressão', 'dupla progressão'],
    resposta: 'Pela dupla progressão: primeiro você sobe as repetições até o topo da faixa; quando todas as séries chegam ao topo com pelo menos 1 repetição sobrando, a carga sobe. Se ficar abaixo do mínimo em 2 sessões seguidas, a carga cai 10% para reconstruir. A prontidão do dia e a fase do ciclo ajustam a sugestão.',
  },
  {
    id: '1rm', pergunta: 'O que é 1RM estimado?', tags: ['1rm', 'força', 'epley'],
    resposta: 'É quanto você levantaria em uma única repetição, estimado pela fórmula de Epley: carga × (1 + repetições ÷ 30). Ele permite comparar séries diferentes, como 60 kg × 10 e 70 kg × 6, sem precisar testar a carga máxima.',
  },
  {
    id: 'volume', pergunta: 'Quantas séries por músculo por semana?', tags: ['volume', 'séries', 'semana'],
    resposta: 'Referência comum: iniciante 8 a 10, intermediário 12 a 16 e avançado 16 a 20 séries por músculo por semana. Exercícios compostos contam meia série para os músculos secundários.',
  },
  {
    id: 'prontidao', pergunta: 'Como funciona a nota de prontidão?', tags: ['prontidão', 'sono', 'energia', 'cansaço'],
    resposta: 'No início do treino você informa sono, energia e dor (1 a 5). A nota vai de 0 a 100 e desconta a queda de repetições da última sessão. De 70 a 100: treino normal. De 40 a 69: mantenha a carga. Abaixo de 40: treino leve ou descanso.',
  },
  {
    id: 'aquecimento', pergunta: 'Preciso aquecer?', tags: ['aquecimento'],
    resposta: 'Antes do primeiro exercício pesado, faça séries de 40% × 10, 60% × 5 e 80% × 2 da carga do dia. O app gera essas séries e não conta elas no volume.',
  },
  {
    id: 'peso', pergunta: 'Por que meu peso varia tanto de um dia para o outro?', tags: ['peso', 'balança', 'média'],
    resposta: 'O peso diário oscila 1 a 2 kg com água, sal e comida. Por isso o gráfico mostra a média móvel de 7 dias: é ela que indica a tendência real.',
  },
  {
    id: 'estagnacao', pergunta: 'Parei de evoluir. E agora?', tags: ['estagnação', 'platô', 'evolução'],
    resposta: 'O app verifica, nesta ordem: frequência caiu, cansaço acumulado, peso corporal caindo, esforço baixo e volume baixo. Se nenhuma explicar, troque a variação do exercício ou mude a faixa de repetições por 4 semanas.',
  },
  {
    id: 'proteina', pergunta: 'Quanto de proteína e água?', tags: ['proteína', 'água', 'dieta', 'nutrição'],
    resposta: 'Referências comuns: cerca de 35 ml de água e 1,6 a 2,2 g de proteína por kg de peso por dia. O ideal é ajustar com um nutricionista.',
  },
];

export function buscarPerguntas(termo: string): Pergunta[] {
  const t = termo.trim().toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');
  if (!t) return PERGUNTAS;
  const norm = (s: string) => s.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');
  return PERGUNTAS.filter((p) => norm(p.pergunta + ' ' + p.resposta + ' ' + p.tags.join(' ')).includes(t));
}
