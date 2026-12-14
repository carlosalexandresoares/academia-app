import { describe, expect, it } from 'vitest';
import {
  analisarEquilibrio, bancoVazio, calcularResumoSemana, classificarProntidao, criarContexto, detectarEstagnacoes,
  diagnosticar, escolherDivisao, estaEstagnado, EXERCICIOS, EXERCICIOS_POR_ID, faseDoCiclo, gerarDicas, gerarPlano,
  inicioParaDeloadAgora, listarSubstitutos, montarRelatorio, preverDia, preverMeta, prontidao, quedaReps,
  relatorioPendente, semanaParaRelatorio, somarDias, buscarPerguntas,
} from '../src';
import type { Banco, SerieRow } from '../src';

/** Cria um banco com sessões de supino: datas e cargas (3 × 8 reps). */
function bancoComSupino(datas: string[], cargas: number[], extra: Partial<Banco> = {}): Banco {
  const b = bancoVazio();
  datas.forEach((d, i) => {
    const sid = 's' + i;
    b.sessoes.push({ id: sid, ficha_id: 'f1', inicio: d + 'T10:00:00', fim: d + 'T11:00:00', prontidao: 80 });
    for (let n = 1; n <= 3; n++) {
      b.series.push({ id: `${sid}-${n}`, sessao_id: sid, exercicio_id: 'supino-reto-barra', numero: n, carga_kg: cargas[i], reps: 8, rir: 2, tipo: 'normal', feita_em: `${d}T10:0${n}:00` });
    }
  });
  b.perfil.push({ id: 'p', dias_semana: 3, nivel: 'intermediario' });
  return { ...b, ...extra };
}

describe('gerador de treino', () => {
  it('escolhe a divisão pelos dias', () => {
    expect(escolherDivisao(2).fichas).toEqual(['Full Body A', 'Full Body B']);
    expect(escolherDivisao(4).nome).toBe('Superior/Inferior');
    expect(escolherDivisao(5).fichas).toHaveLength(5);
  });
  it('respeita equipamentos, nível e limitações', () => {
    const plano = gerarPlano({ objetivo: 'hipertrofia', nivel: 'iniciante', dias_semana: 3, minutos_treino: 60, equipamentos: ['halteres', 'maquina', 'cabo'], limitacoes: ['ombro'] });
    expect(plano.fichas).toHaveLength(3);
    for (const f of plano.fichas) {
      expect(f.itens.length).toBeGreaterThan(0);
      expect(f.itens.length).toBeLessThanOrEqual(6);
      for (const it of f.itens) {
        const e = EXERCICIOS_POR_ID[it.exercicio_id];
        expect(['halteres', 'maquina', 'cabo', 'peso_corporal']).toContain(e.equipamento);
        expect(e.nivel_min).toBe('iniciante');
        expect(e.articulacoes).not.toContain('ombro');
        expect(it.reps_min).toBeGreaterThanOrEqual(6);
        expect(it.series).toBeGreaterThanOrEqual(2);
      }
      expect(new Set(f.itens.map((i) => i.exercicio_id)).size).toBe(f.itens.length);
    }
  });
  it('força usa faixas baixas nos compostos', () => {
    const plano = gerarPlano({ objetivo: 'forca', nivel: 'avancado', dias_semana: 4, minutos_treino: 90, equipamentos: ['barra', 'halteres', 'maquina', 'cabo', 'barra_fixa'], limitacoes: [] });
    const primeiro = plano.fichas[0].itens[0];
    expect(EXERCICIOS_POR_ID[primeiro.exercicio_id].composto).toBe(true);
    expect(primeiro.reps_max).toBe(6);
  });
});

describe('prontidão', () => {
  it('calcula a nota', () => {
    expect(prontidao(5, 5, 1)).toBe(100);
    expect(prontidao(1, 1, 5)).toBe(0);
    expect(prontidao(3, 3, 3)).toBe(50);
    expect(prontidao(5, 5, 1, 20)).toBe(80);
  });
  it('classifica', () => {
    expect(classificarProntidao(75).faixa).toBe('alta');
    expect(classificarProntidao(50).faixa).toBe('media');
    expect(classificarProntidao(10).faixa).toBe('baixa');
  });
  it('queda de repetições na mesma carga', () => {
    const mk = (reps: number): SerieRow => ({ id: 'x', sessao_id: 'a', exercicio_id: 'e', numero: 1, carga_kg: 50, reps, rir: 1, tipo: 'normal', feita_em: '' });
    expect(quedaReps([mk(8), mk(8)], [mk(10), mk(10)])).toBe(20);
    expect(quedaReps([mk(10)], [mk(8)])).toBe(0);
  });
});

describe('periodização', () => {
  it('fase pela semana do ciclo', () => {
    const c = { id: 'c', inicio: '2026-11-23', semanas: 4, bloco: 'hipertrofia' as const };
    expect(faseDoCiclo(c, '2026-11-25').fase).toBe('base');
    expect(faseDoCiclo(c, '2026-12-01').fase).toBe('acumulo');
    expect(faseDoCiclo(c, '2026-12-08').fase).toBe('pico');
    expect(faseDoCiclo(c, '2026-12-16').fase).toBe('deload');
    expect(faseDoCiclo(c, '2026-12-21').terminou).toBe(true);
  });
  it('deload antecipado vira a semana atual', () => {
    const inicio = inicioParaDeloadAgora('2026-12-16');
    expect(faseDoCiclo({ id: 'c', inicio, semanas: 4, bloco: 'hipertrofia' }, '2026-12-16').fase).toBe('deload');
  });
});

describe('estagnação', () => {
  it('detecta 1RM parado', () => {
    const pts = [
      { data: '2026-10-20', valor: 100 }, { data: '2026-11-01', valor: 101 },
      { data: '2026-11-28', valor: 101 }, { data: '2026-12-05', valor: 102 },
    ];
    expect(estaEstagnado(pts, '2026-12-10')).toBe(true);
    expect(estaEstagnado(pts.map((p, i) => (i >= 2 ? { ...p, valor: 110 } : p)), '2026-12-10')).toBe(false);
  });
  it('diagnostica frequência baixa primeiro', () => {
    const b = bancoComSupino(['2026-10-20', '2026-11-01', '2026-11-28', '2026-12-05'], [80, 80, 80, 80]);
    const ctx = criarContexto(b);
    const d = diagnosticar(ctx, 'supino-reto-barra', '2026-12-10');
    expect(d.causa).toBe('frequencia');
    expect(detectarEstagnacoes(ctx, '2026-12-10')).toHaveLength(1);
  });
  it('diagnostica esforço baixo quando a frequência está ok', () => {
    const datas: string[] = [];
    for (let i = 0; i < 30; i++) datas.push(somarDias('2026-10-01', i * 2.4 | 0));
    const b = bancoComSupino(datas, datas.map(() => 80));
    b.series.forEach((s) => (s.rir = 4));
    b.sessoes.push({ id: 'dl', ficha_id: 'f1', inicio: '2026-11-20T10:00:00', fim: '2026-11-20T11:00:00', fase: 'deload' });
    const d = diagnosticar(criarContexto(b), 'supino-reto-barra', datas[datas.length - 1]);
    expect(['esforco', 'frequencia']).toContain(d.causa);
  });
});

describe('equilíbrio', () => {
  it('aponta puxar abaixo de empurrar e grupos abaixo da faixa', () => {
    const b = bancoComSupino(['2026-12-01', '2026-12-08', '2026-12-10'], [80, 80, 80]);
    const r = analisarEquilibrio(criarContexto(b), '2026-12-11');
    expect(r.alertas.some((a) => a.tipo === 'proporcao')).toBe(true);
    expect(r.alertas.some((a) => a.tipo === 'abaixo' && a.grupo === 'costas')).toBe(true);
    expect(r.alertas.some((a) => a.tipo === 'esquecido' && a.grupo === 'quadriceps')).toBe(true);
  });
});

describe('previsão', () => {
  it('prevê o dia pela tendência', () => {
    const pts = [0, 7, 14, 21, 28, 35].map((d, i) => ({ dia: d, valor: 80 + i }));
    expect(preverDia(pts, 90)).toBeCloseTo(70);
    expect(preverDia(pts.slice(0, 5), 90)).toBeNull();
    expect(preverDia(pts, 70)).toBeNull();
  });
  it('mensagens', () => {
    const hoje = new Date('2026-12-14T12:00:00');
    const pts = [0, 7, 14, 21, 28, 35].map((d, i) => ({ data: somarDias('2026-11-01', d), valor: 80 + i }));
    expect(preverMeta(pts, 90, { hoje }).tipo).toBe('data');
    expect(preverMeta(pts, 82, { hoje }).tipo).toBe('atingida');
    expect(preverMeta(pts.slice(0, 3), 90, { hoje }).tipo).toBe('poucos_dados');
  });
});

describe('relatório semanal', () => {
  it('monta o texto com as frases verdadeiras', () => {
    const b = bancoComSupino(['2026-12-01', '2026-12-03', '2026-12-05', '2026-12-08'], [80, 80, 80, 82.5]);
    b.peso_corporal.push({ id: 'p1', data: '2026-12-02', peso_kg: 80 }, { id: 'p2', data: '2026-12-09', peso_kg: 79.5 });
    const ctx = criarContexto(b);
    const r = calcularResumoSemana(ctx, '2026-12-07');
    expect(r.treinos).toBe(1);
    expect(r.pesoVariacao).toBe(-0.5);
    const txt = montarRelatorio(r, () => 0);
    expect(txt).toContain('Você treinou 1 de 3');
    expect(txt).toContain('Peso médio: 79,5 kg (-0,5 kg)');
    expect(txt).toContain('Seu volume caiu');
  });
  it('relatório pendente da semana anterior', () => {
    expect(semanaParaRelatorio('2026-12-14')).toBe('2026-12-07');
    const ctx = criarContexto(bancoComSupino(['2026-12-08'], [80]));
    expect(relatorioPendente(ctx, '2026-12-14')).toBe('2026-12-07');
    expect(relatorioPendente(criarContexto(bancoVazio()), '2026-12-14')).toBeNull();
  });
});

describe('dicas', () => {
  it('avisa sobre falha em 2 sessões e pernas esquecidas', () => {
    const b = bancoComSupino(['2026-11-20', '2026-12-08', '2026-12-10'], [80, 80, 80]);
    b.series.forEach((s) => (s.rir = 0));
    const d = gerarDicas(criarContexto(b), '2026-12-11', 5).map((x) => x.id);
    expect(d).toContain('falha');
    expect(d).toContain('pernas');
  });
});

describe('substituição', () => {
  it('ordena por padrão e músculo, respeitando os filtros', () => {
    const atual = EXERCICIOS_POR_ID['supino-reto-barra'];
    const r = listarSubstitutos(atual, EXERCICIOS, { id: 'p', nivel: 'iniciante', equipamentos: ['halteres', 'maquina'], limitacoes: [] }, new Set(['supino-maquina']));
    expect(r[0].exercicio.id).toBe('supino-maquina');
    expect(r.every((x) => ['halteres', 'maquina', 'peso_corporal'].includes(x.exercicio.equipamento))).toBe(true);
  });
});

describe('FAQ', () => {
  it('busca sem acento', () => {
    expect(buscarPerguntas('proteina').length).toBeGreaterThan(0);
    expect(buscarPerguntas('').length).toBeGreaterThan(5);
  });
});
