import { diaISO, diasEntre, somarDias } from '../logic/datas';
import { media } from '../logic/estatistica';
import { volumeKg } from '../logic/umRM';
import { FAIXA_VOLUME, GRUPOS_PRINCIPAIS, seriesPorGrupo } from '../logic/volume';
import { NOMES_GRUPO } from '../tipos';
import { seriesDasSessoes, sessoesEntre, type Ctx } from './contexto';
import { detectarEstagnacoes } from './estagnacao';

export interface ResumoSemana {
  semana: string;
  treinos: number;
  meta: number;
  minutos: number;
  recordes: string[];
  volumeKg: number;
  volumeVariacao: number | null;
  musculosAbaixo: string[];
  pesoMedio: number | null;
  pesoVariacao: number | null;
  estagnados: string[];
}

const r1 = (n: number) => Math.round(n * 10) / 10;

/** Números da semana que começa em `semana` (segunda-feira, AAAA-MM-DD). */
export function calcularResumoSemana(ctx: Ctx, semana: string): ResumoSemana {
  const fim = somarDias(semana, 7);
  const sessoes = sessoesEntre(ctx, semana, fim);
  const anteriores = sessoesEntre(ctx, somarDias(semana, -7), semana);
  const series = seriesDasSessoes(ctx, sessoes);
  const vol = volumeKg(series);
  const volAnt = volumeKg(seriesDasSessoes(ctx, anteriores));
  const minutos = Math.round(sessoes.reduce((t, s) => t + (s.fim ? Math.max(0, (new Date(s.fim).getTime() - new Date(s.inicio).getTime()) / 60000) : 0), 0));

  const recPorEx = new Map<string, string>();
  for (const r of ctx.banco.recordes) {
    if (r.deleted || r.data < semana || r.data >= fim) continue;
    const nome = ctx.exercicios[r.exercicio_id]?.nome ?? r.exercicio_id;
    if (!recPorEx.has(r.exercicio_id) || r.tipo === 'umrm') recPorEx.set(r.exercicio_id, r.tipo === 'umrm' ? `${nome} (1RM ${r1(r.valor)} kg)` : nome);
  }

  const grupos = seriesPorGrupo(series, ctx.exercicios);
  const [min] = FAIXA_VOLUME[ctx.nivel];
  const musculosAbaixo = sessoes.length ? GRUPOS_PRINCIPAIS.filter((g) => grupos[g] < min).map((g) => NOMES_GRUPO[g]) : [];

  const pesos = ctx.banco.peso_corporal.filter((p) => !p.deleted);
  const pesoSemana = pesos.filter((p) => p.data >= semana && p.data < fim).map((p) => p.peso_kg);
  const pesoAnt = pesos.filter((p) => p.data >= somarDias(semana, -7) && p.data < semana).map((p) => p.peso_kg);
  const pesoMedio = pesoSemana.length ? r1(media(pesoSemana)) : null;
  const pesoVariacao = pesoMedio != null && pesoAnt.length ? r1(pesoMedio - media(pesoAnt)) : null;

  const ultimoDia = somarDias(semana, 6);
  const estagnados = detectarEstagnacoes(ctx, ultimoDia).map((d) => d.nome);

  return {
    semana, treinos: sessoes.length, meta: ctx.meta, minutos, recordes: [...recPorEx.values()],
    volumeKg: Math.round(vol), volumeVariacao: volAnt > 0 ? Math.round(((vol - volAnt) / volAnt) * 100) : null,
    musculosAbaixo, pesoMedio, pesoVariacao, estagnados,
  };
}

const escolher = (ops: string[], sorteio: () => number) => ops[Math.floor(sorteio() * ops.length) % ops.length];

/** Monta o texto: cada frase só aparece se a condição dela for verdadeira. */
export function montarRelatorio(r: ResumoSemana, sorteio: () => number = Math.random): string {
  const f: string[] = [];
  const nf = (n: number) => n.toLocaleString('pt-BR');
  if (r.treinos === 0) {
    f.push(escolher([
      'Nenhum treino registrado nesta semana.',
      'Semana sem treinos registrados. Tudo bem descansar, mas não deixe virar hábito.',
    ], sorteio));
  } else {
    f.push(escolher([
      `Você treinou ${r.treinos} de ${r.meta} dias planejados, em ${r.minutos} minutos no total.`,
      `Foram ${r.treinos} treinos de ${r.meta} planejados, somando ${r.minutos} minutos.`,
      `Semana com ${r.treinos} de ${r.meta} treinos feitos (${r.minutos} min no total).`,
    ], sorteio));
  }
  if (r.treinos >= r.meta && r.meta > 0) f.push(escolher(['Meta de frequência cumprida!', 'Frequência em dia, parabéns!'], sorteio));
  if (r.recordes.length) {
    f.push(escolher([
      `Bateu ${r.recordes.length} recorde(s): ${r.recordes.join(', ')}.`,
      `Recordes da semana (${r.recordes.length}): ${r.recordes.join(', ')}.`,
    ], sorteio));
  }
  if (r.volumeVariacao != null && r.volumeVariacao >= 10) {
    f.push(escolher([`Seu volume subiu ${r.volumeVariacao}% em relação à semana anterior.`, `Volume ${r.volumeVariacao}% maior que na semana passada.`], sorteio));
  }
  if (r.volumeVariacao != null && r.volumeVariacao <= -10) {
    f.push(escolher([`Seu volume caiu ${Math.abs(r.volumeVariacao)}%.`, `Volume ${Math.abs(r.volumeVariacao)}% menor que na semana anterior.`], sorteio));
  }
  if (r.musculosAbaixo.length) {
    f.push(escolher([`Ficaram abaixo do volume ideal: ${r.musculosAbaixo.join(', ')}.`, `Abaixo da faixa de séries: ${r.musculosAbaixo.join(', ')}.`], sorteio));
  }
  if (r.pesoMedio != null) {
    const v = r.pesoVariacao;
    f.push(v != null
      ? `Peso médio: ${nf(r.pesoMedio)} kg (${v > 0 ? '+' : ''}${nf(v)} kg).`
      : `Peso médio: ${nf(r.pesoMedio)} kg.`);
  }
  if (r.estagnados.length) {
    f.push(escolher([
      `Atenção: ${r.estagnados.join(', ')} sem evolução há 3 semanas ou mais.`,
      `${r.estagnados.join(', ')} ${r.estagnados.length > 1 ? 'estão parados' : 'está parado'} há 3 semanas ou mais; veja o diagnóstico na tela de evolução.`,
    ], sorteio));
  }
  return f.join(' ');
}

/** Semana (segunda-feira) a reportar: a anterior à atual. */
export function semanaParaRelatorio(hoje: Date | string = new Date()) {
  const h = diaISO(hoje);
  const dow = (new Date(h + 'T12:00:00').getDay() + 6) % 7; // 0 = segunda
  return somarDias(h, -dow - 7);
}

export function relatorioPendente(ctx: Ctx, hoje: Date | string = new Date()): string | null {
  const semana = semanaParaRelatorio(hoje);
  if (ctx.banco.relatorios.some((r) => r.semana === semana && !r.deleted)) return null;
  if (!ctx.sessoes.length || diasEntre(ctx.sessoes[0].inicio, somarDias(semana, 7)) <= 0) return null;
  return semana;
}
