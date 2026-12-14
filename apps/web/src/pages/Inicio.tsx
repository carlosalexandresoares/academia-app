import {
  analisarEquilibrio, calcularResumoSemana, cicloAtual, DESCRICAO_FASE, detectarEstagnacoes, diasEntre, faseDoCiclo, formatarData,
  gerarDicas, inicioSemana, montarRelatorio, relatorioPendente, sequenciaSemanas, treinosPorSemana,
} from '@academia/core';
import { useEffect, useMemo } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { MapaMuscular } from '../components/MapaMuscular';
import { Progresso } from '../components/ui';
import { useBanco, useConfig, useCtx, usePerfil } from '../lib/hooks';
import { proximaFicha } from '../lib/treino';
import { useAuth } from '../store/auth';
import { useDados } from '../store/dados';
import { useTreino } from '../store/treino';

export default function Inicio() {
  const banco = useBanco();
  const ctx = useCtx();
  const perfil = usePerfil();
  const usuario = useAuth((s) => s.usuario);
  const ativo = useTreino((s) => s.ativo);
  const nav = useNavigate();
  const ultimoBackup = useConfig('ultimo_backup', '');
  const pendentes = useDados((s) => s.pendentes.length);
  const online = useDados((s) => s.online);

  const meta = ctx.meta;
  const semanaAtual = treinosPorSemana(ctx.sessoes).get(inicioSemana(new Date())) ?? 0;
  const sequencia = sequenciaSemanas(ctx.sessoes, meta);
  const prox = proximaFicha(banco);
  const ciclo = cicloAtual(banco.ciclos);
  const fase = ciclo && !faseDoCiclo(ciclo).terminou ? faseDoCiclo(ciclo) : null;
  const dicas = useMemo(() => gerarDicas(ctx), [ctx]);
  const equilibrio = useMemo(() => analisarEquilibrio(ctx), [ctx]);
  const estagnados = useMemo(() => detectarEstagnacoes(ctx), [ctx]);

  // Relatório semanal: gerado ao abrir o app na semana seguinte.
  const pendente = useMemo(() => relatorioPendente(ctx), [ctx]);
  useEffect(() => {
    if (!pendente) return;
    const texto = montarRelatorio(calcularResumoSemana(ctx, pendente));
    useDados.getState().put('relatorios', { id: `rel-${pendente}`, semana: pendente, texto });
  }, [pendente, ctx]);
  const relatorio = [...banco.relatorios].filter((r) => !r.deleted).sort((a, b) => b.semana.localeCompare(a.semana))[0];

  const ultimoPeso = [...banco.peso_corporal].filter((p) => !p.deleted).sort((a, b) => b.data.localeCompare(a.data))[0];
  const ultimaMedida = [...banco.medidas].filter((p) => !p.deleted).sort((a, b) => b.data.localeCompare(a.data))[0];
  const lembretes: { texto: string; link: string }[] = [];
  if (ctx.sessoes.length >= 3) {
    if (!ultimoBackup || diasEntre(ultimoBackup, new Date()) >= 7) lembretes.push({ texto: 'Faça o backup semanal dos seus dados.', link: '/perfil' });
    if (!ultimoPeso || diasEntre(ultimoPeso.data, new Date()) >= 7) lembretes.push({ texto: 'Registre seu peso desta semana.', link: '/corpo' });
    if (!ultimaMedida || diasEntre(ultimaMedida.data, new Date()) >= 30) lembretes.push({ texto: 'Hora de medir braço, cintura e coxa (lembrete mensal).', link: '/corpo?aba=medidas' });
  }

  const primeiroUso = !banco.fichas.some((f) => !f.deleted);
  const nome = perfil?.nome || usuario?.nome || '';

  return (
    <div className="container">
      <header className="topo">
        <div className="grow">
          <h1>Olá{nome ? `, ${nome.split(' ')[0]}` : ''} 👋</h1>
          <p className="small muted">{formatarData(new Date(), "EEEE, d 'de' MMMM")}{!online && ' · offline'}{pendentes > 0 && ` · ${pendentes} alteração(ões) a enviar`}</p>
        </div>
      </header>

      <div className="stack">
        {primeiroUso ? (
          <div className="card destaque stack">
            <h2>Vamos começar</h2>
            <p className="small">Responda 6 perguntas e o app monta suas fichas, ou crie as suas do zero.</p>
            <button className="btn primario grande" onClick={() => nav('/gerador')}>Gerar meu treino</button>
            <button className="btn contorno" onClick={() => nav('/treinos')}>Criar ficha manualmente</button>
          </div>
        ) : ativo ? (
          <Link to={`/treino/${ativo.ficha_id ?? 'livre'}`} className="card card-link destaque">
            <div className="small muted">Em andamento</div>
            <h2>{ativo.ficha_nome}</h2>
            <p className="small mt">Toque para continuar ›</p>
          </Link>
        ) : prox ? (
          <div className="card destaque stack">
            <div>
              <div className="small muted">Próximo treino</div>
              <h2>{prox.nome}</h2>
              <p className="small muted">{banco.ficha_exercicios.filter((x) => x.ficha_id === prox.id && !x.deleted).length} exercícios{fase ? ` · semana de ${DESCRICAO_FASE[fase.fase].nome.toLowerCase()}` : ''}</p>
            </div>
            <button className="btn primario grande" onClick={() => nav(`/treino/${prox.id}`)}>Começar treino</button>
          </div>
        ) : null}

        <div className="kpis">
          <div className="kpi">
            <div className="valor">{semanaAtual}/{meta}</div>
            <div className="rotulo">treinos nesta semana</div>
            <div className="mt"><Progresso valor={semanaAtual / meta} /></div>
          </div>
          <div className="kpi"><div className="valor">🔥 {sequencia}</div><div className="rotulo">semana(s) seguidas na meta</div></div>
          <div className="kpi"><div className="valor">{ctx.sessoes.length}</div><div className="rotulo">treinos no total</div></div>
        </div>

        {fase && (
          <div className="card small">
            <div className="row between"><b>Ciclo: semana {fase.semana} de {ciclo!.semanas} — {DESCRICAO_FASE[fase.fase].nome}</b><span className="chip">{ciclo!.bloco === 'forca' ? 'Força' : 'Hipertrofia'}</span></div>
            <p className="muted mt">{DESCRICAO_FASE[fase.fase].texto}</p>
          </div>
        )}

        {dicas.map((d) => <div key={d.id} className="card info small">💡 {d.texto}</div>)}

        {relatorio && (
          <div className="card stack-sm">
            <div className="row between"><h3>📊 Relatório da semana</h3><span className="tiny muted">{formatarData(relatorio.semana, 'dd/MM')}</span></div>
            <p className="small">{relatorio.texto}</p>
          </div>
        )}

        {estagnados.length > 0 && (
          <Link to="/evolucao" className="card card-link alerta small">
            ⚠️ <b>{estagnados.length} exercício(s) sem evolução há 3+ semanas</b> ({estagnados.map((e) => e.nome).join(', ')}). Veja o diagnóstico ›
          </Link>
        )}

        {lembretes.map((l) => <Link key={l.texto} to={l.link} className="card card-link small">⏰ {l.texto} ›</Link>)}

        {ctx.sessoes.length > 0 && (
          <>
            <div className="secao-titulo"><h2>Músculos nos últimos 7 dias</h2></div>
            <div className="card stack">
              <MapaMuscular valores={equilibrio.porGrupo} maximo={Math.max(10, 12)} />
              {equilibrio.alertas.slice(0, 4).map((a, i) => (
                <div key={i} className="small row">
                  <span>{a.tipo === 'esquecido' ? '🕒' : a.tipo === 'proporcao' ? '⚖️' : '📉'}</span>
                  <span className="grow">{a.texto}{a.sugestao && <> Sugestão: <Link to={`/exercicios/${a.sugestao.id}`}>{a.sugestao.nome}</Link>.</>}</span>
                </div>
              ))}
            </div>
          </>
        )}
      </div>
    </div>
  );
}
