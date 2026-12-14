import {
  agoraISO, avisoDor, cicloAtual, classificarProntidao, DESCRICAO_FASE, diaISO, faixaPorObjetivo, faseDoCiclo, incrementoPadrao,
  listarSubstitutos, NOMES_GRUPO, prontidao, quedaRepsRecente, recordesDaSerie, recordeVolume, volumeKg,
  type Exercicio, type Recorde, type SerieRow,
} from '@academia/core';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { SeletorExercicio } from '../components/SeletorExercicio';
import { Campo, Modal, Pagina, Progresso, Stepper, toast } from '../components/ui';
import { uuid } from '../lib/api';
import { useAgora, useBanco, useConfig, useCtx, useExercicios, usePerfil } from '../lib/hooks';
import { cicloDeHoje, fmtKg, fmtTempo, montarItem, montarTreino } from '../lib/treino';
import { useDados, type Mudanca } from '../store/dados';
import { useTreino, type ItemTreino, type SerieTreino, type TreinoAtivo } from '../store/treino';

export default function ModoTreino() {
  const { fichaId } = useParams();
  const ativo = useTreino((s) => s.ativo);
  const idFicha = fichaId === 'livre' ? null : fichaId ?? null;
  const nav = useNavigate();

  if (ativo && ativo.ficha_id === idFicha) return <Treino t={ativo} />;
  if (ativo) {
    return (
      <Pagina titulo="Treino em andamento" voltar>
        <div className="card stack">
          <p>Você já tem um treino em andamento: <b>{ativo.ficha_nome}</b>.</p>
          <button className="btn primario" onClick={() => nav(`/treino/${ativo.ficha_id ?? 'livre'}`, { replace: true })}>Continuar esse treino</button>
          <button className="btn perigo" onClick={() => { descartarTreino(ativo); }}>Descartar e começar outro</button>
        </div>
      </Pagina>
    );
  }
  return <CheckIn fichaId={idFicha} />;
}

function descartarTreino(t: TreinoAtivo) {
  if (!confirm('Descartar este treino? As séries feitas serão apagadas.')) return false;
  const { banco, lote } = useDados.getState();
  const ms: Mudanca[] = [
    { tabela: 'sessoes', op: 'del', id: t.sessao_id },
    ...banco.series.filter((s) => s.sessao_id === t.sessao_id).map((s) => ({ tabela: 'series', op: 'del', id: s.id }) as Mudanca),
    ...banco.recordes.filter((r) => r.sessao_id === t.sessao_id).map((r) => ({ tabela: 'recordes', op: 'del', id: r.id }) as Mudanca),
  ];
  lote(ms);
  useTreino.getState().encerrar();
  return true;
}

/* ---------------- Check-in: sono, energia, dor ---------------- */

function Escala({ rotulo, valor, onChange, baixo, alto }: { rotulo: string; valor: number; onChange: (n: number) => void; baixo: string; alto: string }) {
  return (
    <div className="stack-sm">
      <div className="row between"><span className="bold">{rotulo}</span><span className="tiny muted">1 = {baixo} · 5 = {alto}</span></div>
      <div className="escala">
        {[1, 2, 3, 4, 5].map((n) => <button key={n} className={valor === n ? 'ativo' : ''} onClick={() => onChange(n)}>{n}</button>)}
      </div>
    </div>
  );
}

function CheckIn({ fichaId }: { fichaId: string | null }) {
  const banco = useBanco();
  const ctx = useCtx();
  const nav = useNavigate();
  const alternar = useConfig('alternar_blocos', '0') === '1';
  const barra = Number(useConfig('barra_kg', '20'));
  const aquecer = useConfig('aquecimento', '1') === '1';
  const [sono, setSono] = useState(3);
  const [energia, setEnergia] = useState(3);
  const [dor, setDor] = useState(1);

  const ficha = fichaId ? banco.fichas.find((f) => f.id === fichaId && !f.deleted) : null;
  const itens = banco.ficha_exercicios.filter((x) => x.ficha_id === fichaId && !x.deleted).sort((a, b) => a.ordem - b.ordem);
  const queda = useMemo(() => quedaRepsRecente(ctx), [ctx]);
  const nota = prontidao(sono, energia, dor, queda);
  const cls = classificarProntidao(nota);
  const aviso = avisoDor(dor);
  const c = cicloAtual(banco.ciclos);
  const fase = c && !faseDoCiclo(c).terminou ? faseDoCiclo(c).fase : 'base';

  function comecar() {
    const { put } = useDados.getState();
    const { ciclo, novo } = cicloDeHoje(banco, alternar);
    if (novo) put('ciclos', ciclo);
    const t = montarTreino({
      ctx, fichaId: fichaId ?? '', fichaNome: ficha?.nome ?? 'Treino livre', itens,
      checkin: { sono, energia, dor }, prontidao: nota, ciclo, barraKg: barra, aquecimento: aquecer,
    });
    t.ficha_id = fichaId;
    put('sessoes', { id: t.sessao_id, ficha_id: fichaId, inicio: t.inicio, fim: null, sono, energia, dor, prontidao: nota, fase: t.fase });
    useTreino.getState().iniciar(t);
    if ('Notification' in window && Notification.permission === 'default') void Notification.requestPermission();
  }

  if (fichaId && !ficha) return <Pagina titulo="Treino" voltar><p className="muted">Ficha não encontrada.</p></Pagina>;

  return (
    <Pagina titulo={ficha?.nome ?? 'Treino livre'} voltar>
      <div className="stack">
        <div className="card stack">
          <h2>Como você está hoje?</h2>
          <Escala rotulo="Sono" valor={sono} onChange={setSono} baixo="péssimo" alto="ótimo" />
          <Escala rotulo="Energia" valor={energia} onChange={setEnergia} baixo="sem energia" alto="cheio de energia" />
          <Escala rotulo="Dor" valor={dor} onChange={setDor} baixo="nenhuma" alto="muita" />
        </div>
        <div className={`card ${cls.faixa === 'alta' ? 'destaque' : 'alerta'}`}>
          <div className="row between">
            <div>
              <div className="small muted">Nota de prontidão</div>
              <div style={{ fontSize: '2rem', fontWeight: 800 }}>{nota}</div>
            </div>
            <div className="grow" style={{ textAlign: 'right' }}>
              <div className="bold">{cls.titulo}</div>
              <div className="small">{cls.texto}</div>
            </div>
          </div>
          {queda > 0 && <p className="tiny muted mt">Inclui −{queda} pela queda de repetições no último treino.</p>}
        </div>
        {aviso && <div className="card alerta small">⚠️ {aviso}</div>}
        <div className="card info small">
          <b>Semana de {DESCRICAO_FASE[fase].nome}</b> — {DESCRICAO_FASE[fase].texto}
        </div>
        {ficha && <p className="small muted">{itens.length} exercício(s) nesta ficha.</p>}
        <button className="btn primario grande bloco" onClick={comecar}>Começar treino</button>
        {cls.faixa === 'baixa' && <button className="btn fantasma bloco" onClick={() => nav('/')}>Hoje vou descansar</button>}
      </div>
    </Pagina>
  );
}

/* ---------------- Treino em andamento ---------------- */

function beep() {
  try {
    const Ctx = window.AudioContext ?? (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    const a = new Ctx();
    [0, 0.25, 0.5].forEach((t) => {
      const o = a.createOscillator(); const g = a.createGain();
      o.frequency.value = 880; o.connect(g); g.connect(a.destination);
      g.gain.setValueAtTime(0.25, a.currentTime + t); g.gain.exponentialRampToValueAtTime(0.001, a.currentTime + t + 0.2);
      o.start(a.currentTime + t); o.stop(a.currentTime + t + 0.2);
    });
    setTimeout(() => void a.close(), 1200);
  } catch { /* sem áudio */ }
}

function Treino({ t }: { t: TreinoAtivo }) {
  const banco = useBanco();
  const ctx = useCtx();
  const perfil = usePerfil();
  const todos = useExercicios();
  const nav = useNavigate();
  const mudar = useTreino((s) => s.mudar);
  const agora = useAgora(1000);
  const [rirPara, setRirPara] = useState<{ item: string; serie: string } | null>(null);
  const [trocar, setTrocar] = useState(false);
  const [seletor, setSeletor] = useState<'trocar' | 'adicionar' | null>(null);
  const [finalizar, setFinalizar] = useState(false);
  const [notas, setNotas] = useState('');
  const avisado = useRef<number | null>(null);

  // Tela sempre ligada durante o treino.
  useEffect(() => {
    let lock: { release(): Promise<void> } | null = null;
    const pedir = async () => {
      try { lock = await (navigator as unknown as { wakeLock?: { request(t: string): Promise<{ release(): Promise<void> }> } }).wakeLock?.request('screen') ?? null; } catch { /* não suportado */ }
    };
    void pedir();
    const vis = () => { if (document.visibilityState === 'visible') void pedir(); };
    document.addEventListener('visibilitychange', vis);
    return () => { document.removeEventListener('visibilitychange', vis); void lock?.release(); };
  }, []);

  // Fim do descanso: vibra, apita e notifica. O cronômetro guarda o horário de término, então continua certo em segundo plano.
  const restante = t.descanso ? (t.descanso.fim - agora) / 1000 : null;
  useEffect(() => {
    if (!t.descanso || restante == null || restante > 0 || avisado.current === t.descanso.fim) return;
    avisado.current = t.descanso.fim;
    navigator.vibrate?.([300, 120, 300]);
    beep();
    if (document.hidden && 'Notification' in window && Notification.permission === 'granted') {
      new Notification('Descanso terminou', { body: 'Hora da próxima série!', tag: 'descanso' });
    }
  }, [restante, t.descanso]);

  const item = t.itens[t.atual];
  const exercicio = item ? ctx.exercicios[item.exercicio_id] : undefined;
  const normais = t.itens.flatMap((i) => (i.pulado ? [] : i.series.filter((s) => s.tipo === 'normal')));
  const feitas = normais.filter((s) => s.feita).length;
  const duracao = (agora - new Date(t.inicio).getTime()) / 1000;

  const salvarSerie = useCallback((it: ItemTreino, s: SerieTreino, rir: number | null) => {
    const { put, lote } = useDados.getState();
    const agoraMs = Date.now();
    // Intervalos < 10 s são séries marcadas de uma vez depois; > 15 min, pausa longa. Nenhum dos dois conta como descanso.
    const intervalo = t.ultimaSerieEm ? (agoraMs - t.ultimaSerieEm) / 1000 : null;
    const descansoReal = intervalo != null && intervalo >= 10 && intervalo < 900 ? Math.round(intervalo) : null;
    const row: SerieRow = {
      id: s.id, sessao_id: t.sessao_id, exercicio_id: it.exercicio_id, numero: s.numero, carga_kg: s.carga, reps: s.reps,
      rir, tipo: s.tipo, feita_em: agoraISO(), descanso_real_seg: s.tipo === 'normal' ? descansoReal : null,
    };
    put('series', row);

    // Recordes: compara com as sessões anteriores e com as séries já feitas hoje.
    const anteriores = useDados.getState().banco.series.filter((x) => x.exercicio_id === it.exercicio_id && x.sessao_id !== t.sessao_id && !x.deleted);
    const hoje = it.series.filter((x) => x.feita && x.id !== s.id && x.tipo === 'normal').map((x) => ({ carga_kg: x.carga, reps: x.reps, tipo: x.tipo }));
    const recs = s.tipo === 'normal' ? recordesDaSerie([...anteriores, ...hoje], { carga_kg: s.carga, reps: s.reps, tipo: s.tipo }) : [];
    if (recs.length) {
      lote(recs.map((r) => ({
        tabela: 'recordes', op: 'put',
        linha: { id: uuid(), exercicio_id: it.exercicio_id, tipo: r.tipo, valor: r.valor, data: diaISO(new Date()), serie_id: s.id, sessao_id: t.sessao_id, detalhe: r.descricao } satisfies Recorde,
      }) as Mudanca));
      navigator.vibrate?.([80, 60, 80, 60, 200]);
      toast(`🏆 Recorde! ${recs.map((r) => r.descricao).join(' · ')}`, 'recorde');
    } else navigator.vibrate?.(40);

    mudar((a) => {
      const i = a.itens.find((x) => x.uid === it.uid)!;
      const sr = i.series.find((x) => x.id === s.id)!;
      sr.feita = true; sr.rir = rir;
      a.ultimaSerieEm = agoraMs;
      if (recs.length) a.recordes.push(...recs.map((r) => ({ exercicio_id: it.exercicio_id, descricao: r.descricao })));
      if (s.tipo === 'normal') a.descanso = { fim: agoraMs + i.config.descanso * 1000, total: i.config.descanso };
      // Terminou o exercício: avança para o próximo pendente.
      if (i.series.every((x) => x.feita)) {
        const prox = a.itens.findIndex((x, k) => k > a.atual && !x.pulado && x.series.some((y) => !y.feita));
        if (prox >= 0) a.atual = prox;
      }
      return a;
    });
  }, [t.sessao_id, t.ultimaSerieEm, mudar]);

  function desfazer(it: ItemTreino, s: SerieTreino) {
    const { del, lote, banco: b } = useDados.getState();
    del('series', s.id);
    lote(b.recordes.filter((r) => r.serie_id === s.id).map((r) => ({ tabela: 'recordes', op: 'del', id: r.id }) as Mudanca));
    mudar((a) => { const sr = a.itens.find((x) => x.uid === it.uid)!.series.find((x) => x.id === s.id)!; sr.feita = false; sr.rir = null; return a; });
  }

  function editarSerie(it: ItemTreino, s: SerieTreino, m: Partial<SerieTreino>) {
    mudar((a) => { Object.assign(a.itens.find((x) => x.uid === it.uid)!.series.find((x) => x.id === s.id)!, m); return a; });
    if (s.feita) {
      const row = useDados.getState().banco.series.find((x) => x.id === s.id);
      if (row) useDados.getState().put('series', { ...row, carga_kg: m.carga ?? s.carga, reps: m.reps ?? s.reps });
    }
  }

  function tocarSerie(it: ItemTreino, s: SerieTreino) {
    if (s.feita) return desfazer(it, s);
    if (s.tipo === 'aquecimento') return salvarSerie(it, s, null);
    setRirPara({ item: it.uid, serie: s.id });
  }

  function serieExtra(it: ItemTreino) {
    mudar((a) => {
      const i = a.itens.find((x) => x.uid === it.uid)!;
      const ult = [...i.series].reverse().find((x) => x.tipo === 'normal');
      const numero = i.series.filter((x) => x.tipo === 'normal').length + 1;
      i.series.push({ id: uuid(), numero, carga: ult?.carga ?? i.sugestao.carga, reps: ult?.reps ?? i.sugestao.reps, rir: null, feita: false, tipo: 'normal' });
      return a;
    });
  }

  function pular(it: ItemTreino) {
    mudar((a) => {
      const k = a.itens.findIndex((x) => x.uid === it.uid);
      a.itens[k].pulado = !a.itens[k].pulado;
      if (a.itens[k].pulado) { const prox = a.itens.findIndex((x, j) => j > k && !x.pulado); if (prox >= 0) a.atual = prox; }
      return a;
    });
  }

  const opts = { prontidao: t.prontidao, fase: t.fase, bloco: t.bloco };
  function trocarPor(e: Exercicio) {
    const atual = t.itens[t.atual];
    const novo = montarItem(ctx, e, { ...atual.config, incremento: incrementoPadrao(e) }, 0, null, opts);
    const algumaFeita = atual.series.some((s) => s.feita);
    mudar((a) => {
      if (algumaFeita) a.itens.splice(a.atual + 1, 0, novo), (a.atual += 1);
      else a.itens[a.atual] = { ...novo, fe_id: atual.fe_id };
      return a;
    });
    setTrocar(false);
    setSeletor(null);
    toast(`Trocado por ${e.nome}`);
  }
  function adicionarExercicio(e: Exercicio) {
    const f = faixaPorObjetivo(perfil?.objetivo ?? 'hipertrofia', e.composto);
    const novo = montarItem(ctx, e, { series: 3, repsMin: f.reps_min, repsMax: f.reps_max, incremento: incrementoPadrao(e), metodo: 'dupla', descanso: f.descanso_seg }, 0, null, opts);
    mudar((a) => { a.itens.push(novo); a.atual = a.itens.length - 1; return a; });
    setSeletor(null);
  }

  function concluir() {
    const { put, lote, banco: b } = useDados.getState();
    const ms: Mudanca[] = [];
    // Recorde de volume por exercício.
    for (const it of t.itens) {
      const feitasIt = it.series.filter((s) => s.feita && s.tipo === 'normal').map((s) => ({ carga_kg: s.carga, reps: s.reps, tipo: s.tipo }));
      if (!feitasIt.length) continue;
      const porSessao = new Map<string, SerieRow[]>();
      for (const x of b.series) if (x.exercicio_id === it.exercicio_id && x.sessao_id !== t.sessao_id && !x.deleted) porSessao.set(x.sessao_id, [...(porSessao.get(x.sessao_id) ?? []), x]);
      const rv = recordeVolume([...porSessao.values()].map((l) => volumeKg(l)), feitasIt);
      if (rv) ms.push({ tabela: 'recordes', op: 'put', linha: { id: uuid(), exercicio_id: it.exercicio_id, tipo: 'volume', valor: rv.valor, data: diaISO(new Date()), serie_id: null, sessao_id: t.sessao_id, detalhe: rv.descricao } });
      // Calibragem: a carga usada vira a carga inicial da ficha.
      if (it.fe_id && (it.sugestao.calibrar || it.sugestao.carga === 0)) {
        const fe = b.ficha_exercicios.find((x) => x.id === it.fe_id);
        const max = Math.max(...feitasIt.map((s) => s.carga_kg));
        if (fe && max > 0) ms.push({ tabela: 'ficha_exercicios', op: 'put', linha: { ...fe, carga_kg: max } });
      }
    }
    const ses = b.sessoes.find((s) => s.id === t.sessao_id);
    put('sessoes', { ...(ses ?? { id: t.sessao_id, ficha_id: t.ficha_id, inicio: t.inicio, sono: t.checkin.sono, energia: t.checkin.energia, dor: t.checkin.dor, prontidao: t.prontidao, fase: t.fase }), fim: agoraISO(), notas: notas.trim() || null });
    if (ms.length) lote(ms);
    useTreino.getState().encerrar();
    nav(`/sessao/${t.sessao_id}?resumo=1`, { replace: true });
  }

  const substitutos = useMemo(() => {
    if (!exercicio || !trocar) return [];
    const feitos = new Set(banco.series.filter((s) => !s.deleted).map((s) => s.exercicio_id));
    return listarSubstitutos(exercicio, todos, perfil, feitos);
  }, [exercicio, trocar, todos, perfil, banco.series]);

  const rirItem = rirPara ? t.itens.find((x) => x.uid === rirPara.item) : null;
  const rirSerie = rirItem?.series.find((x) => x.id === rirPara!.serie);

  return (
    <div className="container" style={{ paddingBottom: t.descanso ? 120 : 24 }}>
      <div className="treino-topo stack-sm">
        <div className="row">
          <button className="voltar" aria-label="Sair (o treino continua salvo)" onClick={() => nav('/')}>‹</button>
          <div className="grow">
            <h2 style={{ whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{t.ficha_nome}</h2>
            <div className="small muted num">{fmtTempo(duracao)} · {feitas}/{normais.length} séries{t.fase && t.fase !== 'base' ? ` · ${DESCRICAO_FASE[t.fase].nome}` : ''}</div>
          </div>
          <button className="btn primario pequeno" onClick={() => setFinalizar(true)}>Finalizar</button>
        </div>
        <Progresso valor={normais.length ? feitas / normais.length : 0} />
        <div className="row" style={{ overflowX: 'auto', gap: 6, paddingBottom: 2 }}>
          {t.itens.map((it, k) => {
            const done = it.series.length > 0 && it.series.every((s) => s.feita);
            return (
              <button key={it.uid} className={`chip ${k === t.atual ? 'ativo' : done ? 'verde' : ''}`} style={{ flexShrink: 0, textDecoration: it.pulado ? 'line-through' : undefined }} onClick={() => mudar((a) => ({ ...a, atual: k }))}>
                {done ? '✓ ' : ''}{ctx.exercicios[it.exercicio_id]?.nome.split(' ').slice(0, 2).join(' ') ?? '?'}
              </button>
            );
          })}
          <button className="chip" style={{ flexShrink: 0 }} onClick={() => setSeletor('adicionar')}>＋ Exercício</button>
        </div>
      </div>

      {item && exercicio ? (
        <div className="card stack" style={{ opacity: item.pulado ? 0.6 : 1 }}>
          <div className="row between">
            <div className="grow">
              <h2 style={{ fontSize: '1.3rem' }}>{exercicio.nome}</h2>
              <div className="small muted">{NOMES_GRUPO[exercicio.grupo]} · {item.config.repsMin === item.config.repsMax ? item.config.repsMin : `${item.config.repsMin}–${item.config.repsMax}`} reps · descanso {item.config.descanso}s</div>
            </div>
            <Link to={`/exercicios/${exercicio.id}`} className="btn-icone" aria-label="Como fazer">ⓘ</Link>
          </div>

          <div className="motivo">💡 {item.sugestao.motivo}{item.sugestao.carga > 0 && !item.sugestao.calibrar && <> Sugestão: <b>{fmtKg(item.sugestao.carga)} kg × {item.sugestao.reps}</b>.</>}</div>
          {item.sugestao.ajustes.map((a) => <div key={a} className="motivo ajuste">{a}</div>)}
          {item.ultimaVez && (
            <div className="small muted">Última vez ({item.ultimaVez.data.split('-').reverse().slice(0, 2).join('/')}): {item.ultimaVez.series.map((s) => `${fmtKg(s.carga)}×${s.reps}`).join(', ')}</div>
          )}

          <div>
            <div className="serie tiny muted" style={{ paddingBottom: 0 }}><span /><span className="center">Carga (kg)</span><span className="center">Reps</span><span /></div>
            {item.series.map((s) => (
              <div key={s.id} className={`serie ${s.feita ? 'feita' : ''} ${s.tipo === 'aquecimento' ? 'aquec' : ''}`}>
                <div className="n" title={s.tipo === 'aquecimento' ? 'Aquecimento' : `Série ${s.numero}`}>{s.tipo === 'aquecimento' ? 'AQ' : s.numero}</div>
                <Stepper rotulo="carga" valor={s.carga} passo={item.config.incremento > 0 ? Math.min(item.config.incremento, 2.5) : 1} onChange={(v) => editarSerie(item, s, { carga: v })} />
                <Stepper rotulo="repetições" valor={s.reps} onChange={(v) => editarSerie(item, s, { reps: Math.round(v) })} />
                <button className={`check ${s.feita ? 'feita' : ''}`} aria-label={s.feita ? 'Desfazer série' : 'Série feita'} onClick={() => tocarSerie(item, s)}>
                  {s.feita ? (s.rir != null ? <span style={{ fontSize: '0.85rem', fontWeight: 700 }}>✓ {s.rir}{s.rir >= 4 ? '+' : ''}</span> : '✓') : '○'}
                </button>
              </div>
            ))}
          </div>

          <div className="row-wrap">
            <button className="btn pequeno" onClick={() => serieExtra(item)}>＋ Série</button>
            <button className="btn pequeno" onClick={() => setTrocar(true)}>⇄ Trocar</button>
            <button className="btn pequeno" onClick={() => pular(item)}>{item.pulado ? 'Desfazer pulo' : 'Pular'}</button>
          </div>
          <div className="row between">
            <button className="btn fantasma" disabled={t.atual === 0} onClick={() => mudar((a) => ({ ...a, atual: a.atual - 1 }))}>‹ Anterior</button>
            <button className="btn fantasma" disabled={t.atual >= t.itens.length - 1} onClick={() => mudar((a) => ({ ...a, atual: a.atual + 1 }))}>Próximo ›</button>
          </div>
        </div>
      ) : (
        <div className="card stack center">
          <p className="muted">{t.itens.length ? 'Exercício não encontrado.' : 'Treino livre: adicione o primeiro exercício.'}</p>
          <button className="btn primario" onClick={() => setSeletor('adicionar')}>＋ Adicionar exercício</button>
        </div>
      )}

      {t.recordes.length > 0 && <div className="card mt small">🏆 Recordes hoje: {t.recordes.map((r) => r.descricao).join(' · ')}</div>}
      <button className="btn fantasma bloco mt small" onClick={() => { if (descartarTreino(t)) nav('/', { replace: true }); }}>Descartar treino</button>

      {t.descanso && restante != null && (
        <div className={`descanso ${restante <= 0 ? 'fim' : ''}`} role="timer">
          <div className="tempo">{restante > 0 ? fmtTempo(restante) : '0:00'}</div>
          <div className="grow small">{restante > 0 ? 'Descanso' : 'Bora, próxima série!'}</div>
          {restante > 0 && <button className="btn pequeno" onClick={() => mudar((a) => ({ ...a, descanso: a.descanso && { ...a.descanso, fim: a.descanso.fim - 15000 } }))}>−15</button>}
          {restante > 0 && <button className="btn pequeno" onClick={() => mudar((a) => ({ ...a, descanso: a.descanso && { fim: a.descanso.fim + 15000, total: a.descanso.total + 15 } }))}>+15</button>}
          <button className="btn pequeno" onClick={() => mudar((a) => ({ ...a, descanso: null }))}>{restante > 0 ? 'Pular' : 'OK'}</button>
          <div className="barra" style={{ width: `${Math.max(0, Math.min(1, restante / t.descanso.total)) * 100}%` }} />
        </div>
      )}

      <Modal aberto={!!rirSerie} onFechar={() => setRirPara(null)} titulo="Quantas repetições sobraram?">
        {rirItem && rirSerie && (
          <div className="stack">
            <p className="small muted">{fmtKg(rirSerie.carga)} kg × {rirSerie.reps}. Se tivesse que continuar, quantas mais você faria?</p>
            <div className="rir-opcoes">
              {[0, 1, 2, 3, 4].map((n) => (
                <button key={n} onClick={() => { salvarSerie(rirItem, rirSerie, n); setRirPara(null); }}>
                  {n}{n === 4 ? '+' : ''}<small>{n === 0 ? 'falha' : n === 4 ? 'fácil' : 'sobrando'}</small>
                </button>
              ))}
            </div>
          </div>
        )}
      </Modal>

      <Modal aberto={trocar} onFechar={() => setTrocar(false)} titulo="Trocar exercício">
        <div className="stack">
          <p className="small muted">Substitutos compatíveis com seus equipamentos, nível e limitações{item?.series.some((s) => s.feita) ? '. Como já há séries feitas, o novo exercício entra depois deste.' : '.'}</p>
          <div className="lista">
            {substitutos.map((s) => (
              <button key={s.exercicio.id} className="item" onClick={() => trocarPor(s.exercicio)}>
                <div className="grow">
                  <div className="bold">{s.exercicio.nome}</div>
                  <div className="small muted">{s.motivos.join(' · ')}</div>
                </div>
                <span className="chip">{s.pontos} pts</span>
              </button>
            ))}
            {!substitutos.length && <div className="vazio">Nenhum substituto compatível.</div>}
          </div>
          <button className="btn contorno" onClick={() => { setTrocar(false); setSeletor('trocar'); }}>Escolher na biblioteca</button>
        </div>
      </Modal>

      <SeletorExercicio aberto={!!seletor} onFechar={() => setSeletor(null)} onEscolher={(e) => (seletor === 'trocar' ? trocarPor(e) : adicionarExercicio(e))} />

      <Modal aberto={finalizar} onFechar={() => setFinalizar(false)} titulo="Finalizar treino">
        <div className="stack">
          {feitas < normais.length && <div className="card alerta small">Faltam {normais.length - feitas} série(s). Elas não serão registradas.</div>}
          <Campo rotulo="Nota do treino (opcional)"><textarea value={notas} onChange={(e) => setNotas(e.target.value)} placeholder="Como foi? Algo incomodou?" /></Campo>
          <button className="btn primario grande" disabled={feitas === 0} onClick={concluir}>Salvar treino</button>
          {feitas === 0 && <p className="tiny muted center">Marque pelo menos uma série para salvar.</p>}
        </div>
      </Modal>
    </div>
  );
}
