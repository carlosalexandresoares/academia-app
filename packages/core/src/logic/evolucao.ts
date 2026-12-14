import type { Sessao, SerieRow } from '../tipos';
import { diaISO, diasEntre } from './datas';
import { media } from './estatistica';
import { melhor1RM } from './umRM';

export interface Ponto1RM { data: string; sessao_id: string; valor: number }

/** Um ponto por sessão: o melhor 1RM estimado do exercício naquela sessão. */
export function pontos1RM(exercicioId: string, sessoes: Sessao[], series: SerieRow[]): Ponto1RM[] {
  const porSessao = new Map<string, SerieRow[]>();
  for (const s of series) {
    if (s.exercicio_id !== exercicioId || s.deleted) continue;
    const l = porSessao.get(s.sessao_id) ?? [];
    l.push(s);
    porSessao.set(s.sessao_id, l);
  }
  const out: Ponto1RM[] = [];
  for (const ses of sessoes) {
    const l = porSessao.get(ses.id);
    if (!l) continue;
    const v = melhor1RM(l);
    if (v > 0) out.push({ data: diaISO(ses.inicio), sessao_id: ses.id, valor: Math.round(v * 10) / 10 });
  }
  return out.sort((a, b) => a.data.localeCompare(b.data));
}

export type StatusEvolucao = 'evoluindo' | 'estavel' | 'queda';

/**
 * Compara a média do 1RM das últimas 3 sessões com a de 3 sessões de 4 semanas antes.
 * > +2% evoluindo, entre −2% e +2% estável, < −2% em queda.
 */
export function indicadorEvolucao(pontos: { data: string; valor: number }[]): { status: StatusEvolucao; variacao: number } | null {
  if (pontos.length < 4) return null;
  const ult = pontos.slice(-3);
  const ref = pontos[pontos.length - 1].data;
  const antes = pontos.filter((p) => diasEntre(p.data, ref) >= 28).slice(-3);
  if (!antes.length) return null;
  const mA = media(antes.map((p) => p.valor));
  const mU = media(ult.map((p) => p.valor));
  if (mA <= 0) return null;
  const variacao = Math.round(((mU - mA) / mA) * 1000) / 10;
  const status: StatusEvolucao = variacao > 2 ? 'evoluindo' : variacao < -2 ? 'queda' : 'estavel';
  return { status, variacao };
}
