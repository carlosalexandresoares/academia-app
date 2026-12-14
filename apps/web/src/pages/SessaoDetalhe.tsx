import { DESCRICAO_FASE, formatarData, gerarDicas, umRM, volumeKg, type Fase, type SerieRow } from '@academia/core';
import { useMemo } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { Pagina } from '../components/ui';
import { useBanco, useCtx } from '../lib/hooks';
import { fmtDuracao, fmtKg } from '../lib/treino';
import { useDados, type Mudanca } from '../store/dados';

export default function SessaoDetalhe() {
  const { id } = useParams();
  const [qs] = useSearchParams();
  const resumo = qs.get('resumo') === '1';
  const banco = useBanco();
  const ctx = useCtx();
  const nav = useNavigate();
  const sessao = banco.sessoes.find((s) => s.id === id && !s.deleted);
  const series = banco.series.filter((s) => s.sessao_id === id && !s.deleted).sort((a, b) => a.feita_em.localeCompare(b.feita_em));
  const recordes = banco.recordes.filter((r) => r.sessao_id === id && !r.deleted);
  const dicas = useMemo(() => (resumo ? gerarDicas(ctx) : []), [ctx, resumo]);

  if (!sessao) return <Pagina titulo="Treino" voltar><p className="muted">Treino não encontrado.</p></Pagina>;

  const grupos = new Map<string, SerieRow[]>();
  for (const s of series) grupos.set(s.exercicio_id, [...(grupos.get(s.exercicio_id) ?? []), s]);
  const duracao = sessao.fim ? (new Date(sessao.fim).getTime() - new Date(sessao.inicio).getTime()) / 1000 : 0;
  const vol = volumeKg(series);
  const validas = series.filter((s) => s.tipo !== 'aquecimento').length;
  const ficha = banco.fichas.find((f) => f.id === sessao.ficha_id);

  function excluir() {
    if (!confirm('Excluir este treino do histórico?')) return;
    useDados.getState().lote([
      { tabela: 'sessoes', op: 'del', id: sessao!.id },
      ...series.map((s) => ({ tabela: 'series', op: 'del', id: s.id }) as Mudanca),
      ...recordes.map((r) => ({ tabela: 'recordes', op: 'del', id: r.id }) as Mudanca),
    ]);
    nav('/treinos', { replace: true });
  }

  return (
    <Pagina titulo={resumo ? 'Treino concluído 🎉' : ficha?.nome ?? 'Treino'} voltar={resumo ? '/' : true}>
      <div className="stack">
        <p className="muted small">{ficha?.nome ?? 'Treino livre'} · {formatarData(sessao.inicio, "EEEE, dd/MM/yyyy 'às' HH:mm")}</p>
        <div className="kpis">
          <div className="kpi"><div className="valor">{fmtDuracao(duracao)}</div><div className="rotulo">Duração</div></div>
          <div className="kpi"><div className="valor">{fmtKg(Math.round(vol))}</div><div className="rotulo">Volume (kg)</div></div>
          <div className="kpi"><div className="valor">{validas}</div><div className="rotulo">Séries</div></div>
          <div className="kpi"><div className="valor">{recordes.length}</div><div className="rotulo">Recordes</div></div>
        </div>
        {recordes.length > 0 && (
          <div className="card" style={{ background: 'linear-gradient(90deg,#f59e0b22,#ef444422)' }}>
            <h3>🏆 Recordes</h3>
            <ul className="small" style={{ margin: '6px 0 0', paddingLeft: 18 }}>
              {recordes.map((r) => <li key={r.id}>{ctx.exercicios[r.exercicio_id]?.nome}: {r.detalhe}</li>)}
            </ul>
          </div>
        )}
        {dicas.map((d) => <div key={d.id} className="card info small">💡 {d.texto}</div>)}
        <div className="small muted">
          {sessao.prontidao != null && <>Prontidão {sessao.prontidao} (sono {sessao.sono}, energia {sessao.energia}, dor {sessao.dor})</>}
          {sessao.fase && <> · semana de {DESCRICAO_FASE[sessao.fase as Fase]?.nome ?? sessao.fase}</>}
        </div>
        {sessao.notas && <div className="card small">📝 {sessao.notas}</div>}

        {[...grupos.entries()].map(([exId, ss]) => {
          const e = ctx.exercicios[exId];
          const melhor = Math.max(...ss.filter((s) => s.tipo !== 'aquecimento').map((s) => umRM(s.carga_kg, s.reps)), 0);
          return (
            <div key={exId} className="card">
              <div className="row between">
                <Link to={`/exercicios/${exId}`} className="bold" style={{ color: 'inherit' }}>{e?.nome ?? exId}</Link>
                {melhor > 0 && <span className="chip">1RM ≈ {fmtKg(Math.round(melhor * 10) / 10)} kg</span>}
              </div>
              <div className="stack-sm mt small num">
                {ss.map((s, i) => (
                  <div key={s.id} className="row">
                    <span className="muted" style={{ width: 28 }}>{s.tipo === 'aquecimento' ? 'AQ' : i + 1 - ss.filter((x, j) => j < i && x.tipo === 'aquecimento').length}</span>
                    <span className="grow">{fmtKg(s.carga_kg)} kg × {s.reps}</span>
                    {s.rir != null && <span className="muted">RIR {s.rir}</span>}
                  </div>
                ))}
              </div>
            </div>
          );
        })}
        {resumo ? <button className="btn primario grande" onClick={() => nav('/', { replace: true })}>Concluir</button>
          : <button className="btn perigo" onClick={excluir}>Excluir treino</button>}
      </div>
    </Pagina>
  );
}
