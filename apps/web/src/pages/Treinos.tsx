import { formatarData, type Ficha } from '@academia/core';
import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Modal, Pagina, Vazio, toast } from '../components/ui';
import { uuid } from '../lib/api';
import { useBanco } from '../lib/hooks';
import { mover, useArrastar } from '../lib/ordenar';
import { useDados, type Mudanca } from '../store/dados';

export default function Treinos() {
  const banco = useBanco();
  const { put, lote } = useDados.getState();
  const nav = useNavigate();
  const [menu, setMenu] = useState<Ficha | null>(null);
  const [verArquivadas, setVerArquivadas] = useState(false);

  const fichas = banco.fichas.filter((f) => !f.deleted && f.ativa).sort((a, b) => a.ordem - b.ordem);
  const arquivadas = banco.fichas.filter((f) => !f.deleted && !f.ativa);
  const contar = (id: string) => banco.ficha_exercicios.filter((x) => x.ficha_id === id && !x.deleted).length;
  const sessoes = banco.sessoes.filter((s) => s.fim && !s.deleted).sort((a, b) => b.inicio.localeCompare(a.inicio)).slice(0, 15);
  const nomeFicha = (id: string | null) => banco.fichas.find((f) => f.id === id)?.nome ?? 'Treino livre';

  const reordenar = (de: number, para: number) => {
    lote(mover(fichas, de, para).map((f, i) => ({ tabela: 'fichas', op: 'put', linha: { ...f, ordem: i } }) as Mudanca));
  };
  const arrastar = useArrastar(reordenar);

  function nova() {
    const letra = String.fromCharCode(65 + (fichas.length % 26));
    const f: Ficha = { id: uuid(), nome: `Treino ${letra}`, ordem: fichas.length, ativa: true };
    put('fichas', f);
    nav(`/treinos/${f.id}`);
  }

  function duplicar(f: Ficha) {
    const id = uuid();
    const itens = banco.ficha_exercicios.filter((x) => x.ficha_id === f.id && !x.deleted);
    lote([
      { tabela: 'fichas', op: 'put', linha: { ...f, id, nome: `${f.nome} (cópia)`, ordem: fichas.length, ativa: true } },
      ...itens.map((x) => ({ tabela: 'ficha_exercicios', op: 'put', linha: { ...x, id: uuid(), ficha_id: id } }) as Mudanca),
    ]);
    setMenu(null);
    toast('Ficha duplicada');
  }

  function renomear(f: Ficha) {
    const nome = prompt('Novo nome da ficha', f.nome);
    if (nome?.trim()) put('fichas', { ...f, nome: nome.trim() });
    setMenu(null);
  }

  function excluir(f: Ficha) {
    if (!confirm(`Excluir a ficha "${f.nome}"? O histórico de treinos continua salvo.`)) return;
    const itens = banco.ficha_exercicios.filter((x) => x.ficha_id === f.id && !x.deleted);
    lote([{ tabela: 'fichas', op: 'del', id: f.id }, ...itens.map((x) => ({ tabela: 'ficha_exercicios', op: 'del', id: x.id }) as Mudanca)]);
    setMenu(null);
  }

  return (
    <Pagina titulo="Treinos" acoes={<button className="btn primario pequeno" onClick={nova}>＋ Nova ficha</button>}>
      <div className="stack">
        <Link to="/gerador" className="card card-link destaque">
          <div className="row">
            <span style={{ fontSize: '1.6rem' }}>🧭</span>
            <div className="grow">
              <h3>Gerar treino pelo questionário</h3>
              <p className="small muted">6 perguntas e o app monta as fichas completas.</p>
            </div>
            <span>›</span>
          </div>
        </Link>

        {fichas.length ? (
          <div className="lista">
            {fichas.map((f, i) => {
              const p = arrastar(i);
              return (
                <div key={f.id} {...p} className={`item ${p.className}`}>
                  <span className="puxador" aria-hidden>⋮⋮</span>
                  <Link to={`/treinos/${f.id}`} className="grow" style={{ color: 'inherit' }}>
                    <div className="bold">{f.nome}</div>
                    <div className="small muted">{contar(f.id)} exercício(s)</div>
                  </Link>
                  <div className="row" style={{ gap: 2 }}>
                    <button className="btn-icone" aria-label="Subir" disabled={i === 0} onClick={() => reordenar(i, i - 1)}>↑</button>
                    <button className="btn-icone" aria-label="Descer" disabled={i === fichas.length - 1} onClick={() => reordenar(i, i + 1)}>↓</button>
                    <button className="btn-icone" aria-label="Mais opções" onClick={() => setMenu(f)}>⋯</button>
                  </div>
                  <button className="btn primario pequeno" disabled={!contar(f.id)} onClick={() => nav(`/treino/${f.id}`)}>Iniciar</button>
                </div>
              );
            })}
          </div>
        ) : (
          <div className="card"><Vazio icone="📋">Nenhuma ficha ainda. Crie uma ou use o gerador de treino.</Vazio></div>
        )}

        <div className="row-wrap">
          <Link to="/exercicios" className="btn contorno">📚 Biblioteca de exercícios</Link>
          <button className="btn contorno" onClick={() => nav('/treino/livre')}>⚡ Treino livre</button>
          {arquivadas.length > 0 && <button className="btn fantasma" onClick={() => setVerArquivadas(!verArquivadas)}>{verArquivadas ? 'Ocultar' : 'Ver'} arquivadas ({arquivadas.length})</button>}
        </div>

        {verArquivadas && (
          <div className="lista">
            {arquivadas.map((f) => (
              <div key={f.id} className="item">
                <div className="grow muted">{f.nome}</div>
                <button className="btn pequeno" onClick={() => put('fichas', { ...f, ativa: true, ordem: fichas.length })}>Restaurar</button>
                <button className="btn pequeno perigo" onClick={() => excluir(f)}>Excluir</button>
              </div>
            ))}
          </div>
        )}

        <div className="secao-titulo"><h2>Histórico</h2></div>
        {sessoes.length ? (
          <div className="lista">
            {sessoes.map((s) => (
              <Link key={s.id} to={`/sessao/${s.id}`} className="item">
                <div className="grow">
                  <div className="bold">{nomeFicha(s.ficha_id)}</div>
                  <div className="small muted">{formatarData(s.inicio, "EEE, dd/MM 'às' HH:mm")}{s.fase === 'deload' ? ' · deload' : ''}</div>
                </div>
                <span className="muted">›</span>
              </Link>
            ))}
          </div>
        ) : <p className="muted small">Os treinos concluídos aparecem aqui.</p>}
      </div>

      <Modal aberto={!!menu} onFechar={() => setMenu(null)} titulo={menu?.nome ?? ''}>
        {menu && (
          <div className="stack">
            <button className="btn bloco" onClick={() => renomear(menu)}>Renomear</button>
            <button className="btn bloco" onClick={() => duplicar(menu)}>Duplicar</button>
            <button className="btn bloco" onClick={() => { put('fichas', { ...menu, ativa: false }); setMenu(null); }}>Arquivar</button>
            <button className="btn bloco perigo" onClick={() => excluir(menu)}>Excluir</button>
          </div>
        )}
      </Modal>
    </Pagina>
  );
}
