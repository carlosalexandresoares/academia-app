import { useEffect, type ReactNode } from 'react';
import { useNavigate } from 'react-router-dom';
import { create } from 'zustand';

export function Pagina({ titulo, voltar, acoes, children }: { titulo: ReactNode; voltar?: boolean | string; acoes?: ReactNode; children: ReactNode }) {
  const nav = useNavigate();
  return (
    <div className="container">
      <header className="topo">
        {voltar && (
          <button className="voltar" aria-label="Voltar" onClick={() => (typeof voltar === 'string' ? nav(voltar) : nav(-1))}>‹</button>
        )}
        <h1>{titulo}</h1>
        {acoes}
      </header>
      {children}
    </div>
  );
}

export function Modal({ aberto, onFechar, titulo, children }: { aberto: boolean; onFechar: () => void; titulo: ReactNode; children: ReactNode }) {
  useEffect(() => {
    if (!aberto) return;
    const esc = (e: KeyboardEvent) => e.key === 'Escape' && onFechar();
    window.addEventListener('keydown', esc);
    document.body.style.overflow = 'hidden';
    return () => { window.removeEventListener('keydown', esc); document.body.style.overflow = ''; };
  }, [aberto, onFechar]);
  if (!aberto) return null;
  return (
    <div className="modal-fundo" onClick={onFechar}>
      <div className="modal" role="dialog" aria-modal="true" onClick={(e) => e.stopPropagation()}>
        <div className="modal-topo">
          <h2>{titulo}</h2>
          <button className="btn-icone" aria-label="Fechar" onClick={onFechar}>✕</button>
        </div>
        {children}
      </div>
    </div>
  );
}

export function Segmentado<T extends string | number>({ opcoes, valor, onChange }: { opcoes: { valor: T; rotulo: ReactNode }[]; valor: T; onChange: (v: T) => void }) {
  return (
    <div className="seg" role="tablist">
      {opcoes.map((o) => (
        <button key={String(o.valor)} role="tab" aria-selected={o.valor === valor} className={o.valor === valor ? 'ativo' : ''} onClick={() => onChange(o.valor)}>
          {o.rotulo}
        </button>
      ))}
    </div>
  );
}

export function Stepper({ valor, onChange, passo = 1, min = 0, unidade, rotulo }: { valor: number; onChange: (v: number) => void; passo?: number; min?: number; unidade?: string; rotulo?: string }) {
  const arred = (n: number) => Math.round(n * 100) / 100;
  return (
    <div className="stepper">
      <button type="button" aria-label={`Diminuir ${rotulo ?? ''}`} onClick={() => onChange(Math.max(min, arred(valor - passo)))}>−</button>
      <input
        type="number" inputMode="decimal" aria-label={rotulo} value={Number.isFinite(valor) ? valor : ''}
        onChange={(e) => onChange(e.target.value === '' ? 0 : Number(e.target.value.replace(',', '.')))}
        onFocus={(e) => e.target.select()}
      />
      {unidade && <span className="un">{unidade}</span>}
      <button type="button" aria-label={`Aumentar ${rotulo ?? ''}`} onClick={() => onChange(arred(valor + passo))}>+</button>
    </div>
  );
}

export function Campo({ rotulo, children }: { rotulo: ReactNode; children: ReactNode }) {
  return <label className="campo">{rotulo}{children}</label>;
}

export function NumeroInput({ valor, onChange, ...p }: { valor: number | null | undefined; onChange: (v: number | null) => void } & Omit<React.InputHTMLAttributes<HTMLInputElement>, 'value' | 'onChange'>) {
  return (
    <input
      type="number" inputMode="decimal" {...p} value={valor ?? ''}
      onChange={(e) => onChange(e.target.value === '' ? null : Number(e.target.value.replace(',', '.')))}
    />
  );
}

export function Vazio({ icone, children }: { icone?: string; children: ReactNode }) {
  return <div className="vazio">{icone && <div className="icone">{icone}</div>}{children}</div>;
}

export function Progresso({ valor }: { valor: number }) {
  return <div className="progresso"><div style={{ width: `${Math.max(0, Math.min(1, valor)) * 100}%` }} /></div>;
}

/* ---------- Toasts ---------- */
interface Toast { id: number; texto: string; tipo?: 'recorde' }
const useToasts = create<{ lista: Toast[]; add(t: Omit<Toast, 'id'>): void }>((set) => ({
  lista: [],
  add: (t) => {
    const id = Date.now() + Math.random();
    set((s) => ({ lista: [...s.lista, { ...t, id }] }));
    setTimeout(() => set((s) => ({ lista: s.lista.filter((x) => x.id !== id) })), t.tipo === 'recorde' ? 4000 : 2600);
  },
}));
export const toast = (texto: string, tipo?: 'recorde') => useToasts.getState().add({ texto, tipo });
export function Toasts() {
  const lista = useToasts((s) => s.lista);
  return <div className="toasts" aria-live="polite">{lista.map((t) => <div key={t.id} className={`toast ${t.tipo ?? ''}`}>{t.texto}</div>)}</div>;
}

/* ---------- Ícones ---------- */
const svg = (d: ReactNode) => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>{d}</svg>
);
export const Icone = {
  inicio: svg(<><path d="M3 10.5 12 3l9 7.5" /><path d="M5 9.5V21h14V9.5" /></>),
  treinos: svg(<><rect x="2" y="9" width="3" height="6" rx="1" /><rect x="19" y="9" width="3" height="6" rx="1" /><rect x="5" y="7" width="3" height="10" rx="1" /><rect x="16" y="7" width="3" height="10" rx="1" /><path d="M8 12h8" /></>),
  evolucao: svg(<><path d="M3 20h18" /><path d="m4 16 5-5 4 3 7-8" /><path d="M15 6h5v5" /></>),
  corpo: svg(<><circle cx="12" cy="4.5" r="2.5" /><path d="M5 9h14" /><path d="M12 9v6" /><path d="m9 22 3-7 3 7" /></>),
  perfil: svg(<><circle cx="12" cy="8" r="4" /><path d="M4 21c1.5-4 4.5-6 8-6s6.5 2 8 6" /></>),
};
