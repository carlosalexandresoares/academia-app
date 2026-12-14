import { ANILHAS_PADRAO, anilhasPorLado, gerarAquecimento } from '@academia/core';
import { useState } from 'react';
import { Campo, NumeroInput, Pagina } from '../components/ui';
import { useConfig } from '../lib/hooks';
import { fmtKg } from '../lib/treino';
import { salvarConfig } from '../store/dados';

const CORES: Record<number, string> = { 25: '#dc2626', 20: '#2563eb', 15: '#ca8a04', 10: '#16a34a', 5: '#525252', 2.5: '#7c3aed', 1.25: '#78716c' };

export default function Ferramentas() {
  const barraCfg = Number(useConfig('barra_kg', '20'));
  const disp = useConfig('anilhas', ANILHAS_PADRAO.join(',')).split(',').map(Number).filter(Boolean);
  const [total, setTotal] = useState<number | null>(100);
  const [barra, setBarra] = useState<number | null>(barraCfg);
  const r = anilhasPorLado(total ?? 0, barra ?? 20, disp);
  const aq = gerarAquecimento(total ?? 0, barra ?? 20);
  const alternar = (p: number) => salvarConfig('anilhas', (disp.includes(p) ? disp.filter((x) => x !== p) : [...disp, p]).sort((a, b) => b - a).join(','));

  return (
    <Pagina titulo="Calculadora de anilhas" voltar>
      <div className="stack">
        <div className="card stack">
          <div className="grid-2">
            <Campo rotulo="Carga total (kg)"><NumeroInput valor={total} step="2.5" onChange={setTotal} /></Campo>
            <Campo rotulo="Barra (kg)"><NumeroInput valor={barra} onChange={setBarra} /></Campo>
          </div>
          <div className="anilhas-barra" aria-label="Desenho de um lado da barra">
            <div className="eixo" />
            {r.lado.map((p, i) => <div key={i} className="anilha" style={{ background: CORES[p] ?? '#444', height: 30 + p * 2.4, width: p >= 10 ? 20 : 14 }}>{fmtKg(p)}</div>)}
            <div className="eixo" style={{ width: 16 }} />
          </div>
          <p className="center"><b>Cada lado:</b> {r.lado.length ? r.lado.map(fmtKg).join(' + ') + ' kg' : 'nenhuma anilha'}</p>
          {r.falta > 0 && <p className="center small" style={{ color: 'var(--warn)' }}>Faltam {fmtKg(r.falta)} kg para fechar com as anilhas disponíveis.</p>}
        </div>
        <div className="card stack-sm">
          <h3>Anilhas disponíveis na sua academia</h3>
          <div className="row-wrap">{ANILHAS_PADRAO.map((p) => <button key={p} className={`chip ${disp.includes(p) ? 'ativo' : ''}`} onClick={() => alternar(p)}>{fmtKg(p)} kg</button>)}</div>
        </div>
        {aq.length > 0 && (
          <div className="card stack-sm">
            <h3>Aquecimento para {fmtKg(total ?? 0)} kg</h3>
            {aq.map((a) => <div key={a.pct} className="row small"><span className="grow">{a.pct}% × {a.reps}</span><b>{fmtKg(a.carga)} kg</b><span className="muted">({anilhasPorLado(a.carga, barra ?? 20, disp).lado.map(fmtKg).join('+') || 'só a barra'})</span></div>)}
          </div>
        )}
      </div>
    </Pagina>
  );
}
