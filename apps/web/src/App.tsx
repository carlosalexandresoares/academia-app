import { useEffect } from 'react';
import { Link, NavLink, Navigate, Route, Routes, useLocation } from 'react-router-dom';
import { Icone, Toasts } from './components/ui';
import { useTema } from './lib/hooks';
import Ajuda from './pages/Ajuda';
import Biblioteca from './pages/Biblioteca';
import Corpo from './pages/Corpo';
import Evolucao from './pages/Evolucao';
import ExercicioDetalhe from './pages/ExercicioDetalhe';
import ExercicioForm from './pages/ExercicioForm';
import Ferramentas from './pages/Ferramentas';
import FichaEditor from './pages/FichaEditor';
import Gerador from './pages/Gerador';
import Inicio from './pages/Inicio';
import Login from './pages/Login';
import ModoTreino from './pages/ModoTreino';
import Perfil from './pages/Perfil';
import SessaoDetalhe from './pages/SessaoDetalhe';
import Treinos from './pages/Treinos';
import { useAuth } from './store/auth';
import { useDados } from './store/dados';
import { useTreino } from './store/treino';

export default function App() {
  const token = useAuth((s) => s.token);
  const carregar = useDados((s) => s.carregar);
  const resetar = useDados((s) => s.resetar);
  const carregado = useDados((s) => s.carregado);
  const erro = useDados((s) => s.erro);
  useTema();

  useEffect(() => {
    if (token) void carregar();
    else resetar();
  }, [token, carregar, resetar]);

  if (!token) return <><Login /><Toasts /></>;
  if (!carregado) return <div className="login"><p className="muted">Carregando…</p></div>;
  if (erro && !useDados.getState().banco.fichas.length && !useDados.getState().online) {
    return <div className="login"><div className="card stack center"><p>{erro}</p><button className="btn primario" onClick={() => void carregar()}>Tentar de novo</button></div></div>;
  }

  return (
    <div className="app">
      <Routes>
        <Route path="/" element={<Inicio />} />
        <Route path="/treinos" element={<Treinos />} />
        <Route path="/treinos/:id" element={<FichaEditor />} />
        <Route path="/gerador" element={<Gerador />} />
        <Route path="/treino/:fichaId" element={<ModoTreino />} />
        <Route path="/sessao/:id" element={<SessaoDetalhe />} />
        <Route path="/exercicios" element={<Biblioteca />} />
        <Route path="/exercicios/novo" element={<ExercicioForm />} />
        <Route path="/exercicios/:id/editar" element={<ExercicioForm />} />
        <Route path="/exercicios/:id" element={<ExercicioDetalhe />} />
        <Route path="/evolucao" element={<Evolucao />} />
        <Route path="/corpo" element={<Corpo />} />
        <Route path="/perfil" element={<Perfil />} />
        <Route path="/ajuda" element={<Ajuda />} />
        <Route path="/ferramentas" element={<Ferramentas />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
      <BarraAbas />
      <Toasts />
    </div>
  );
}

function BarraAbas() {
  const { pathname } = useLocation();
  const ativo = useTreino((s) => s.ativo);
  if (pathname.startsWith('/treino/')) return null;
  return (
    <>
      {ativo && (
        <div className="banner-treino">
          <Link to={`/treino/${ativo.ficha_id ?? 'livre'}`}>
            <span>●</span><span className="grow">Treino em andamento: {ativo.ficha_nome}</span><span>Voltar ›</span>
          </Link>
        </div>
      )}
      <div className="tabbar">
        <nav>
          <NavLink to="/" end>{Icone.inicio}Início</NavLink>
          <NavLink to="/treinos">{Icone.treinos}Treinos</NavLink>
          <NavLink to="/evolucao">{Icone.evolucao}Evolução</NavLink>
          <NavLink to="/corpo">{Icone.corpo}Corpo</NavLink>
          <NavLink to="/perfil">{Icone.perfil}Perfil</NavLink>
        </nav>
      </div>
    </>
  );
}
