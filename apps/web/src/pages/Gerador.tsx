import {
  gerarPlano, NOMES_ARTICULACAO, NOMES_EQUIPAMENTO, NOMES_NIVEL, NOMES_OBJETIVO,
  type Articulacao, type Equipamento, type Nivel, type Objetivo, type PlanoGerado, type Questionario,
} from '@academia/core';
import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Pagina, toast } from '../components/ui';
import { uuid } from '../lib/api';
import { useBanco, useCtx, usePerfil } from '../lib/hooks';
import { useDados, type Mudanca } from '../store/dados';

const TODOS_EQUIP = Object.keys(NOMES_EQUIPAMENTO).filter((e) => e !== 'peso_corporal') as Equipamento[];

function Opcoes<T extends string | number>({ opcoes, valor, onChange }: { opcoes: { v: T; r: string }[]; valor: T; onChange: (v: T) => void }) {
  return <div className="row-wrap">{opcoes.map((o) => <button key={String(o.v)} className={`chip ${valor === o.v ? 'ativo' : ''}`} onClick={() => onChange(o.v)}>{o.r}</button>)}</div>;
}

export default function Gerador() {
  const perfil = usePerfil();
  const banco = useBanco();
  const ctx = useCtx();
  const nav = useNavigate();
  const [q, setQ] = useState<Questionario>({
    objetivo: perfil?.objetivo ?? 'hipertrofia',
    nivel: perfil?.nivel ?? 'iniciante',
    dias_semana: perfil?.dias_semana ?? 3,
    minutos_treino: perfil?.minutos_treino ?? 60,
    equipamentos: perfil?.equipamentos?.length ? perfil.equipamentos : TODOS_EQUIP,
    limitacoes: perfil?.limitacoes ?? [],
  });
  const [plano, setPlano] = useState<PlanoGerado | null>(null);
  const fichasAtuais = banco.fichas.filter((f) => f.ativa && !f.deleted);
  const [arquivar, setArquivar] = useState(true);
  const custom = useMemo(() => Object.values(ctx.exercicios), [ctx]);

  const alternar = <T,>(lista: T[], x: T) => (lista.includes(x) ? lista.filter((y) => y !== x) : [...lista, x]);

  function criar() {
    if (!plano) return;
    const ms: Mudanca[] = [];
    ms.push({ tabela: 'perfil', op: 'put', linha: { ...(perfil ?? {}), id: perfil?.id ?? 'perfil', ...q } });
    if (arquivar) for (const f of fichasAtuais) ms.push({ tabela: 'fichas', op: 'put', linha: { ...f, ativa: false } });
    const base = arquivar ? 0 : fichasAtuais.length;
    plano.fichas.forEach((f, i) => {
      const id = uuid();
      ms.push({ tabela: 'fichas', op: 'put', linha: { id, nome: f.nome, ordem: base + i, ativa: true } });
      f.itens.forEach((it, j) => ms.push({ tabela: 'ficha_exercicios', op: 'put', linha: { id: uuid(), ficha_id: id, ordem: j, metodo: 'dupla', ...it } }));
    });
    useDados.getState().lote(ms);
    toast('Fichas criadas!');
    nav('/treinos');
  }

  if (plano) {
    return (
      <Pagina titulo="Seu treino" voltar={false} acoes={<button className="btn fantasma pequeno" onClick={() => setPlano(null)}>Refazer</button>}>
        <div className="stack">
          <div className="card info small">
            <b>Divisão: {plano.divisao}</b> · {NOMES_OBJETIVO[q.objetivo]} · {NOMES_NIVEL[q.nivel]}. A primeira semana é de <b>calibragem</b>: em cada exercício, ache uma carga que complete o topo da faixa com 2 repetições sobrando. O app grava essa carga como inicial.
          </div>
          {plano.avisos.map((a) => <div key={a} className="card alerta small">{a}</div>)}
          {plano.fichas.map((f) => (
            <div key={f.nome} className="card">
              <h3>{f.nome}</h3>
              <div className="stack-sm mt">
                {f.itens.map((it) => (
                  <div key={it.exercicio_id} className="row small">
                    <span className="grow">{ctx.exercicios[it.exercicio_id]?.nome}</span>
                    <span className="muted num">{it.series} × {it.reps_min}–{it.reps_max} · {it.descanso_seg}s</span>
                  </div>
                ))}
              </div>
            </div>
          ))}
          {fichasAtuais.length > 0 && (
            <label className="row small"><input type="checkbox" checked={arquivar} onChange={(e) => setArquivar(e.target.checked)} /> Arquivar minhas {fichasAtuais.length} ficha(s) atuais</label>
          )}
          <button className="btn primario grande" onClick={criar}>Criar estas fichas</button>
          <p className="tiny muted center">Depois de criadas, são fichas normais: edite à vontade.</p>
        </div>
      </Pagina>
    );
  }

  return (
    <Pagina titulo="Gerador de treino" voltar>
      <div className="stack">
        <div className="card stack-sm"><h3>1. Objetivo</h3>
          <Opcoes opcoes={(Object.keys(NOMES_OBJETIVO) as Objetivo[]).map((v) => ({ v, r: NOMES_OBJETIVO[v] }))} valor={q.objetivo} onChange={(objetivo) => setQ({ ...q, objetivo })} />
        </div>
        <div className="card stack-sm"><h3>2. Nível</h3>
          <Opcoes opcoes={(Object.keys(NOMES_NIVEL) as Nivel[]).map((v) => ({ v, r: NOMES_NIVEL[v] }))} valor={q.nivel} onChange={(nivel) => setQ({ ...q, nivel })} />
          <p className="tiny muted">Iniciante: menos de 1 ano treinando com regularidade. Avançado: vários anos e progresso lento.</p>
        </div>
        <div className="card stack-sm"><h3>3. Dias por semana</h3>
          <Opcoes opcoes={[2, 3, 4, 5, 6].map((v) => ({ v, r: `${v} dias` }))} valor={q.dias_semana} onChange={(dias_semana) => setQ({ ...q, dias_semana })} />
        </div>
        <div className="card stack-sm"><h3>4. Minutos por treino</h3>
          <Opcoes opcoes={[30, 45, 60, 75, 90].map((v) => ({ v, r: `${v} min` }))} valor={q.minutos_treino} onChange={(minutos_treino) => setQ({ ...q, minutos_treino })} />
        </div>
        <div className="card stack-sm"><h3>5. Equipamentos disponíveis</h3>
          <div className="row-wrap">
            <button className="chip" onClick={() => setQ({ ...q, equipamentos: TODOS_EQUIP })}>Academia completa</button>
            <button className="chip" onClick={() => setQ({ ...q, equipamentos: ['halteres', 'elastico'] })}>Em casa</button>
          </div>
          <div className="row-wrap">
            {TODOS_EQUIP.map((e) => <button key={e} className={`chip ${q.equipamentos.includes(e) ? 'ativo' : ''}`} onClick={() => setQ({ ...q, equipamentos: alternar(q.equipamentos, e) })}>{NOMES_EQUIPAMENTO[e]}</button>)}
          </div>
          <p className="tiny muted">Peso corporal está sempre incluído.</p>
        </div>
        <div className="card stack-sm"><h3>6. Limitações (dor ou lesão)</h3>
          <div className="row-wrap">
            {(Object.keys(NOMES_ARTICULACAO) as Articulacao[]).map((a) => <button key={a} className={`chip ${q.limitacoes.includes(a) ? 'ativo' : ''}`} onClick={() => setQ({ ...q, limitacoes: alternar(q.limitacoes, a) })}>{NOMES_ARTICULACAO[a]}</button>)}
          </div>
          <p className="tiny muted">Exercícios que exigem essas articulações ficam de fora.</p>
        </div>
        <button className="btn primario grande" onClick={() => setPlano(gerarPlano(q, custom))}>Gerar fichas</button>
      </div>
    </Pagina>
  );
}
