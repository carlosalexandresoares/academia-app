import { buscarPerguntas } from '@academia/core';
import { useState } from 'react';
import { Pagina, Vazio } from '../components/ui';
import { useCtx } from '../lib/hooks';

export default function Ajuda() {
  const ctx = useCtx();
  const [busca, setBusca] = useState('');
  const [aberta, setAberta] = useState<string | null>(null);
  const lista = buscarPerguntas(busca);
  return (
    <Pagina titulo="Perguntas frequentes" voltar>
      <div className="stack">
        <input placeholder="Buscar: RIR, descanso, deload…" value={busca} onChange={(e) => setBusca(e.target.value)} />
        <div className="lista">
          {lista.map((p) => {
            const pessoal = aberta === p.id ? p.pessoal?.(ctx) : null;
            return (
              <div key={p.id}>
                <button className="item" onClick={() => setAberta(aberta === p.id ? null : p.id)}>
                  <span className="grow bold">{p.pergunta}</span><span className="muted">{aberta === p.id ? '−' : '+'}</span>
                </button>
                {aberta === p.id && (
                  <div style={{ padding: '0 14px 14px' }} className="stack-sm small">
                    <p>{p.resposta}</p>
                    {pessoal && <p className="motivo">📊 {pessoal}</p>}
                  </div>
                )}
              </div>
            );
          })}
          {!lista.length && <Vazio>Nenhuma pergunta encontrada.</Vazio>}
        </div>
      </div>
    </Pagina>
  );
}
