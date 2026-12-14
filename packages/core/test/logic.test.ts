import { describe, expect, it } from 'vitest';
import {
  anilhasPorLado, gerarAquecimento, indicadorEvolucao, mediaMovel, recordesDaSerie, recordeVolume,
  sequenciaSemanas, seriesPorGrupo, sugerirCarga, sugerirLinear, sugerirProxima, umRM, cargaParaReps,
  EXERCICIOS_POR_ID, inicioSemana, conquistas,
} from '../src';
import type { Sessao, SerieRow } from '../src';

const cfg = { series: 3, repsMin: 8, repsMax: 12, incremento: 2.5 };
const s = (carga: number, reps: number, rir: number | null = 2) => ({ carga, reps, rir });

describe('1RM (Epley)', () => {
  it('calcula pela fórmula', () => {
    expect(umRM(60, 10)).toBeCloseTo(80);
    expect(umRM(100, 1)).toBe(100);
    expect(umRM(50, 0)).toBe(0);
  });
  it('cargaParaReps é a inversa', () => {
    expect(cargaParaReps(umRM(80, 6), 6)).toBeCloseTo(80);
  });
});

describe('dupla progressão', () => {
  it('sobe a carga quando todas as séries batem o topo com folga', () => {
    const r = sugerirProxima([s(60, 12, 1), s(60, 12, 1), s(60, 12, 2)], null, cfg);
    expect(r).toMatchObject({ carga: 62.5, reps: 8 });
  });
  it('não sobe se alguma série foi até a falha (RIR 0)', () => {
    const r = sugerirProxima([s(60, 12, 1), s(60, 12, 0), s(60, 12, 1)], null, cfg);
    expect(r.carga).toBe(60);
  });
  it('não sobe se faltou série', () => {
    expect(sugerirProxima([s(60, 12, 1), s(60, 12, 1)], null, cfg).carga).toBe(60);
  });
  it('dentro da faixa: mesma carga e +1 repetição', () => {
    expect(sugerirProxima([s(60, 10), s(60, 9), s(60, 9)], null, cfg)).toMatchObject({ carga: 60, reps: 10 });
  });
  it('duas sessões abaixo do mínimo: reduz 10%', () => {
    const r = sugerirProxima([s(100, 6), s(100, 5), s(100, 5)], [s(100, 7), s(100, 6), s(100, 6)], cfg);
    expect(r.carga).toBe(90);
  });
  it('uma sessão abaixo do mínimo: mantém', () => {
    expect(sugerirProxima([s(100, 6), s(100, 5), s(100, 5)], [s(100, 9), s(100, 8), s(100, 8)], cfg).carga).toBe(100);
  });
  it('peso corporal (incremento 0) não muda a carga', () => {
    const r = sugerirProxima([s(0, 12, 2), s(0, 12, 2), s(0, 12, 2)], null, { ...cfg, incremento: 0 });
    expect(r.carga).toBe(0);
    expect(r.reps).toBe(12);
  });
});

describe('progressão linear', () => {
  it('sobe toda sessão completa', () => {
    expect(sugerirLinear([s(40, 5), s(40, 5), s(40, 5)], null, { series: 3, repsMin: 5, repsMax: 5, incremento: 2.5 }).carga).toBe(42.5);
  });
});

describe('sugerirCarga com contexto', () => {
  it('sem histórico e sem carga: calibragem', () => {
    const r = sugerirCarga(null, null, cfg, { cargaFicha: 0 });
    expect(r.calibrar).toBe(true);
  });
  it('sem histórico: usa a carga da ficha', () => {
    expect(sugerirCarga(null, null, cfg, { cargaFicha: 40 }).carga).toBe(40);
  });
  it('deload: metade das séries e -10%', () => {
    const r = sugerirCarga([s(100, 10)], null, cfg, { cargaFicha: 0, fase: 'deload' });
    expect(r.series).toBe(2);
    expect(r.carga).toBe(90);
    expect(r.podeRecorde).toBe(false);
  });
  it('acúmulo: +1 série só nos compostos', () => {
    expect(sugerirCarga([s(100, 10)], null, cfg, { cargaFicha: 0, fase: 'acumulo', composto: true }).series).toBe(4);
    expect(sugerirCarga([s(100, 10)], null, cfg, { cargaFicha: 0, fase: 'acumulo', composto: false }).series).toBe(3);
  });
  it('prontidão média impede subir a carga', () => {
    const r = sugerirCarga([s(60, 12, 1), s(60, 12, 1), s(60, 12, 1)], null, cfg, { cargaFicha: 0, prontidao: 55 });
    expect(r.carga).toBe(60);
  });
  it('prontidão baixa: -10% e 1 série a menos', () => {
    const r = sugerirCarga([s(100, 10), s(100, 10), s(100, 10)], null, cfg, { cargaFicha: 0, prontidao: 30 });
    expect(r.carga).toBe(90);
    expect(r.series).toBe(2);
  });
  it('mudança de faixa recalcula pelo 1RM', () => {
    const r = sugerirCarga([s(60, 12), s(60, 12), s(60, 12)], null, { series: 3, repsMin: 3, repsMax: 6, incremento: 2.5 }, { cargaFicha: 0 });
    expect(r.carga).toBeGreaterThan(60);
    expect(r.reps).toBe(3);
  });
});

describe('recordes', () => {
  const hist = [{ carga_kg: 60, reps: 10, tipo: 'normal' as const }, { carga_kg: 70, reps: 5, tipo: 'normal' as const }];
  it('detecta maior carga e 1RM', () => {
    const r = recordesDaSerie(hist, { carga_kg: 75, reps: 5, tipo: 'normal' });
    expect(r.map((x) => x.tipo).sort()).toEqual(['carga', 'umrm']);
  });
  it('detecta mais reps com a mesma carga', () => {
    const r = recordesDaSerie(hist, { carga_kg: 60, reps: 11, tipo: 'normal' });
    expect(r.map((x) => x.tipo)).toContain('reps_carga');
  });
  it('primeira vez não é recorde, aquecimento não conta', () => {
    expect(recordesDaSerie([], { carga_kg: 100, reps: 5, tipo: 'normal' })).toEqual([]);
    expect(recordesDaSerie(hist, { carga_kg: 100, reps: 5, tipo: 'aquecimento' })).toEqual([]);
  });
  it('volume da sessão', () => {
    expect(recordeVolume([1000], [{ carga_kg: 100, reps: 11, tipo: 'normal' }])?.valor).toBe(1100);
    expect(recordeVolume([], [{ carga_kg: 100, reps: 11, tipo: 'normal' }])).toBeNull();
  });
});

describe('anilhas e aquecimento', () => {
  it('calcula anilhas por lado', () => {
    expect(anilhasPorLado(100)).toEqual({ lado: [25, 15], falta: 0 });
    expect(anilhasPorLado(62.5).lado).toEqual([20, 1.25]);
    expect(anilhasPorLado(21).falta).toBe(1);
  });
  it('gera aquecimento arredondado', () => {
    expect(gerarAquecimento(100)).toEqual([{ carga: 40, reps: 10, pct: 40 }, { carga: 60, reps: 5, pct: 60 }, { carga: 80, reps: 2, pct: 80 }]);
    expect(gerarAquecimento(25)).toEqual([]);
  });
});

describe('volume por grupo', () => {
  it('composto conta meia série nos secundários', () => {
    const series = [{ exercicio_id: 'supino-reto-barra', tipo: 'normal' as const, reps: 10 }, { exercicio_id: 'supino-reto-barra', tipo: 'aquecimento' as const, reps: 10 }];
    const r = seriesPorGrupo(series, EXERCICIOS_POR_ID);
    expect(r.peito).toBe(1);
    expect(r.triceps).toBe(0.5);
  });
});

describe('estatística e evolução', () => {
  it('média móvel de 7 dias', () => {
    const r = mediaMovel([{ data: '2026-01-01', valor: 80 }, { data: '2026-01-03', valor: 82 }, { data: '2026-01-10', valor: 84 }]);
    expect(r[1].media).toBe(81);
    expect(r[2].media).toBe(84);
  });
  it('indicador de evolução', () => {
    const pts = [
      { data: '2026-01-01', valor: 100 }, { data: '2026-01-04', valor: 100 }, { data: '2026-01-07', valor: 100 },
      { data: '2026-02-05', valor: 105 }, { data: '2026-02-08', valor: 106 }, { data: '2026-02-11', valor: 107 },
    ];
    expect(indicadorEvolucao(pts)?.status).toBe('evoluindo');
    expect(indicadorEvolucao(pts.slice(0, 3))).toBeNull();
  });
});

describe('sequência e conquistas', () => {
  const ses = (d: string): Sessao => ({ id: d, ficha_id: null, inicio: d + 'T10:00:00', fim: d + 'T11:00:00' });
  it('conta semanas seguidas cumprindo a meta', () => {
    const hoje = new Date('2026-12-16T12:00:00'); // quarta
    const sessoes = ['2026-12-01', '2026-12-03', '2026-12-08', '2026-12-10', '2026-12-14'].map(ses);
    expect(inicioSemana(hoje)).toBe('2026-12-14');
    expect(sequenciaSemanas(sessoes, 2, hoje)).toBe(2); // semana atual (1 treino) ainda não quebra
  });
  it('conquista de 1 tonelada', () => {
    const series: SerieRow[] = [{ id: 'x', sessao_id: '2026-12-01', exercicio_id: 'a', numero: 1, carga_kg: 100, reps: 10, rir: 1, tipo: 'normal', feita_em: '2026-12-01T10:10:00' }];
    const c = conquistas([ses('2026-12-01')], series, 3);
    expect(c.find((x) => x.id === 'tonelada')?.obtida).toBe(true);
    expect(c.find((x) => x.id === 't10')?.obtida).toBe(false);
  });
});
