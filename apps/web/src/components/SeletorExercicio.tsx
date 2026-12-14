import { GRUPOS, NOMES_EQUIPAMENTO, NOMES_GRUPO, type Exercicio, type Grupo } from '@academia/core';
import { useMemo, useState } from 'react';
import { useExercicios } from '../lib/hooks';
import { Modal } from './ui';

const norm = (s: string) => s.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');

export function filtrarExercicios(lista: Exercicio[], busca: string, grupo: Grupo | '') {
  const b = norm(busca.trim());
  return lista.filter((e) => (!grupo || e.grupo === grupo) && (!b || norm(`${e.nome} ${NOMES_GRUPO[e.grupo]} ${NOMES_EQUIPAMENTO[e.equipamento]}`).includes(b)));
}

export function SeletorExercicio({ aberto, onFechar, onEscolher, excluir = [] }: { aberto: boolean; onFechar: () => void; onEscolher: (e: Exercicio) => void; excluir?: string[] }) {
  const todos = useExercicios();
  const [busca, setBusca] = useState('');
  const [grupo, setGrupo] = useState<Grupo | ''>('');
  const lista = useMemo(() => filtrarExercicios(todos, busca, grupo).filter((e) => !excluir.includes(e.id)), [todos, busca, grupo, excluir]);
  return (
    <Modal aberto={aberto} onFechar={onFechar} titulo="Escolher exercício">
      <div className="stack">
        <input placeholder="Buscar exercício…" value={busca} onChange={(e) => setBusca(e.target.value)} autoFocus />
        <div className="row-wrap">
          <button className={`chip ${grupo === '' ? 'ativo' : ''}`} onClick={() => setGrupo('')}>Todos</button>
          {GRUPOS.map((g) => <button key={g} className={`chip ${grupo === g ? 'ativo' : ''}`} onClick={() => setGrupo(g)}>{NOMES_GRUPO[g]}</button>)}
        </div>
        <div className="lista">
          {lista.map((e) => (
            <button key={e.id} className="item" onClick={() => onEscolher(e)}>
              <div className="grow">
                <div className="bold">{e.nome}</div>
                <div className="small muted">{NOMES_GRUPO[e.grupo]} · {NOMES_EQUIPAMENTO[e.equipamento]}{e.personalizado ? ' · personalizado' : ''}</div>
              </div>
              <span className="muted">＋</span>
            </button>
          ))}
          {!lista.length && <div className="vazio">Nenhum exercício encontrado.</div>}
        </div>
      </div>
    </Modal>
  );
}
