import { diaISO, formatarData, mediaMovel, preverMeta, type Cardio, type FotoRow } from '@academia/core';
import { useEffect, useMemo, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { GraficoLinha, GraficoPeso } from '../components/Graficos';
import { Campo, Modal, NumeroInput, Pagina, Progresso, Segmentado, toast, Vazio } from '../components/ui';
import { api, uuid } from '../lib/api';
import { useBanco, usePerfil } from '../lib/hooks';
import { comprimirImagem } from '../lib/imagem';
import { fmtKg } from '../lib/treino';
import { useDados } from '../store/dados';

type Aba = 'peso' | 'medidas' | 'fotos' | 'cardio' | 'nutricao';
const MEDIDAS = ['braço', 'peito', 'cintura', 'quadril', 'coxa', 'panturrilha'];

export default function Corpo() {
  const [qs, setQs] = useSearchParams();
  const aba = (qs.get('aba') as Aba) ?? 'peso';
  return (
    <Pagina titulo="Corpo">
      <div className="stack">
        <Segmentado opcoes={[
          { valor: 'peso' as Aba, rotulo: 'Peso' }, { valor: 'medidas' as Aba, rotulo: 'Medidas' }, { valor: 'fotos' as Aba, rotulo: 'Fotos' },
          { valor: 'cardio' as Aba, rotulo: 'Cardio' }, { valor: 'nutricao' as Aba, rotulo: 'Água/Proteína' },
        ]} valor={aba} onChange={(v) => setQs({ aba: v }, { replace: true })} />
        {aba === 'peso' && <Peso />}
        {aba === 'medidas' && <Medidas />}
        {aba === 'fotos' && <Fotos />}
        {aba === 'cardio' && <CardioAba />}
        {aba === 'nutricao' && <Nutricao />}
      </div>
    </Pagina>
  );
}

function Peso() {
  const banco = useBanco();
  const perfil = usePerfil();
  const [peso, setPeso] = useState<number | null>(null);
  const [data, setData] = useState(diaISO());
  const lista = banco.peso_corporal.filter((p) => !p.deleted).sort((a, b) => a.data.localeCompare(b.data));
  const pontos = useMemo(() => mediaMovel(lista.map((p) => ({ data: p.data, valor: p.peso_kg }))), [lista]);
  const meta = perfil?.meta_peso_kg ?? null;
  const ultimo = pontos[pontos.length - 1];
  const imc = ultimo && perfil?.altura_cm ? ultimo.media / (perfil.altura_cm / 100) ** 2 : null;
  const prev = meta && ultimo ? preverMeta(pontos.map((p) => ({ data: p.data, valor: p.media })), meta, { descricao: 'de peso', atual: ultimo.media }) : null;

  function salvar() {
    if (!peso || peso < 20 || peso > 400) return toast('Informe um peso válido');
    const mesmoDia = lista.find((p) => p.data === data);
    useDados.getState().put('peso_corporal', { id: mesmoDia?.id ?? uuid(), data, peso_kg: peso });
    setPeso(null);
    toast('Peso registrado');
  }

  return (
    <>
      <div className="card stack">
        <div className="grid-2">
          <Campo rotulo="Peso (kg)"><NumeroInput valor={peso} step="0.1" placeholder={ultimo ? fmtKg(ultimo.valor) : '80,0'} onChange={setPeso} /></Campo>
          <Campo rotulo="Data"><input type="date" value={data} max={diaISO()} onChange={(e) => setData(e.target.value)} /></Campo>
        </div>
        <button className="btn primario" onClick={salvar}>Registrar peso</button>
      </div>
      {ultimo && (
        <div className="kpis">
          <div className="kpi"><div className="valor">{fmtKg(Math.round(ultimo.media * 10) / 10)}</div><div className="rotulo">média 7 dias (kg)</div></div>
          {imc && <div className="kpi"><div className="valor">{imc.toFixed(1).replace('.', ',')}</div><div className="rotulo">IMC (só referência)</div></div>}
          {meta && <div className="kpi"><div className="valor">{fmtKg(meta)}</div><div className="rotulo">meta{perfil?.meta_peso_data ? ` até ${formatarData(perfil.meta_peso_data, 'dd/MM/yy')}` : ''}</div></div>}
        </div>
      )}
      {pontos.length >= 2 ? <div className="card"><GraficoPeso dados={pontos} meta={meta} /></div> : <p className="small muted">Registre pelo menos 2 pesagens para ver o gráfico. O peso diário oscila 1 a 2 kg; a média móvel mostra a tendência.</p>}
      {prev && <div className="card info small">🎯 {prev.mensagem}</div>}
      {!meta && <p className="tiny muted">Defina uma meta de peso no Perfil para ver a previsão.</p>}
      {lista.length > 0 && (
        <div className="lista">
          {[...lista].reverse().slice(0, 20).map((p) => (
            <div key={p.id} className="item">
              <span className="grow small">{formatarData(p.data, 'EEE, dd/MM/yyyy')}</span>
              <b className="num">{fmtKg(p.peso_kg)} kg</b>
              <button className="btn-icone" aria-label="Apagar" onClick={() => useDados.getState().del('peso_corporal', p.id)}>✕</button>
            </div>
          ))}
        </div>
      )}
    </>
  );
}

function Medidas() {
  const banco = useBanco();
  const [valores, setValores] = useState<Record<string, number | null>>({});
  const [tipo, setTipo] = useState('cintura');
  const lista = banco.medidas.filter((m) => !m.deleted).sort((a, b) => a.data.localeCompare(b.data));
  const ultima = (t: string) => [...lista].reverse().find((m) => m.tipo === t);
  const primeira = (t: string) => lista.find((m) => m.tipo === t);

  function salvar() {
    const hoje = diaISO();
    const ms = Object.entries(valores).filter(([, v]) => v && v > 0).map(([t, v]) => ({ tabela: 'medidas' as const, op: 'put' as const, linha: { id: uuid(), data: hoje, tipo: t, valor_cm: v! } }));
    if (!ms.length) return toast('Preencha pelo menos uma medida');
    useDados.getState().lote(ms);
    setValores({});
    toast('Medidas salvas');
  }

  const serie = lista.filter((m) => m.tipo === tipo).map((m) => ({ data: m.data, valor: m.valor_cm }));
  return (
    <>
      <div className="card stack">
        <p className="small muted">Meça sempre no mesmo horário, com a fita firme sem apertar. Lembrete: uma vez por mês.</p>
        <div className="grid-2">
          {MEDIDAS.map((t) => (
            <Campo key={t} rotulo={`${t[0].toUpperCase()}${t.slice(1)} (cm)`}>
              <NumeroInput valor={valores[t] ?? null} step="0.1" placeholder={ultima(t) ? fmtKg(ultima(t)!.valor_cm) : ''} onChange={(v) => setValores({ ...valores, [t]: v })} />
            </Campo>
          ))}
        </div>
        <button className="btn primario" onClick={salvar}>Salvar medidas de hoje</button>
      </div>
      {lista.length > 0 && (
        <>
          <div className="lista">
            {MEDIDAS.filter((t) => ultima(t)).map((t) => {
              const u = ultima(t)!, p = primeira(t)!;
              const dif = Math.round((u.valor_cm - p.valor_cm) * 10) / 10;
              return (
                <div key={t} className="item">
                  <span className="grow small">{t}</span>
                  <b className="num">{fmtKg(u.valor_cm)} cm</b>
                  {u.id !== p.id && <span className={`chip ${dif === 0 ? '' : ''}`}>{dif > 0 ? '+' : ''}{fmtKg(dif)} desde {formatarData(p.data, 'MM/yy')}</span>}
                </div>
              );
            })}
          </div>
          <div className="card stack">
            <select value={tipo} onChange={(e) => setTipo(e.target.value)}>{MEDIDAS.map((t) => <option key={t}>{t}</option>)}</select>
            {serie.length >= 2 ? <GraficoLinha nome={tipo} unidade="cm" dados={serie} /> : <p className="small muted">Precisa de pelo menos 2 medições de {tipo}.</p>}
          </div>
        </>
      )}
    </>
  );
}

/** Cache das imagens já baixadas (o banco local guarda só os dados da foto). */
const cacheFotos = new Map<string, string>();
function useFoto(f: FotoRow | undefined) {
  const [src, setSrc] = useState<string | null>(f ? (f.dados ?? cacheFotos.get(f.id) ?? null) : null);
  useEffect(() => {
    if (!f) return setSrc(null);
    const local = f.dados ?? cacheFotos.get(f.id);
    if (local) return setSrc(local);
    let vivo = true;
    api<{ dados: string }>(`/fotos/${f.id}`).then((r) => { cacheFotos.set(f.id, r.dados); if (vivo) setSrc(r.dados); }).catch(() => undefined);
    return () => { vivo = false; };
  }, [f]);
  return src;
}

function Miniatura({ f, onClick }: { f: FotoRow; onClick: () => void }) {
  const src = useFoto(f);
  return <button onClick={onClick}>{src && <img src={src} alt={`Foto ${f.pose} de ${f.data}`} loading="lazy" />}<span className="legenda">{formatarData(f.data, 'dd/MM/yy')} · {f.pose}</span></button>;
}

function Fotos() {
  const banco = useBanco();
  const [pose, setPose] = useState('frente');
  const [ver, setVer] = useState<FotoRow | null>(null);
  const [comparar, setComparar] = useState(false);
  const fotos = banco.fotos.filter((f) => !f.deleted).sort((a, b) => b.data.localeCompare(a.data));
  const [aId, setAId] = useState<string>('');
  const [bId, setBId] = useState<string>('');
  const verSrc = useFoto(ver ?? undefined);

  async function adicionar(arq?: File) {
    if (!arq) return;
    try {
      const dados = await comprimirImagem(arq, 1080, 0.8);
      const f: FotoRow = { id: uuid(), data: diaISO(), pose, dados };
      cacheFotos.set(f.id, dados);
      useDados.getState().put('fotos', f);
      toast('Foto salva (privada, não vai para a galeria)');
    } catch { toast('Não foi possível ler a imagem'); }
  }

  return (
    <>
      <div className="card stack">
        <p className="small muted">As fotos ficam só na sua conta, nunca na galeria. Use a mesma luz, distância e pose para comparar.</p>
        <Segmentado opcoes={['frente', 'lado', 'costas'].map((p) => ({ valor: p, rotulo: p }))} valor={pose} onChange={setPose} />
        <label className="btn primario">📷 Tirar / escolher foto<input type="file" accept="image/*" capture="environment" hidden onChange={(e) => { void adicionar(e.target.files?.[0]); e.target.value = ''; }} /></label>
        {fotos.length >= 2 && <button className="btn contorno" onClick={() => { setAId(fotos[fotos.length - 1].id); setBId(fotos[0].id); setComparar(true); }}>⇆ Comparar duas datas</button>}
      </div>
      {fotos.length ? <div className="fotos-grid">{fotos.map((f) => <Miniatura key={f.id} f={f} onClick={() => setVer(f)} />)}</div> : <div className="card"><Vazio icone="📸">Nenhuma foto ainda.</Vazio></div>}

      <Modal aberto={!!ver} onFechar={() => setVer(null)} titulo={ver ? `${formatarData(ver.data)} · ${ver.pose}` : ''}>
        {ver && <div className="stack">{verSrc && <img src={verSrc} alt="" style={{ borderRadius: 12 }} />}<button className="btn perigo" onClick={() => { if (confirm('Apagar esta foto?')) { useDados.getState().del('fotos', ver.id); setVer(null); } }}>Apagar foto</button></div>}
      </Modal>
      <Modal aberto={comparar} onFechar={() => setComparar(false)} titulo="Comparar">
        <div className="stack">
          <div className="grid-2">
            <select value={aId} onChange={(e) => setAId(e.target.value)}>{fotos.map((f) => <option key={f.id} value={f.id}>{formatarData(f.data)} · {f.pose}</option>)}</select>
            <select value={bId} onChange={(e) => setBId(e.target.value)}>{fotos.map((f) => <option key={f.id} value={f.id}>{formatarData(f.data)} · {f.pose}</option>)}</select>
          </div>
          <Deslizante a={fotos.find((f) => f.id === aId)} b={fotos.find((f) => f.id === bId)} />
          <p className="tiny muted center">Arraste para comparar: esquerda = primeira data, direita = segunda.</p>
        </div>
      </Modal>
    </>
  );
}

function Deslizante({ a, b }: { a?: FotoRow; b?: FotoRow }) {
  const sa = useFoto(a), sb = useFoto(b);
  const [pos, setPos] = useState(50);
  const ref = useRef<HTMLDivElement>(null);
  const mover = (x: number) => { const r = ref.current!.getBoundingClientRect(); setPos(Math.max(0, Math.min(100, ((x - r.left) / r.width) * 100))); };
  return (
    <div ref={ref} className="comparar" onPointerDown={(e) => { (e.target as HTMLElement).setPointerCapture(e.pointerId); mover(e.clientX); }} onPointerMove={(e) => e.buttons && mover(e.clientX)}>
      {sb && <img src={sb} alt="Depois" />}
      {sa && <img src={sa} alt="Antes" style={{ clipPath: `inset(0 ${100 - pos}% 0 0)` }} />}
      <div className="divisor" style={{ left: `${pos}%` }} />
    </div>
  );
}

function CardioAba() {
  const banco = useBanco();
  const [c, setC] = useState<Partial<Cardio>>({ tipo: 'esteira', data: diaISO() });
  const lista = banco.cardio.filter((x) => !x.deleted).sort((a, b) => b.data.localeCompare(a.data));
  function salvar() {
    if (!c.duracao_min) return toast('Informe a duração');
    useDados.getState().put('cardio', { id: uuid(), data: c.data ?? diaISO(), tipo: c.tipo ?? 'outro', duracao_min: c.duracao_min, distancia_km: c.distancia_km ?? null, calorias: c.calorias ?? null });
    setC({ tipo: c.tipo, data: diaISO() });
    toast('Cardio registrado');
  }
  const semana = lista.filter((x) => x.data >= diaISO(new Date(Date.now() - 6 * 864e5))).reduce((t, x) => t + x.duracao_min, 0);
  return (
    <>
      <div className="card stack">
        <div className="grid-2">
          <Campo rotulo="Tipo"><select value={c.tipo} onChange={(e) => setC({ ...c, tipo: e.target.value })}>{['esteira', 'bicicleta', 'elíptico', 'escada', 'remo', 'corrida', 'caminhada', 'natação', 'outro'].map((t) => <option key={t}>{t}</option>)}</select></Campo>
          <Campo rotulo="Data"><input type="date" value={c.data} max={diaISO()} onChange={(e) => setC({ ...c, data: e.target.value })} /></Campo>
          <Campo rotulo="Duração (min)"><NumeroInput valor={c.duracao_min} onChange={(v) => setC({ ...c, duracao_min: v ?? undefined })} /></Campo>
          <Campo rotulo="Distância (km)"><NumeroInput valor={c.distancia_km} step="0.1" onChange={(v) => setC({ ...c, distancia_km: v })} /></Campo>
          <Campo rotulo="Calorias (do aparelho)"><NumeroInput valor={c.calorias} onChange={(v) => setC({ ...c, calorias: v })} /></Campo>
        </div>
        <button className="btn primario" onClick={salvar}>Registrar cardio</button>
      </div>
      <p className="small muted">Últimos 7 dias: <b>{Math.round(semana)} min</b> de cardio.</p>
      <div className="lista">
        {lista.slice(0, 20).map((x) => (
          <div key={x.id} className="item">
            <div className="grow"><div className="small bold">{x.tipo}</div><div className="tiny muted">{formatarData(x.data, 'dd/MM/yyyy')}</div></div>
            <span className="small num">{x.duracao_min} min{x.distancia_km ? ` · ${fmtKg(x.distancia_km)} km` : ''}{x.calorias ? ` · ${x.calorias} kcal` : ''}</span>
            <button className="btn-icone" aria-label="Apagar" onClick={() => useDados.getState().del('cardio', x.id)}>✕</button>
          </div>
        ))}
        {!lista.length && <Vazio>Nenhum cardio registrado.</Vazio>}
      </div>
    </>
  );
}

function Nutricao() {
  const banco = useBanco();
  const perfil = usePerfil();
  const hoje = diaISO();
  const reg = banco.diario.find((d) => d.id === hoje && !d.deleted) ?? { id: hoje, agua_ml: 0, proteina_g: 0 };
  const peso = [...banco.peso_corporal].filter((p) => !p.deleted).sort((a, b) => b.data.localeCompare(a.data))[0]?.peso_kg;
  const metaAgua = peso ? Math.round((perfil?.agua_ml_kg ?? 35) * peso) : null;
  const metaProt = peso ? Math.round((perfil?.proteina_g_kg ?? 1.8) * peso) : null;
  const somar = (campo: 'agua_ml' | 'proteina_g', n: number) => useDados.getState().put('diario', { ...reg, [campo]: Math.max(0, reg[campo] + n) });
  return (
    <>
      {!peso && <div className="card alerta small">Registre seu peso para calcular as metas diárias.</div>}
      <div className="card stack">
        <div className="row between"><h3>💧 Água</h3><span className="num bold">{(reg.agua_ml / 1000).toFixed(2).replace('.', ',')} L{metaAgua ? ` / ${(metaAgua / 1000).toFixed(1).replace('.', ',')} L` : ''}</span></div>
        {metaAgua && <Progresso valor={reg.agua_ml / metaAgua} />}
        <div className="row-wrap">{[200, 300, 500].map((n) => <button key={n} className="btn pequeno" onClick={() => somar('agua_ml', n)}>+{n} ml</button>)}<button className="btn pequeno fantasma" onClick={() => somar('agua_ml', -200)}>−200</button></div>
      </div>
      <div className="card stack">
        <div className="row between"><h3>🥩 Proteína</h3><span className="num bold">{reg.proteina_g} g{metaProt ? ` / ${metaProt} g` : ''}</span></div>
        {metaProt && <Progresso valor={reg.proteina_g / metaProt} />}
        <div className="row-wrap">{[10, 20, 30].map((n) => <button key={n} className="btn pequeno" onClick={() => somar('proteina_g', n)}>+{n} g</button>)}<button className="btn pequeno fantasma" onClick={() => somar('proteina_g', -10)}>−10</button></div>
      </div>
      <p className="tiny muted">Referências comuns: cerca de 35 ml de água e 1,6 a 2,2 g de proteína por kg de peso. O ideal é ajustar com um nutricionista. Ajuste as metas no Perfil.</p>
    </>
  );
}
