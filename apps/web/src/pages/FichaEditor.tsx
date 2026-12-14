import { faixaPorObjetivo, incrementoPadrao, NOMES_GRUPO, type Exercicio, type FichaExercicio } from '@academia/core';
import { useState } from 'react';
import { Link, Navigate, useNavigate, useParams } from 'react-router-dom';
import { SeletorExercicio } from '../components/SeletorExercicio';
import { Campo, NumeroInput, Pagina, Vazio } from '../components/ui';
import { uuid } from '../lib/api';
import { useBanco, useCtx, usePerfil } from '../lib/hooks';
import { mover, useArrastar } from '../lib/ordenar';
import { useDados, type Mudanca } from '../store/dados';

export default function FichaEditor() {
  const { id } = useParams();
  const banco = useBanco();
  const ctx = useCtx();
  const perfil = usePerfil();
  const nav = useNavigate();
  const { put, lote, del } = useDados.getState();
  const [seletor, setSeletor] = useState(false);
  const [aberto, setAberto] = useState<string | null>(null);

  const ficha = banco.fichas.find((f) => f.id === id && !f.deleted);
  const itens = banco.ficha_exercicios.filter((x) => x.ficha_id === id && !x.deleted).sort((a, b) => a.ordem - b.ordem);
  const reordenar = (de: number, para: number) => lote(mover(itens, de, para).map((x, i) => ({ tabela: 'ficha_exercicios', op: 'put', linha: { ...x, ordem: i } }) as Mudanca));
  const arrastar = useArrastar(reordenar);
  if (!ficha) return <Navigate to="/treinos" replace />;

  function adicionar(e: Exercicio) {
    const faixa = faixaPorObjetivo(perfil?.objetivo ?? 'hipertrofia', e.composto);
    const fe: FichaExercicio = {
      id: uuid(), ficha_id: ficha!.id, exercicio_id: e.id, ordem: itens.length, series: 3,
      reps_min: faixa.reps_min, reps_max: faixa.reps_max, carga_kg: 0, descanso_seg: faixa.descanso_seg,
      incremento_kg: incrementoPadrao(e), metodo: 'dupla',
    };
    put('ficha_exercicios', fe);
    setSeletor(false);
    setAberto(fe.id);
  }

  const atualizar = (x: FichaExercicio, m: Partial<FichaExercicio>) => put('ficha_exercicios', { ...x, ...m });

  return (
    <Pagina titulo="Editar ficha" voltar="/treinos">
      <div className="stack">
        <Campo rotulo="Nome da ficha">
          <input defaultValue={ficha.nome} key={ficha.id} onBlur={(e) => e.target.value.trim() && e.target.value !== ficha.nome && put('fichas', { ...ficha, nome: e.target.value.trim() })} />
        </Campo>

        {itens.length ? (
          <div className="lista">
            {itens.map((x, i) => {
              const e = ctx.exercicios[x.exercicio_id];
              const p = arrastar(i);
              const expandido = aberto === x.id;
              return (
                <div key={x.id} {...p} className={p.className} style={{ padding: '10px 12px' }}>
                  <div className="row">
                    <span className="puxador" aria-hidden>⋮⋮</span>
                    <button className="grow" style={{ border: 0, background: 'none', textAlign: 'left', cursor: 'pointer', padding: 0 }} onClick={() => setAberto(expandido ? null : x.id)}>
                      <div className="bold">{e?.nome ?? 'Exercício removido'}</div>
                      <div className="small muted">
                        {x.series} × {x.reps_min === x.reps_max ? x.reps_min : `${x.reps_min}–${x.reps_max}`} · {x.carga_kg ? `${x.carga_kg} kg` : 'calibrar carga'} · {x.descanso_seg}s
                      </div>
                    </button>
                    <button className="btn-icone" aria-label="Subir" disabled={i === 0} onClick={() => reordenar(i, i - 1)}>↑</button>
                    <button className="btn-icone" aria-label="Descer" disabled={i === itens.length - 1} onClick={() => reordenar(i, i + 1)}>↓</button>
                  </div>
                  {expandido && (
                    <div className="stack mt">
                      <div className="grid-3">
                        <Campo rotulo="Séries"><NumeroInput valor={x.series} min={1} onChange={(v) => atualizar(x, { series: Math.max(1, v ?? 1) })} /></Campo>
                        <Campo rotulo="Reps mín."><NumeroInput valor={x.reps_min} min={1} onChange={(v) => atualizar(x, { reps_min: Math.max(1, v ?? 1) })} /></Campo>
                        <Campo rotulo="Reps máx."><NumeroInput valor={x.reps_max} min={1} onChange={(v) => atualizar(x, { reps_max: Math.max(1, v ?? 1) })} /></Campo>
                        <Campo rotulo="Carga (kg)"><NumeroInput valor={x.carga_kg} step="0.5" onChange={(v) => atualizar(x, { carga_kg: v ?? 0 })} /></Campo>
                        <Campo rotulo="Descanso (s)"><NumeroInput valor={x.descanso_seg} step="15" onChange={(v) => atualizar(x, { descanso_seg: v ?? 60 })} /></Campo>
                        <Campo rotulo="Incremento (kg)"><NumeroInput valor={x.incremento_kg} step="0.5" onChange={(v) => atualizar(x, { incremento_kg: v ?? 0 })} /></Campo>
                      </div>
                      <Campo rotulo="Progressão">
                        <select value={x.metodo} onChange={(ev) => atualizar(x, { metodo: ev.target.value as 'dupla' | 'linear' })}>
                          <option value="dupla">Dupla progressão (reps, depois carga)</option>
                          <option value="linear">Linear (sobe carga toda sessão — iniciantes)</option>
                        </select>
                      </Campo>
                      <p className="tiny muted">Carga 0 = a primeira sessão serve de calibragem. {e && <>Músculo: {NOMES_GRUPO[e.grupo]}. </>}{e && <Link to={`/exercicios/${e.id}`}>Ver exercício</Link>}</p>
                      <button className="btn perigo pequeno" style={{ alignSelf: 'flex-start' }} onClick={() => del('ficha_exercicios', x.id)}>Remover da ficha</button>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        ) : (
          <div className="card"><Vazio icone="🏋️">Adicione exercícios da biblioteca.</Vazio></div>
        )}

        <button className="btn contorno bloco" onClick={() => setSeletor(true)}>＋ Adicionar exercício</button>
        <button className="btn primario grande bloco" disabled={!itens.length} onClick={() => nav(`/treino/${ficha.id}`)}>Iniciar treino</button>
      </div>
      <SeletorExercicio aberto={seletor} onFechar={() => setSeletor(false)} onEscolher={adicionar} excluir={itens.map((x) => x.exercicio_id)} />
    </Pagina>
  );
}
