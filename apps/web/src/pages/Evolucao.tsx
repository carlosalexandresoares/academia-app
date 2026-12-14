import {
  cicloAtual, conquistas, detectarEstagnacoes, diaISO, diasEntre, FAIXA_VOLUME, formatarData, GRUPOS, indicadorEvolucao,
  inicioParaDeloadAgora, inicioSemana, linhaTendencia, maiorSequencia, NOMES_GRUPO, pontos1RM, preverMeta, seriesDasSessoes,
  seriesPorGrupo, sequenciaSemanas, somarDias, type Grupo,
} from '@academia/core';
import { useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { GraficoBarras, GraficoLinha } from '../components/Graficos';
import { NumeroInput, Pagina, Progresso, Segmentado, toast, Vazio } from '../components/ui';
import { uuid } from '../lib/api';
import { useBanco, useCtx } from '../lib/hooks';
import { fmtKg } from '../lib/treino';
import { salvarConfig, lerConfig, useDados } from '../store/dados';

type Periodo = 30 | 90 | 365 | 0;

export default function Evolucao() {
  const banco = useBanco();
  const ctx = useCtx();
  const nav = useNavigate();
  const [periodo, setPeriodo] = useState<Periodo>(90);
  const [grupo, setGrupo] = useState<Grupo>('peito');
  const hoje = diaISO(new Date());
  const desde = periodo ? somarDias(hoje, -periodo) : '0000';

  const exercicios = useMemo(() => {
    const ids = [...new Set(banco.series.filter((s) => !s.deleted && s.tipo !== 'aquecimento').map((s) => s.exercicio_id))];
    return ids.map((id) => {
      const pts = pontos1RM(id, ctx.sessoes, banco.series);
      return { id, nome: ctx.exercicios[id]?.nome ?? id, pts, ind: indicadorEvolucao(pts), melhor: Math.max(0, ...pts.map((p) => p.valor)) };
    }).filter((x) => x.pts.length).sort((a, b) => b.pts.length - a.pts.length);
  }, [banco.series, ctx]);
  const [selId, setSelId] = useState<string | null>(null);
  const sel = exercicios.find((x) => x.id === selId) ?? exercicios[0];

  const estagnados = useMemo(() => detectarEstagnacoes(ctx), [ctx]);
  const seq = sequenciaSemanas(ctx.sessoes, ctx.meta);
  const lista = useMemo(() => conquistas(ctx.sessoes, banco.series, ctx.meta), [ctx, banco.series]);

  if (!ctx.sessoes.length) {
    return <Pagina titulo="Evolução"><div className="card"><Vazio icone="📈">Conclua seu primeiro treino para ver gráficos, recordes e conquistas.</Vazio></div></Pagina>;
  }

  return (
    <Pagina titulo="Evolução">
      <div className="stack">
        <Segmentado opcoes={[{ valor: 30 as Periodo, rotulo: '30 dias' }, { valor: 90 as Periodo, rotulo: '3 meses' }, { valor: 365 as Periodo, rotulo: '1 ano' }, { valor: 0 as Periodo, rotulo: 'Tudo' }]} valor={periodo} onChange={setPeriodo} />

        {estagnados.map((d) => (
          <div key={d.exercicio_id} className="card alerta stack-sm">
            <div className="bold">⚠️ {d.nome}: sem evolução há 3+ semanas</div>
            <div className="small">Causa mais provável: <b>{d.titulo}</b>. {d.sugestao}</div>
            {d.outras.length > 0 && <div className="tiny muted">Também observado: {d.outras.join(', ')}.</div>}
            {d.causa === 'cansaco' && <button className="btn pequeno" style={{ alignSelf: 'flex-start' }} onClick={() => fazerDeload()}>Fazer deload nesta semana</button>}
          </div>
        ))}

        <div className="secao-titulo"><h2>Força por exercício</h2></div>
        {sel ? (
          <>
            <select value={sel.id} onChange={(e) => setSelId(e.target.value)}>
              {exercicios.map((x) => <option key={x.id} value={x.id}>{x.nome} ({x.pts.length} sessões)</option>)}
            </select>
            <GraficoExercicio id={sel.id} nome={sel.nome} desde={desde} onSessao={(id) => nav(`/sessao/${id}`)} />
            <div className="lista">
              {exercicios.slice(0, 12).map((x) => (
                <button key={x.id} className="item" onClick={() => setSelId(x.id)}>
                  <div className="grow"><div className="small bold">{x.nome}</div><div className="tiny muted">melhor 1RM {fmtKg(x.melhor)} kg</div></div>
                  {x.ind ? <span className={`chip ${x.ind.status === 'evoluindo' ? 'verde' : x.ind.status === 'queda' ? 'vermelho' : 'amarelo'}`}>{x.ind.status === 'evoluindo' ? '↗ evoluindo' : x.ind.status === 'queda' ? '↘ em queda' : '→ estável'}</span> : <span className="chip">poucos dados</span>}
                </button>
              ))}
            </div>
          </>
        ) : <p className="muted small">Sem séries registradas.</p>}

        <div className="secao-titulo"><h2>Séries semanais por músculo</h2></div>
        <div className="card stack">
          <select value={grupo} onChange={(e) => setGrupo(e.target.value as Grupo)}>{GRUPOS.map((g) => <option key={g} value={g}>{NOMES_GRUPO[g]}</option>)}</select>
          <GraficoBarras nome={NOMES_GRUPO[grupo]} unidade="séries" faixa={[FAIXA_VOLUME[ctx.nivel][0], FAIXA_VOLUME[ctx.nivel][1]]}
            dados={semanas(periodo).map((s) => ({ rotulo: formatarData(s, 'dd/MM'), valor: seriesPorGrupo(seriesDasSessoes(ctx, ctx.sessoes.filter((x) => inicioSemana(x.inicio) === s)), ctx.exercicios)[grupo] }))} />
          <p className="tiny muted">Séries válidas (compostos contam meia série nos secundários). Faixa para seu nível: {FAIXA_VOLUME[ctx.nivel][0]} a {FAIXA_VOLUME[ctx.nivel][1]}.</p>
        </div>

        <div className="secao-titulo"><h2>Frequência</h2><span className="small muted">🔥 {seq} semana(s) na meta · recorde {maiorSequencia(ctx.sessoes, ctx.meta)}</span></div>
        <div className="card"><Calendario datas={new Set(ctx.sessoes.map((s) => diaISO(s.inicio)))} /></div>

        <div className="secao-titulo"><h2>Recordes recentes</h2></div>
        <div className="lista">
          {banco.recordes.filter((r) => !r.deleted && r.data >= desde).sort((a, b) => b.data.localeCompare(a.data)).slice(0, 12).map((r) => (
            <Link key={r.id} to={r.sessao_id ? `/sessao/${r.sessao_id}` : `/exercicios/${r.exercicio_id}`} className="item">
              <span>🏆</span>
              <div className="grow"><div className="small bold">{ctx.exercicios[r.exercicio_id]?.nome}</div><div className="tiny muted">{r.detalhe}</div></div>
              <span className="tiny muted">{formatarData(r.data, 'dd/MM')}</span>
            </Link>
          ))}
          {!banco.recordes.some((r) => !r.deleted && r.data >= desde) && <Vazio>Nenhum recorde no período.</Vazio>}
        </div>

        <div className="secao-titulo"><h2>Conquistas</h2></div>
        <div className="grid-2">
          {lista.map((c) => (
            <div key={c.id} className="card" style={{ opacity: c.obtida ? 1 : 0.7 }}>
              <div className="bold small">{c.obtida ? '🏅' : '🔒'} {c.titulo}</div>
              <div className="tiny muted">{c.descricao}</div>
              {!c.obtida && <div className="mt"><Progresso valor={c.progresso} /></div>}
            </div>
          ))}
        </div>
      </div>
    </Pagina>
  );
}

function fazerDeload() {
  const { banco, put } = useDados.getState();
  const c = cicloAtual(banco.ciclos);
  put('ciclos', { id: c?.id ?? uuid(), inicio: inicioParaDeloadAgora(), semanas: 4, bloco: c?.bloco ?? 'hipertrofia' });
  toast('Esta semana agora é de deload.');
}

function semanas(periodo: Periodo): string[] {
  const n = periodo === 30 ? 5 : periodo === 90 ? 13 : 26;
  const atual = inicioSemana(new Date());
  return Array.from({ length: n }, (_, i) => somarDias(atual, -7 * (n - 1 - i)));
}

function GraficoExercicio({ id, nome, desde, onSessao }: { id: string; nome: string; desde: string; onSessao: (id: string) => void }) {
  const banco = useBanco();
  const ctx = useCtx();
  const chaveMeta = `meta_1rm:${id}`;
  const meta = Number(lerConfig(banco, chaveMeta, '0')) || null;
  const [modo, setModo] = useState<'1rm' | 'relativa'>('1rm');
  const todos = useMemo(() => pontos1RM(id, ctx.sessoes, banco.series), [id, ctx, banco.series]);
  const pts = todos.filter((p) => p.data >= desde);
  const pesos = banco.peso_corporal.filter((p) => !p.deleted).sort((a, b) => a.data.localeCompare(b.data));
  const pesoEm = (d: string) => { let v: number | null = null; for (const p of pesos) { if (p.data <= d) v = p.peso_kg; else break; } return v ?? pesos[0]?.peso_kg ?? null; };
  const relativa = pts.map((p) => ({ ...p, peso: pesoEm(p.data) })).filter((p) => p.peso).map((p) => ({ data: p.data, sessao_id: p.sessao_id, valor: Math.round((p.valor / p.peso!) * 100) / 100 }));
  const serie = modo === '1rm' ? pts : relativa;
  const tend = linhaTendencia(serie);
  const prev = meta ? preverMeta(todos, meta, { descricao: `no ${nome.toLowerCase()}`, atual: Math.max(...todos.slice(-3).map((p) => p.valor)) }) : null;

  return (
    <div className="card stack">
      <Segmentado opcoes={[{ valor: '1rm' as const, rotulo: '1RM estimado' }, { valor: 'relativa' as const, rotulo: 'Força relativa' }]} valor={modo} onChange={setModo} />
      {serie.length >= 2 ? (
        <GraficoLinha nome={modo === '1rm' ? '1RM estimado' : '1RM ÷ peso corporal'} unidade={modo === '1rm' ? 'kg' : '× peso'} tendencia
          meta={modo === '1rm' ? meta : null} dados={serie.map((p, i) => ({ data: p.data, valor: p.valor, tendencia: tend[i] }))} onPonto={(i) => onSessao(serie[i].sessao_id)} />
      ) : <p className="small muted">{modo === 'relativa' && !pesos.length ? 'Registre seu peso na aba Corpo para ver a força relativa.' : 'Poucos dados no período.'}</p>}
      <p className="tiny muted">Toque num ponto para abrir o treino do dia. 1RM estimado pela fórmula de Epley.</p>
      <div className="row">
        <span className="small grow">Meta de 1RM (kg)</span>
        <div style={{ width: 110 }}><NumeroInput valor={meta} placeholder="—" onChange={(v) => salvarConfig(chaveMeta, String(v ?? 0))} /></div>
      </div>
      {prev && <div className={`small ${prev.tipo === 'contraria' ? 'card alerta' : 'card info'}`}>🎯 {prev.mensagem}</div>}
    </div>
  );
}

function Calendario({ datas }: { datas: Set<string> }) {
  const hoje = new Date();
  const fim = somarDias(inicioSemana(hoje), 6);
  const ini = somarDias(inicioSemana(hoje), -7 * 19);
  const dias: string[] = [];
  for (let d = ini; d <= fim; d = somarDias(d, 1)) dias.push(d);
  const h = diaISO(hoje);
  return (
    <div className="stack-sm">
      <div className="calendario" role="img" aria-label="Dias treinados nas últimas 20 semanas">
        {dias.map((d) => <div key={d} title={`${formatarData(d)}${datas.has(d) ? ' — treinou' : ''}`} className={`${datas.has(d) ? 't1' : ''} ${d === h ? 'hoje' : ''}`} style={{ visibility: diasEntre(h, d) > 0 ? 'hidden' : undefined }} />)}
      </div>
      <div className="tiny muted">Últimas 20 semanas (colunas = semanas, de segunda a domingo).</div>
    </div>
  );
}
