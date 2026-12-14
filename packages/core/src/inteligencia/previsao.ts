import { addDays } from 'date-fns';
import { diasEntre, paraData } from '../logic/datas';

/** Dia estimado (na escala de `dia`) em que a linha de tendência chega à meta. */
export function preverDia(pontos: { dia: number; valor: number }[], meta: number) {
  const n = pontos.length;
  if (n < 6) return null;
  const mx = pontos.reduce((s, p) => s + p.dia, 0) / n;
  const my = pontos.reduce((s, p) => s + p.valor, 0) / n;
  const num = pontos.reduce((s, p) => s + (p.dia - mx) * (p.valor - my), 0);
  const den = pontos.reduce((s, p) => s + (p.dia - mx) ** 2, 0);
  if (den === 0) return null;
  const b = num / den;
  const a = my - b * mx;
  const subindo = meta > my;
  if ((subindo && b <= 0) || (!subindo && b >= 0)) return null; // tendência na direção errada
  return (meta - a) / b;
}

export type ResultadoPrevisao =
  | { tipo: 'poucos_dados'; mensagem: string }
  | { tipo: 'atingida'; mensagem: string }
  | { tipo: 'contraria'; mensagem: string }
  | { tipo: 'data'; data: Date; mensagem: string };

/**
 * Previsão sobre os pontos das últimas 12 semanas.
 * `atual` decide se a meta já foi atingida (ex.: melhor 1RM ou peso médio recente).
 */
export function preverMeta(
  pontos: { data: string; valor: number }[], meta: number, opts: { hoje?: Date; descricao?: string; unidade?: string; atual?: number } = {},
): ResultadoPrevisao {
  const hoje = opts.hoje ?? new Date();
  const un = opts.unidade ?? 'kg';
  const fmt = (n: number) => (Math.round(n * 10) / 10).toLocaleString('pt-BR');
  const recentes = pontos.filter((p) => { const d = diasEntre(p.data, hoje); return d >= 0 && d <= 84; });
  if (recentes.length < 6) return { tipo: 'poucos_dados', mensagem: `São necessárias pelo menos 6 sessões nas últimas 12 semanas para prever (há ${recentes.length}).` };
  const primeira = recentes[0].valor;
  const atual = opts.atual ?? recentes[recentes.length - 1].valor;
  const subindo = meta > primeira;
  if ((subindo && atual >= meta) || (!subindo && atual <= meta)) return { tipo: 'atingida', mensagem: `Meta de ${fmt(meta)} ${un} atingida!` };
  const t0 = paraData(recentes[0].data);
  const dia = preverDia(recentes.map((p) => ({ dia: diasEntre(t0, p.data), valor: p.valor })), meta);
  if (dia == null || !Number.isFinite(dia)) return { tipo: 'contraria', mensagem: 'No ritmo atual a meta não será atingida.' };
  const data = addDays(t0, Math.ceil(dia));
  if (data < hoje) return { tipo: 'contraria', mensagem: 'No ritmo atual a meta não será atingida.' };
  const quando = data.toLocaleDateString('pt-BR', { day: 'numeric', month: 'long', year: data.getFullYear() !== hoje.getFullYear() ? 'numeric' : undefined });
  return { tipo: 'data', data, mensagem: `No ritmo atual, você chega a ${fmt(meta)} ${un}${opts.descricao ? ' ' + opts.descricao : ''} por volta de ${quando} (estimativa).` };
}
