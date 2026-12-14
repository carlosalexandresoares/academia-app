import { formatarData } from '@academia/core';
import type { ReactNode } from 'react';
import {
  Bar, BarChart, CartesianGrid, ComposedChart, Line, ReferenceLine, ResponsiveContainer, Scatter, Tooltip, XAxis, YAxis,
} from 'recharts';

const fmt = (n: number) => (Math.round(n * 10) / 10).toLocaleString('pt-BR');
const dataCurta = (d: string) => formatarData(d, 'dd/MM');

function Dica({ active, payload, label, unidade }: { active?: boolean; payload?: { name: string; value: number; color?: string }[]; label?: string; unidade: string }) {
  if (!active || !payload?.length) return null;
  return (
    <div className="tooltip-grafico">
      <div className="bold">{label ? formatarData(label, 'dd/MM/yyyy') : ''}</div>
      {payload.filter((p) => p.value != null).map((p) => <div key={p.name}>{p.name}: <b>{fmt(p.value)} {unidade}</b></div>)}
    </div>
  );
}

function Legenda({ itens }: { itens: { rotulo: string; marca: ReactNode }[] }) {
  return <div className="row-wrap tiny muted" style={{ gap: 14 }}>{itens.map((i) => <span key={i.rotulo} className="row" style={{ gap: 5 }}>{i.marca}{i.rotulo}</span>)}</div>;
}
const marcaLinha = (cor: string, tracejada = false) => <svg width="18" height="8"><line x1="0" y1="4" x2="18" y2="4" stroke={cor} strokeWidth="2" strokeDasharray={tracejada ? '4 3' : undefined} /></svg>;
const marcaPonto = (cor: string) => <svg width="10" height="10"><circle cx="5" cy="5" r="4" fill={cor} /></svg>;

/** Linha de uma série por data + linha de tendência opcional + meta opcional. */
export function GraficoLinha({ dados, nome, unidade = 'kg', tendencia, meta, onPonto, altura = 230 }: {
  dados: { data: string; valor: number; tendencia?: number | null }[]; nome: string; unidade?: string; tendencia?: boolean; meta?: number | null;
  onPonto?: (i: number) => void; altura?: number;
}) {
  const valores = dados.map((d) => d.valor).concat(meta ? [meta] : []);
  const min = Math.min(...valores), max = Math.max(...valores);
  const pad = Math.max(1, (max - min) * 0.15);
  return (
    <div className="stack-sm">
      {tendencia && <Legenda itens={[{ rotulo: nome, marca: marcaLinha('var(--accent)') }, { rotulo: 'Tendência', marca: marcaLinha('var(--text-2)', true) }]} />}
      <ResponsiveContainer width="100%" height={altura}>
        <ComposedChart data={dados} margin={{ top: 8, right: 8, left: -14, bottom: 0 }}
          onClick={(e) => { const i = (e as { activeTooltipIndex?: number | string } | null)?.activeTooltipIndex; if (onPonto && i != null) onPonto(Number(i)); }}>
          <CartesianGrid vertical={false} strokeDasharray="0" />
          <XAxis dataKey="data" tickFormatter={dataCurta} tickLine={false} axisLine={false} minTickGap={24} />
          <YAxis domain={[Math.floor(min - pad), Math.ceil(max + pad)]} tickLine={false} axisLine={false} width={44} tickFormatter={fmt} />
          <Tooltip content={<Dica unidade={unidade} />} cursor={{ stroke: 'var(--text-2)', strokeWidth: 1 }} />
          {meta != null && <ReferenceLine y={meta} stroke="var(--warn)" strokeDasharray="5 4" label={{ value: `Meta ${fmt(meta)}`, position: 'insideTopRight', fill: 'var(--text-2)', fontSize: 11 }} />}
          {tendencia && <Line dataKey="tendencia" name="Tendência" stroke="var(--text-2)" strokeWidth={2} strokeDasharray="5 4" dot={false} activeDot={false} isAnimationActive={false} />}
          <Line dataKey="valor" name={nome} stroke="var(--accent)" strokeWidth={2} dot={{ r: 4, strokeWidth: 2, stroke: 'var(--surface)', fill: 'var(--accent)' }} activeDot={{ r: 6, stroke: 'var(--surface)', strokeWidth: 2 }} isAnimationActive={false} />
        </ComposedChart>
      </ResponsiveContainer>
    </div>
  );
}

/** Peso do dia em pontos + média móvel de 7 dias em linha. */
export function GraficoPeso({ dados, meta }: { dados: { data: string; valor: number; media: number }[]; meta?: number | null }) {
  const valores = dados.flatMap((d) => [d.valor, d.media]).concat(meta ? [meta] : []);
  const min = Math.min(...valores), max = Math.max(...valores);
  return (
    <div className="stack-sm">
      <Legenda itens={[{ rotulo: 'Peso do dia', marca: marcaPonto('var(--text-2)') }, { rotulo: 'Média móvel 7 dias', marca: marcaLinha('var(--accent)') }]} />
      <ResponsiveContainer width="100%" height={230}>
        <ComposedChart data={dados} margin={{ top: 8, right: 8, left: -14, bottom: 0 }}>
          <CartesianGrid vertical={false} />
          <XAxis dataKey="data" tickFormatter={dataCurta} tickLine={false} axisLine={false} minTickGap={24} />
          <YAxis domain={[Math.floor(min - 1), Math.ceil(max + 1)]} tickLine={false} axisLine={false} width={44} tickFormatter={fmt} />
          <Tooltip content={<Dica unidade="kg" />} cursor={{ stroke: 'var(--text-2)', strokeWidth: 1 }} />
          {meta != null && <ReferenceLine y={meta} stroke="var(--warn)" strokeDasharray="5 4" label={{ value: `Meta ${fmt(meta)}`, position: 'insideTopRight', fill: 'var(--text-2)', fontSize: 11 }} />}
          <Scatter dataKey="valor" name="Peso do dia" fill="var(--text-2)" isAnimationActive={false} />
          <Line dataKey="media" name="Média 7 dias" stroke="var(--accent)" strokeWidth={2} dot={false} isAnimationActive={false} />
        </ComposedChart>
      </ResponsiveContainer>
    </div>
  );
}

/** Barras de uma série (ex.: séries por semana). */
export function GraficoBarras({ dados, nome, unidade = '', faixa }: { dados: { rotulo: string; valor: number }[]; nome: string; unidade?: string; faixa?: [number, number] }) {
  return (
    <ResponsiveContainer width="100%" height={200}>
      <BarChart data={dados} margin={{ top: 8, right: 8, left: -20, bottom: 0 }} barCategoryGap={2}>
        <CartesianGrid vertical={false} />
        <XAxis dataKey="rotulo" tickLine={false} axisLine={false} minTickGap={8} />
        <YAxis tickLine={false} axisLine={false} width={40} allowDecimals={false} />
        <Tooltip cursor={{ fill: 'var(--surface-2)' }} content={({ active, payload, label }) => active && payload?.length ? (
          <div className="tooltip-grafico"><div className="bold">Semana de {label}</div>{nome}: <b>{fmt(Number(payload[0].value))} {unidade}</b></div>
        ) : null} />
        {faixa && <ReferenceLine y={faixa[0]} stroke="var(--text-2)" strokeDasharray="4 4" label={{ value: `mín. ${faixa[0]}`, position: 'insideTopLeft', fill: 'var(--text-2)', fontSize: 10 }} />}
        <Bar dataKey="valor" name={nome} fill="var(--accent)" radius={[4, 4, 0, 0]} maxBarSize={28} isAnimationActive={false} />
      </BarChart>
    </ResponsiveContainer>
  );
}
