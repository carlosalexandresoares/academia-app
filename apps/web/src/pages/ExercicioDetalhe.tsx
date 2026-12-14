import {
  formatarData, historicoExercicio, indicadorEvolucao, linhaTendencia, linkDemonstracao, NOMES_EQUIPAMENTO, NOMES_GRUPO,
  NOMES_NIVEL, NOMES_PADRAO, pontos1RM,
} from '@academia/core';
import { useMemo } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { GraficoLinha } from '../components/Graficos';
import { MapaMuscular, valoresDoExercicio } from '../components/MapaMuscular';
import { Pagina } from '../components/ui';
import { useBanco, useCtx } from '../lib/hooks';
import { fmtKg } from '../lib/treino';
import { useDados } from '../store/dados';

const ehImagem = (m?: string | null) => !!m && (/^data:image\//.test(m) || /\.(png|jpe?g|gif|webp|svg)(\?|$)/i.test(m));

export default function ExercicioDetalhe() {
  const { id } = useParams();
  const ctx = useCtx();
  const banco = useBanco();
  const nav = useNavigate();
  const e = id ? ctx.exercicios[id] : undefined;
  const pontos = useMemo(() => (id ? pontos1RM(id, ctx.sessoes, banco.series) : []), [id, ctx, banco.series]);
  const hist = useMemo(() => (id ? historicoExercicio(ctx, id).slice(0, 8) : []), [id, ctx]);
  if (!e) return <Pagina titulo="Exercício" voltar><p className="muted">Exercício não encontrado.</p></Pagina>;

  const tend = linhaTendencia(pontos);
  const ind = indicadorEvolucao(pontos);
  const recordes = banco.recordes.filter((r) => r.exercicio_id === e.id && !r.deleted && r.tipo !== 'reps_carga');
  const melhor = (tipo: string) => recordes.filter((r) => r.tipo === tipo).sort((a, b) => b.valor - a.valor)[0];

  function excluir() {
    if (!confirm('Excluir este exercício personalizado? O histórico continua salvo.')) return;
    useDados.getState().del('exercicios', e!.id);
    nav('/exercicios', { replace: true });
  }

  return (
    <Pagina titulo={e.nome} voltar acoes={e.personalizado ? <Link to={`/exercicios/${e.id}/editar`} className="btn pequeno">Editar</Link> : undefined}>
      <div className="stack">
        <div className="row-wrap">
          <span className="chip ativo">{NOMES_GRUPO[e.grupo]}</span>
          {e.secundarios.map((g) => <span key={g} className="chip">{NOMES_GRUPO[g]}</span>)}
          <span className="chip">{NOMES_EQUIPAMENTO[e.equipamento]}</span>
          <span className="chip">{NOMES_PADRAO[e.padrao]}</span>
          <span className="chip">{e.composto ? 'Composto' : 'Isolado'}</span>
          <span className="chip">{NOMES_NIVEL[e.nivel_min]}+</span>
        </div>

        <div className="card stack">
          {ehImagem(e.midia) && <img src={e.midia!} alt={`Demonstração: ${e.nome}`} style={{ borderRadius: 12, maxHeight: 340, objectFit: 'contain', margin: '0 auto' }} />}
          <a className="btn contorno" href={linkDemonstracao(e)} target="_blank" rel="noreferrer">▶ Ver demonstração em vídeo</a>
          <MapaMuscular valores={valoresDoExercicio(e.grupo, e.secundarios)} maximo={12} />
        </div>

        {e.instrucoes.length > 0 && (
          <div className="card">
            <h3>Como fazer</h3>
            <ol className="small" style={{ margin: '8px 0 0', paddingLeft: 20, display: 'flex', flexDirection: 'column', gap: 6 }}>{e.instrucoes.map((p, i) => <li key={i}>{p}</li>)}</ol>
          </div>
        )}
        {e.erros_comuns.length > 0 && (
          <div className="card alerta">
            <h3>Erros comuns</h3>
            <ul className="small" style={{ margin: '8px 0 0', paddingLeft: 20 }}>{e.erros_comuns.map((p, i) => <li key={i}>{p}</li>)}</ul>
          </div>
        )}

        <div className="secao-titulo"><h2>Seu histórico</h2>{ind && <span className={`chip ${ind.status === 'evoluindo' ? 'verde' : ind.status === 'queda' ? 'vermelho' : 'amarelo'}`}>{ind.status === 'evoluindo' ? '↗ evoluindo' : ind.status === 'queda' ? '↘ em queda' : '→ estável'} {ind.variacao > 0 ? '+' : ''}{ind.variacao.toLocaleString('pt-BR')}%</span>}</div>
        {pontos.length ? (
          <>
            <div className="kpis">
              <div className="kpi"><div className="valor">{fmtKg(Math.max(...pontos.map((p) => p.valor)))}</div><div className="rotulo">melhor 1RM est. (kg)</div></div>
              {melhor('carga') && <div className="kpi"><div className="valor">{fmtKg(melhor('carga')!.valor)}</div><div className="rotulo">maior carga (kg)</div></div>}
              <div className="kpi"><div className="valor">{pontos.length}</div><div className="rotulo">sessões</div></div>
            </div>
            {pontos.length >= 2 && (
              <div className="card">
                <GraficoLinha nome="1RM estimado" tendencia dados={pontos.map((p, i) => ({ data: p.data, valor: p.valor, tendencia: tend[i] }))} onPonto={(i) => nav(`/sessao/${pontos[i].sessao_id}`)} />
              </div>
            )}
            <div className="lista">
              {hist.map((h) => (
                <Link key={h.sessao.id} to={`/sessao/${h.sessao.id}`} className="item">
                  <div className="grow">
                    <div className="small bold">{formatarData(h.sessao.inicio, 'dd/MM/yyyy')}</div>
                    <div className="small muted num">{h.series.map((s) => `${fmtKg(s.carga_kg)}×${s.reps}`).join('  ')}</div>
                  </div>
                  <span className="muted">›</span>
                </Link>
              ))}
            </div>
          </>
        ) : <p className="small muted">Você ainda não fez este exercício.</p>}
        {e.equipamento === 'barra' && <Link to="/ferramentas" className="btn fantasma">🧮 Calculadora de anilhas</Link>}
        {e.personalizado && <button className="btn perigo" onClick={excluir}>Excluir exercício</button>}
      </div>
    </Pagina>
  );
}
