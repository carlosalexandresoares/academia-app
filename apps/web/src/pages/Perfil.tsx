import {
  cicloAtual, DESCRICAO_FASE, diaISO, faseDoCiclo, formatarData, inicioParaDeloadAgora, inicioSemana, NOMES_ARTICULACAO,
  NOMES_EQUIPAMENTO, NOMES_NIVEL, NOMES_OBJETIVO, type Articulacao, type Equipamento, type Nivel, type Objetivo, type Perfil as TPerfil,
} from '@academia/core';
import { useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { Campo, Modal, NumeroInput, Pagina, Segmentado, toast } from '../components/ui';
import { api, uuid } from '../lib/api';
import { useBanco, useConfig, useCtx, usePerfil } from '../lib/hooks';
import { compartilharArquivo } from '../lib/imagem';
import { useAuth } from '../store/auth';
import { salvarConfig, useDados } from '../store/dados';
import { useTreino } from '../store/treino';

export default function Perfil() {
  const perfil = usePerfil();
  const banco = useBanco();
  const ctx = useCtx();
  const usuario = useAuth((s) => s.usuario);
  const { pendentes, online, sincronizando } = useDados();
  const [p, setP] = useState<TPerfil>(perfil ?? { id: 'perfil', nome: usuario?.nome ?? '', dias_semana: 3, minutos_treino: 60, nivel: 'iniciante', objetivo: 'hipertrofia', equipamentos: [], limitacoes: [] });
  const tema = useConfig('tema', 'sistema');
  const aquec = useConfig('aquecimento', '1');
  const barra = useConfig('barra_kg', '20');
  const alternar = useConfig('alternar_blocos', '0');
  const ultimoBackup = useConfig('ultimo_backup', '');
  const [senhaAberta, setSenhaAberta] = useState(false);
  const arquivoRef = useRef<HTMLInputElement>(null);
  const alt = <T,>(l: T[] | null | undefined, x: T) => ((l ?? []).includes(x) ? (l ?? []).filter((y) => y !== x) : [...(l ?? []), x]);

  const ciclo = cicloAtual(banco.ciclos);
  const fase = ciclo ? faseDoCiclo(ciclo) : null;

  function salvarPerfil() {
    useDados.getState().put('perfil', p);
    toast('Perfil salvo');
  }

  async function exportarBackup() {
    try {
      await useDados.getState().sincronizar();
      const b = await api('/backup');
      await compartilharArquivo(`academia-backup-${diaISO()}.json`, JSON.stringify(b), 'application/json');
      salvarConfig('ultimo_backup', diaISO());
    } catch (e) { toast((e as Error).message); }
  }

  async function importarBackup(arq?: File) {
    if (!arq) return;
    try {
      const b = JSON.parse(await arq.text());
      if (b?.app !== 'academia') throw new Error('Este arquivo não é um backup do app.');
      const substituir = confirm('Substituir TODOS os dados atuais pelos do backup?\n\nOK = substituir · Cancelar = mesclar (mantém os atuais e acrescenta/atualiza os do backup)');
      await useDados.getState().sincronizar();
      const r = await api<{ linhas: number }>('/backup', { body: { ...b, modo: substituir ? 'substituir' : 'mesclar' } });
      useTreino.getState().encerrar();
      await useDados.getState().carregar();
      toast(`Backup importado: ${r.linhas} registros`);
    } catch (e) { toast((e as Error).message || 'Arquivo inválido'); }
    if (arquivoRef.current) arquivoRef.current.value = '';
  }

  function exportarCSV() {
    const ses = new Map(banco.sessoes.map((s) => [s.id, s]));
    const fichas = new Map(banco.fichas.map((f) => [f.id, f.nome]));
    const esc = (v: unknown) => { const s = String(v ?? ''); return /[;"\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s; };
    const linhas = [['data', 'ficha', 'exercicio', 'serie', 'tipo', 'carga_kg', 'reps', 'rir'].join(';')];
    const series = banco.series.filter((s) => !s.deleted && ses.get(s.sessao_id)?.fim).sort((a, b) => a.feita_em.localeCompare(b.feita_em));
    for (const s of series) {
      const sessao = ses.get(s.sessao_id)!;
      linhas.push([sessao.inicio.replace('T', ' '), fichas.get(sessao.ficha_id ?? '') ?? 'Treino livre', ctx.exercicios[s.exercicio_id]?.nome ?? s.exercicio_id, s.numero, s.tipo, String(s.carga_kg).replace('.', ','), s.reps, s.rir ?? ''].map(esc).join(';'));
    }
    void compartilharArquivo(`academia-series-${diaISO()}.csv`, '﻿' + linhas.join('\n'), 'text/csv');
  }

  async function excluirConta() {
    const senha = prompt('Isso apaga sua conta e TODOS os dados, sem volta. Digite sua senha para confirmar:');
    if (!senha) return;
    try {
      await api('/auth/conta', { method: 'DELETE', body: { senha } });
      useTreino.getState().encerrar();
      useAuth.getState().sair();
    } catch (e) { toast((e as Error).message); }
  }

  return (
    <Pagina titulo="Perfil">
      <div className="stack">
        <div className="card small row">
          <div className="grow">
            <div className="bold">{usuario?.email}</div>
            <div className="muted">{!online ? '⚠️ Offline — os dados ficam salvos no aparelho e são enviados quando a conexão voltar.' : pendentes.length ? `${pendentes.length} alteração(ões) a enviar` : '✓ Tudo sincronizado'}</div>
          </div>
          {pendentes.length > 0 && <button className="btn pequeno" disabled={sincronizando} onClick={() => void useDados.getState().sincronizar()}>Enviar</button>}
        </div>

        <div className="secao-titulo"><h2>Seus dados</h2></div>
        <div className="card stack">
          <Campo rotulo="Nome"><input value={p.nome ?? ''} onChange={(e) => setP({ ...p, nome: e.target.value })} /></Campo>
          <div className="grid-2">
            <Campo rotulo="Nascimento"><input type="date" value={p.nascimento ?? ''} onChange={(e) => setP({ ...p, nascimento: e.target.value || null })} /></Campo>
            <Campo rotulo="Sexo"><select value={p.sexo ?? ''} onChange={(e) => setP({ ...p, sexo: e.target.value || null })}><option value="">—</option><option value="f">Feminino</option><option value="m">Masculino</option><option value="o">Outro</option></select></Campo>
            <Campo rotulo="Altura (cm)"><NumeroInput valor={p.altura_cm} onChange={(v) => setP({ ...p, altura_cm: v })} /></Campo>
            <Campo rotulo="Objetivo"><select value={p.objetivo ?? 'hipertrofia'} onChange={(e) => setP({ ...p, objetivo: e.target.value as Objetivo })}>{Object.entries(NOMES_OBJETIVO).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></Campo>
            <Campo rotulo="Nível"><select value={p.nivel ?? 'iniciante'} onChange={(e) => setP({ ...p, nivel: e.target.value as Nivel })}>{Object.entries(NOMES_NIVEL).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></Campo>
            <Campo rotulo="Meta: treinos/semana"><NumeroInput valor={p.dias_semana} min={1} max={7} onChange={(v) => setP({ ...p, dias_semana: v })} /></Campo>
            <Campo rotulo="Minutos por treino"><NumeroInput valor={p.minutos_treino} onChange={(v) => setP({ ...p, minutos_treino: v })} /></Campo>
            <Campo rotulo="Meta de peso (kg)"><NumeroInput valor={p.meta_peso_kg} step="0.1" onChange={(v) => setP({ ...p, meta_peso_kg: v })} /></Campo>
            <Campo rotulo="Data da meta"><input type="date" value={p.meta_peso_data ?? ''} onChange={(e) => setP({ ...p, meta_peso_data: e.target.value || null })} /></Campo>
            <Campo rotulo="Água (ml por kg)"><NumeroInput valor={p.agua_ml_kg} placeholder="35" onChange={(v) => setP({ ...p, agua_ml_kg: v })} /></Campo>
            <Campo rotulo="Proteína (g por kg)"><NumeroInput valor={p.proteina_g_kg} step="0.1" placeholder="1,8" onChange={(v) => setP({ ...p, proteina_g_kg: v })} /></Campo>
          </div>
          <Campo rotulo="Equipamentos disponíveis">
            <div className="row-wrap">{(Object.keys(NOMES_EQUIPAMENTO) as Equipamento[]).filter((e) => e !== 'peso_corporal').map((e) => <button key={e} className={`chip ${p.equipamentos?.includes(e) ? 'ativo' : ''}`} onClick={() => setP({ ...p, equipamentos: alt(p.equipamentos, e) })}>{NOMES_EQUIPAMENTO[e]}</button>)}</div>
          </Campo>
          <Campo rotulo="Limitações">
            <div className="row-wrap">{(Object.keys(NOMES_ARTICULACAO) as Articulacao[]).map((a) => <button key={a} className={`chip ${p.limitacoes?.includes(a) ? 'ativo' : ''}`} onClick={() => setP({ ...p, limitacoes: alt(p.limitacoes, a) })}>{NOMES_ARTICULACAO[a]}</button>)}</div>
          </Campo>
          <button className="btn primario" onClick={salvarPerfil}>Salvar perfil</button>
        </div>

        <div className="secao-titulo"><h2>Ciclo de treino</h2></div>
        <div className="card stack small">
          {ciclo && fase && !fase.terminou ? (
            <p>Semana {fase.semana} de {ciclo.semanas}: <b>{DESCRICAO_FASE[fase.fase].nome}</b> ({ciclo.bloco === 'forca' ? 'bloco de força' : 'bloco de hipertrofia'}), iniciado em {formatarData(ciclo.inicio)}.</p>
          ) : <p className="muted">Um novo ciclo de 4 semanas (base, acúmulo, pico, deload) começa no próximo treino.</p>}
          <div className="row-wrap">
            <button className="btn pequeno" onClick={() => { useDados.getState().put('ciclos', { id: uuid(), inicio: inicioSemana(new Date()), semanas: 4, bloco: ciclo?.bloco ?? 'hipertrofia' }); toast('Novo ciclo iniciado'); }}>Começar novo ciclo</button>
            <button className="btn pequeno" onClick={() => { useDados.getState().put('ciclos', { id: ciclo?.id ?? uuid(), inicio: inicioParaDeloadAgora(), semanas: 4, bloco: ciclo?.bloco ?? 'hipertrofia' }); toast('Esta semana agora é de deload'); }}>Deload nesta semana</button>
          </div>
          <label className="row"><input type="checkbox" checked={alternar === '1'} onChange={(e) => salvarConfig('alternar_blocos', e.target.checked ? '1' : '0')} /> Alternar blocos de hipertrofia (6–12) e força (3–6) a cada ciclo — para intermediários e avançados</label>
        </div>

        <div className="secao-titulo"><h2>Preferências</h2></div>
        <div className="card stack">
          <Campo rotulo="Tema"><Segmentado opcoes={[{ valor: 'sistema', rotulo: 'Sistema' }, { valor: 'claro', rotulo: 'Claro' }, { valor: 'escuro', rotulo: 'Escuro' }]} valor={tema} onChange={(v) => salvarConfig('tema', v)} /></Campo>
          <label className="row small"><input type="checkbox" checked={aquec === '1'} onChange={(e) => salvarConfig('aquecimento', e.target.checked ? '1' : '0')} /> Gerar séries de aquecimento (40% × 10, 60% × 5, 80% × 2) antes do primeiro exercício pesado</label>
          <Campo rotulo="Peso da barra (kg)"><NumeroInput valor={Number(barra)} onChange={(v) => salvarConfig('barra_kg', String(v ?? 20))} /></Campo>
        </div>

        <div className="secao-titulo"><h2>Backup e exportação</h2></div>
        <div className="card stack">
          <p className="small muted">Seus dados ficam no servidor e em cache no aparelho. Mesmo assim, guarde um backup: {ultimoBackup ? `o último foi em ${formatarData(ultimoBackup)}.` : 'você ainda não fez nenhum.'}</p>
          <button className="btn primario" onClick={() => void exportarBackup()}>⬇ Exportar backup (JSON)</button>
          <button className="btn contorno" onClick={() => arquivoRef.current?.click()}>⬆ Importar backup</button>
          <input ref={arquivoRef} type="file" accept="application/json,.json" hidden onChange={(e) => void importarBackup(e.target.files?.[0])} />
          <button className="btn contorno" onClick={exportarCSV}>📄 Exportar séries em CSV (planilha)</button>
        </div>

        <div className="secao-titulo"><h2>Mais</h2></div>
        <div className="lista">
          <Link to="/ajuda" className="item"><span>❓</span><span className="grow">Perguntas frequentes</span><span className="muted">›</span></Link>
          <Link to="/ferramentas" className="item"><span>🧮</span><span className="grow">Calculadora de anilhas</span><span className="muted">›</span></Link>
          <Link to="/exercicios" className="item"><span>📚</span><span className="grow">Biblioteca de exercícios</span><span className="muted">›</span></Link>
          <button className="item" onClick={() => setSenhaAberta(true)}><span>🔑</span><span className="grow">Trocar senha</span><span className="muted">›</span></button>
          <button className="item" onClick={() => { if (!pendentes.length || confirm('Há alterações ainda não enviadas. Sair mesmo assim? Elas ficam salvas neste aparelho.')) useAuth.getState().sair(); }}><span>🚪</span><span className="grow">Sair</span></button>
          <button className="item" onClick={() => void excluirConta()} style={{ color: 'var(--danger)' }}><span>🗑</span><span className="grow">Excluir conta e dados</span></button>
        </div>
      </div>
      <TrocarSenha aberto={senhaAberta} onFechar={() => setSenhaAberta(false)} />
    </Pagina>
  );
}

function TrocarSenha({ aberto, onFechar }: { aberto: boolean; onFechar: () => void }) {
  const [atual, setAtual] = useState('');
  const [nova, setNova] = useState('');
  async function enviar() {
    try { await api('/auth/senha', { body: { atual, nova } }); toast('Senha alterada'); setAtual(''); setNova(''); onFechar(); } catch (e) { toast((e as Error).message); }
  }
  return (
    <Modal aberto={aberto} onFechar={onFechar} titulo="Trocar senha">
      <div className="stack">
        <Campo rotulo="Senha atual"><input type="password" value={atual} onChange={(e) => setAtual(e.target.value)} autoComplete="current-password" /></Campo>
        <Campo rotulo="Nova senha (6+ caracteres)"><input type="password" value={nova} onChange={(e) => setNova(e.target.value)} autoComplete="new-password" /></Campo>
        <button className="btn primario" onClick={() => void enviar()}>Salvar</button>
      </div>
    </Modal>
  );
}
