import { diasEntre, inicioSemana, somarDias } from '../logic/datas';
import type { Bloco, Ciclo, Sessao } from '../tipos';

export type Fase = 'base' | 'acumulo' | 'pico' | 'deload';
export const FASES: Fase[] = ['base', 'acumulo', 'pico', 'deload'];

export const DESCRICAO_FASE: Record<Fase, { nome: string; texto: string }> = {
  base: { nome: 'Base', texto: 'Séries da ficha, progressão normal.' },
  acumulo: { nome: 'Acúmulo', texto: '+1 série nos exercícios principais.' },
  pico: { nome: 'Pico', texto: '+1 série de novo nos exercícios principais.' },
  deload: { nome: 'Deload', texto: 'Metade das séries, carga 10% menor, sem tentar recordes.' },
};

export function cicloAtual(ciclos: Ciclo[], hoje: Date | string = new Date()): Ciclo | null {
  const h = inicioSemana(hoje);
  const validos = ciclos.filter((c) => !c.deleted && c.inicio <= h).sort((a, b) => b.inicio.localeCompare(a.inicio));
  return validos[0] ?? null;
}

export function faseDoCiclo(ciclo: Ciclo, hoje: Date | string = new Date()) {
  const semana = Math.floor(diasEntre(ciclo.inicio, inicioSemana(hoje)) / 7) + 1;
  const terminou = semana > ciclo.semanas;
  const idx = Math.min(Math.max(semana, 1), ciclo.semanas) - 1;
  // Ciclos de 4 semanas seguem base/acúmulo/pico/deload; outros tamanhos repetem o meio e terminam em deload.
  const fase: Fase = idx === ciclo.semanas - 1 ? 'deload' : idx === 0 ? 'base' : idx === ciclo.semanas - 2 ? 'pico' : 'acumulo';
  return { semana, fase, terminou };
}

/** Próximo ciclo começa na segunda-feira da semana atual. Alterna hipertrofia/força se pedido. */
export function novoCiclo(anterior: Ciclo | null, hoje: Date | string, alternarBlocos: boolean): Omit<Ciclo, 'id'> {
  const bloco: Bloco = alternarBlocos && anterior ? (anterior.bloco === 'hipertrofia' ? 'forca' : 'hipertrofia') : 'hipertrofia';
  return { inicio: inicioSemana(hoje), semanas: 4, bloco };
}

/** Novo início para que a semana atual vire a semana de deload. */
export function inicioParaDeloadAgora(hoje: Date | string = new Date(), semanas = 4): string {
  return somarDias(inicioSemana(hoje), -7 * (semanas - 1));
}

/** Semanas desde a última sessão feita em deload (ou desde o primeiro treino). */
export function semanasSemDeload(sessoes: Sessao[], hoje: Date | string = new Date()): number {
  const feitas = sessoes.filter((s) => s.fim && !s.deleted);
  if (!feitas.length) return 0;
  const deloads = feitas.filter((s) => s.fase === 'deload').map((s) => s.inicio).sort();
  const ref = deloads.length ? deloads[deloads.length - 1] : feitas.map((s) => s.inicio).sort()[0];
  return Math.floor(diasEntre(ref, hoje) / 7);
}

/** Faixa de repetições conforme o bloco do ciclo. */
export function faixaDoBloco(bloco: Bloco | null | undefined, composto: boolean, faixa: { repsMin: number; repsMax: number }) {
  if (bloco !== 'forca') return faixa;
  return composto ? { repsMin: 3, repsMax: 6 } : { repsMin: 6, repsMax: 10 };
}
