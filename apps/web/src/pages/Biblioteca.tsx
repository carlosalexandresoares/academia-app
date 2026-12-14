import { GRUPOS, NOMES_EQUIPAMENTO, NOMES_GRUPO, type Equipamento, type Grupo } from '@academia/core';
import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { filtrarExercicios } from '../components/SeletorExercicio';
import { Pagina, Vazio } from '../components/ui';
import { useExercicios } from '../lib/hooks';

export default function Biblioteca() {
  const todos = useExercicios();
  const [busca, setBusca] = useState('');
  const [grupo, setGrupo] = useState<Grupo | ''>('');
  const [equip, setEquip] = useState<Equipamento | ''>('');
  const lista = useMemo(() => filtrarExercicios(todos, busca, grupo).filter((e) => !equip || e.equipamento === equip), [todos, busca, grupo, equip]);

  return (
    <Pagina titulo="Exercícios" voltar acoes={<Link to="/exercicios/novo" className="btn primario pequeno">＋ Novo</Link>}>
      <div className="stack">
        <input placeholder="Buscar…" value={busca} onChange={(e) => setBusca(e.target.value)} />
        <div className="row-wrap">
          <button className={`chip ${grupo === '' ? 'ativo' : ''}`} onClick={() => setGrupo('')}>Todos</button>
          {GRUPOS.map((g) => <button key={g} className={`chip ${grupo === g ? 'ativo' : ''}`} onClick={() => setGrupo(g)}>{NOMES_GRUPO[g]}</button>)}
        </div>
        <select value={equip} onChange={(e) => setEquip(e.target.value as Equipamento | '')}>
          <option value="">Qualquer equipamento</option>
          {Object.entries(NOMES_EQUIPAMENTO).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
        </select>
        <p className="small muted">{lista.length} exercício(s)</p>
        <div className="lista">
          {lista.map((e) => (
            <Link key={e.id} to={`/exercicios/${e.id}`} className="item">
              <div className="grow">
                <div className="bold">{e.nome}</div>
                <div className="small muted">{NOMES_GRUPO[e.grupo]} · {NOMES_EQUIPAMENTO[e.equipamento]}{e.composto ? ' · composto' : ''}{e.personalizado ? ' · seu' : ''}</div>
              </div>
              <span className="muted">›</span>
            </Link>
          ))}
          {!lista.length && <Vazio>Nada encontrado.</Vazio>}
        </div>
      </div>
    </Pagina>
  );
}
