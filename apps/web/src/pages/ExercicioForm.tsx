import {
  GRUPOS, NOMES_ARTICULACAO, NOMES_EQUIPAMENTO, NOMES_GRUPO, NOMES_NIVEL, NOMES_PADRAO,
  type Articulacao, type Equipamento, type Exercicio, type Grupo, type Nivel, type Padrao,
} from '@academia/core';
import { useState, type FormEvent } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { Campo, Pagina, toast } from '../components/ui';
import { uuid } from '../lib/api';
import { useBanco } from '../lib/hooks';
import { comprimirImagem } from '../lib/imagem';
import { useDados } from '../store/dados';

export default function ExercicioForm() {
  const { id } = useParams();
  const banco = useBanco();
  const nav = useNavigate();
  const existente = id ? banco.exercicios.find((e) => e.id === id) : undefined;
  const [e, setE] = useState<Exercicio>(existente ?? {
    id: `custom-${uuid()}`, nome: '', grupo: 'peito', secundarios: [], equipamento: 'maquina', padrao: 'isolar_peito',
    composto: false, nivel_min: 'iniciante', articulacoes: [], instrucoes: [], erros_comuns: [], midia: null, personalizado: true,
  });
  const [instr, setInstr] = useState(e.instrucoes.join('\n'));
  const [erros, setErros] = useState(e.erros_comuns.join('\n'));
  const alt = <T,>(l: T[], x: T) => (l.includes(x) ? l.filter((y) => y !== x) : [...l, x]);

  function salvar(ev: FormEvent) {
    ev.preventDefault();
    if (!e.nome.trim()) return;
    const linhas = (s: string) => s.split('\n').map((x) => x.trim()).filter(Boolean);
    useDados.getState().put('exercicios', { ...e, nome: e.nome.trim(), instrucoes: linhas(instr), erros_comuns: linhas(erros), personalizado: true });
    toast('Exercício salvo');
    nav(`/exercicios/${e.id}`, { replace: true });
  }

  async function foto(f?: File) {
    if (!f) return;
    try { setE({ ...e, midia: await comprimirImagem(f, 720, 0.75) }); } catch { toast('Não foi possível ler a imagem'); }
  }

  return (
    <Pagina titulo={existente ? 'Editar exercício' : 'Novo exercício'} voltar>
      <form className="stack" onSubmit={salvar}>
        <Campo rotulo="Nome"><input required value={e.nome} onChange={(x) => setE({ ...e, nome: x.target.value })} /></Campo>
        <div className="grid-2">
          <Campo rotulo="Músculo principal">
            <select value={e.grupo} onChange={(x) => setE({ ...e, grupo: x.target.value as Grupo })}>{GRUPOS.map((g) => <option key={g} value={g}>{NOMES_GRUPO[g]}</option>)}</select>
          </Campo>
          <Campo rotulo="Equipamento">
            <select value={e.equipamento} onChange={(x) => setE({ ...e, equipamento: x.target.value as Equipamento })}>{Object.entries(NOMES_EQUIPAMENTO).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select>
          </Campo>
          <Campo rotulo="Padrão de movimento">
            <select value={e.padrao} onChange={(x) => setE({ ...e, padrao: x.target.value as Padrao })}>{Object.entries(NOMES_PADRAO).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select>
          </Campo>
          <Campo rotulo="Nível mínimo">
            <select value={e.nivel_min} onChange={(x) => setE({ ...e, nivel_min: x.target.value as Nivel })}>{Object.entries(NOMES_NIVEL).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select>
          </Campo>
        </div>
        <label className="row small"><input type="checkbox" checked={e.composto} onChange={(x) => setE({ ...e, composto: x.target.checked })} /> Exercício composto (várias articulações)</label>
        <Campo rotulo="Músculos secundários">
          <div className="row-wrap">{GRUPOS.filter((g) => g !== e.grupo).map((g) => <button type="button" key={g} className={`chip ${e.secundarios.includes(g) ? 'ativo' : ''}`} onClick={() => setE({ ...e, secundarios: alt(e.secundarios, g) })}>{NOMES_GRUPO[g]}</button>)}</div>
        </Campo>
        <Campo rotulo="Articulações exigidas (para filtrar por limitação)">
          <div className="row-wrap">{(Object.keys(NOMES_ARTICULACAO) as Articulacao[]).map((a) => <button type="button" key={a} className={`chip ${e.articulacoes.includes(a) ? 'ativo' : ''}`} onClick={() => setE({ ...e, articulacoes: alt(e.articulacoes, a) })}>{NOMES_ARTICULACAO[a]}</button>)}</div>
        </Campo>
        <Campo rotulo="Passo a passo (um por linha)"><textarea value={instr} onChange={(x) => setInstr(x.target.value)} /></Campo>
        <Campo rotulo="Erros comuns (um por linha)"><textarea value={erros} onChange={(x) => setErros(x.target.value)} /></Campo>
        <Campo rotulo="Demonstração: link de vídeo ou imagem">
          <input placeholder="https://…" value={e.midia?.startsWith('data:') ? '' : e.midia ?? ''} onChange={(x) => setE({ ...e, midia: x.target.value || null })} />
        </Campo>
        <div className="row">
          <label className="btn contorno pequeno">📷 Usar foto<input type="file" accept="image/*" hidden onChange={(x) => void foto(x.target.files?.[0])} /></label>
          {e.midia?.startsWith('data:') && <><img src={e.midia} alt="" style={{ width: 48, height: 48, objectFit: 'cover', borderRadius: 8 }} /><button type="button" className="btn fantasma pequeno" onClick={() => setE({ ...e, midia: null })}>Remover</button></>}
        </div>
        <button className="btn primario grande">Salvar</button>
      </form>
    </Pagina>
  );
}
