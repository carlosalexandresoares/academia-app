import type { Sessao, SerieRow } from '../tipos';
import { inicioSemana, somarDias } from './datas';
import { volumeKg } from './umRM';

/** Treinos por semana (chave = segunda-feira). */
export function treinosPorSemana(sessoes: Pick<Sessao, 'inicio' | 'fim'>[]) {
  const m = new Map<string, number>();
  for (const s of sessoes) {
    if (!s.fim) continue;
    const k = inicioSemana(s.inicio);
    m.set(k, (m.get(k) ?? 0) + 1);
  }
  return m;
}

/**
 * Semanas seguidas cumprindo a meta. A semana atual só entra se já bateu a meta;
 * enquanto ela não termina, não quebra a sequência.
 */
export function sequenciaSemanas(sessoes: Pick<Sessao, 'inicio' | 'fim'>[], meta: number, hoje = new Date()): number {
  if (meta <= 0) return 0;
  const porSemana = treinosPorSemana(sessoes);
  let semana = inicioSemana(hoje);
  let n = 0;
  if ((porSemana.get(semana) ?? 0) >= meta) n++;
  semana = somarDias(semana, -7);
  while ((porSemana.get(semana) ?? 0) >= meta) { n++; semana = somarDias(semana, -7); }
  return n;
}

export function maiorSequencia(sessoes: Pick<Sessao, 'inicio' | 'fim'>[], meta: number): number {
  const porSemana = treinosPorSemana(sessoes);
  const semanas = [...porSemana.keys()].sort();
  if (!semanas.length || meta <= 0) return 0;
  let melhor = 0, atual = 0;
  let s = semanas[0];
  const ultima = semanas[semanas.length - 1];
  while (s <= ultima) {
    if ((porSemana.get(s) ?? 0) >= meta) { atual++; melhor = Math.max(melhor, atual); } else atual = 0;
    s = somarDias(s, 7);
  }
  return melhor;
}

export interface Conquista { id: string; titulo: string; descricao: string; obtida: boolean; progresso: number }

export function conquistas(sessoes: Sessao[], series: SerieRow[], meta: number): Conquista[] {
  const feitas = sessoes.filter((s) => s.fim && !s.deleted);
  const n = feitas.length;
  const porSessao = new Map<string, SerieRow[]>();
  for (const s of series) {
    if (s.deleted) continue;
    const l = porSessao.get(s.sessao_id) ?? [];
    l.push(s); porSessao.set(s.sessao_id, l);
  }
  const maiorVolume = Math.max(0, ...[...porSessao.values()].map((l) => volumeKg(l)));
  const seq = maiorSequencia(feitas, meta);
  const c = (id: string, titulo: string, descricao: string, valor: number, alvo: number): Conquista =>
    ({ id, titulo, descricao, obtida: valor >= alvo, progresso: Math.min(1, valor / alvo) });
  return [
    c('primeiro', 'Primeiro passo', 'Concluir o primeiro treino', n, 1),
    c('t10', '10 treinos', 'Concluir 10 treinos', n, 10),
    c('t50', '50 treinos', 'Concluir 50 treinos', n, 50),
    c('t100', '100 treinos', 'Concluir 100 treinos', n, 100),
    c('tonelada', '1 tonelada', 'Levantar 1.000 kg de volume em um treino', maiorVolume, 1000),
    c('5ton', '5 toneladas', 'Levantar 5.000 kg de volume em um treino', maiorVolume, 5000),
    c('seq4', '1 mês constante', '4 semanas seguidas cumprindo a meta', seq, 4),
    c('seq13', '3 meses sem quebrar', '13 semanas seguidas cumprindo a meta', seq, 13),
  ];
}
