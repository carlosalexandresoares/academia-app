import { useState, type FormEvent } from 'react';
import { Campo, Segmentado } from '../components/ui';
import { api } from '../lib/api';
import { useAuth, type Usuario } from '../store/auth';

export default function Login() {
  const [modo, setModo] = useState<'entrar' | 'registrar'>('entrar');
  const [email, setEmail] = useState('');
  const [senha, setSenha] = useState('');
  const [nome, setNome] = useState('');
  const [erro, setErro] = useState<string | null>(null);
  const [enviando, setEnviando] = useState(false);
  const entrar = useAuth((s) => s.entrar);

  async function enviar(e: FormEvent) {
    e.preventDefault();
    setErro(null); setEnviando(true);
    try {
      const r = await api<{ token: string; usuario: Usuario }>(`/auth/${modo}`, { body: { email, senha, nome } });
      entrar(r.token, r.usuario);
    } catch (err) {
      setErro((err as Error).message);
    } finally {
      setEnviando(false);
    }
  }

  return (
    <div className="login">
      <div className="card stack">
        <div className="logo"><img src="/icon.svg" alt="" /><h1>Academia</h1></div>
        <p className="muted center small">Treinos, progressão de carga e evolução. Sem IA, sem mensalidade.</p>
        <Segmentado opcoes={[{ valor: 'entrar', rotulo: 'Entrar' }, { valor: 'registrar', rotulo: 'Criar conta' }]} valor={modo} onChange={(v) => { setModo(v); setErro(null); }} />
        <form className="stack" onSubmit={enviar}>
          {modo === 'registrar' && (
            <Campo rotulo="Nome"><input value={nome} onChange={(e) => setNome(e.target.value)} autoComplete="name" /></Campo>
          )}
          <Campo rotulo="E-mail"><input type="email" required value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="email" /></Campo>
          <Campo rotulo="Senha">
            <input type="password" required minLength={6} value={senha} onChange={(e) => setSenha(e.target.value)} autoComplete={modo === 'entrar' ? 'current-password' : 'new-password'} />
          </Campo>
          {erro && <p className="small" style={{ color: 'var(--danger)' }}>{erro}</p>}
          <button className="btn primario grande" disabled={enviando}>{enviando ? 'Aguarde…' : modo === 'entrar' ? 'Entrar' : 'Criar conta'}</button>
        </form>
      </div>
    </div>
  );
}
