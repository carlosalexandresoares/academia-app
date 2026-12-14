import { NOMES_GRUPO, type Grupo } from '@academia/core';
import type { ReactNode } from 'react';

type Forma = { g: Grupo; el: (props: { fill: string }) => ReactNode };

const par = (fn: (lado: 1 | -1) => ReactNode) => <>{fn(-1)}{fn(1)}</>;

/** Formas simplificadas, num boneco de 100 × 220. */
const FRENTE: Forma[] = [
  { g: 'trapezio', el: (p) => <path {...p} d="M41 27 L50 30 L59 27 L64 32 L36 32 Z" /> },
  { g: 'ombros', el: (p) => par((l) => <ellipse key={l} {...p} cx={50 + l * 19} cy={37} rx={7} ry={6.5} />) },
  { g: 'peito', el: (p) => par((l) => <path key={l} {...p} d={`M50 33 L${50 + l * 14} 33 Q${50 + l * 17} 42 ${50 + l * 13} 49 L50 49 Z`} />) },
  { g: 'biceps', el: (p) => par((l) => <ellipse key={l} {...p} cx={50 + l * 23} cy={55} rx={4.3} ry={9} />) },
  { g: 'antebraco', el: (p) => par((l) => <ellipse key={l} {...p} cx={50 + l * 26} cy={78} rx={3.8} ry={10} />) },
  { g: 'abdomen', el: (p) => <rect {...p} x={43} y={51} width={14} height={31} rx={4} /> },
  { g: 'quadriceps', el: (p) => par((l) => <ellipse key={l} {...p} cx={50 + l * 8} cy={112} rx={6.5} ry={20} />) },
  { g: 'panturrilha', el: (p) => par((l) => <ellipse key={l} {...p} cx={50 + l * 8.5} cy={155} rx={4} ry={12} />) },
];

const COSTAS: Forma[] = [
  { g: 'trapezio', el: (p) => <path {...p} d="M50 25 L63 32 L50 52 L37 32 Z" /> },
  { g: 'ombros', el: (p) => par((l) => <ellipse key={l} {...p} cx={50 + l * 19} cy={37} rx={7} ry={6.5} />) },
  { g: 'costas', el: (p) => par((l) => <path key={l} {...p} d={`M${50 + l * 3} 40 L${50 + l * 15} 38 Q${50 + l * 16} 52 ${50 + l * 7} 66 L${50 + l * 3} 62 Z`} />) },
  { g: 'triceps', el: (p) => par((l) => <ellipse key={l} {...p} cx={50 + l * 23} cy={55} rx={4.3} ry={9} />) },
  { g: 'antebraco', el: (p) => par((l) => <ellipse key={l} {...p} cx={50 + l * 26} cy={78} rx={3.8} ry={10} />) },
  { g: 'lombar', el: (p) => <rect {...p} x={44} y={64} width={12} height={15} rx={3} /> },
  { g: 'gluteos', el: (p) => par((l) => <ellipse key={l} {...p} cx={50 + l * 7} cy={90} rx={7.5} ry={8} />) },
  { g: 'posterior', el: (p) => par((l) => <ellipse key={l} {...p} cx={50 + l * 8} cy={117} rx={6.5} ry={17} />) },
  { g: 'panturrilha', el: (p) => par((l) => <ellipse key={l} {...p} cx={50 + l * 8.5} cy={152} rx={5} ry={13} />) },
];

function Silhueta() {
  const c = 'var(--surface-2)';
  return (
    <g fill={c}>
      <circle cx={50} cy={13} r={9.5} />
      <rect x={46} y={20} width={8} height={9} rx={2} />
      <rect x={34} y={28} width={32} height={58} rx={10} />
      {par((l) => <rect key={l} x={l < 0 ? 22 : 69} y={30} width={9} height={62} rx={4.5} transform={`rotate(${l * -6} ${50 + l * 23} 30)`} />)}
      {par((l) => <rect key={l} x={l < 0 ? 36 : 51} y={84} width={13} height={88} rx={6} />)}
      {par((l) => <ellipse key={l} cx={50 + l * 8} cy={176} rx={5} ry={3} />)}
    </g>
  );
}

function cor(v: number, max: number) {
  if (v <= 0) return 'var(--muscle-empty)';
  const t = Math.min(1, v / max);
  return `color-mix(in srgb, var(--accent) ${Math.round(25 + t * 75)}%, var(--muscle-empty))`;
}

/** Boneco (frente e costas) com cada músculo colorido pelo número de séries. */
export function MapaMuscular({ valores, maximo = 12, onToque }: { valores: Record<Grupo, number>; maximo?: number; onToque?: (g: Grupo) => void }) {
  const desenhar = (formas: Forma[], titulo: string) => (
    <svg viewBox="0 0 100 182" role="img" aria-label={`Mapa muscular, ${titulo}`}>
      <Silhueta />
      {formas.map((f) => (
        <g key={f.g} style={{ cursor: onToque ? 'pointer' : undefined }} onClick={() => onToque?.(f.g)}>
          <title>{`${NOMES_GRUPO[f.g]}: ${(Math.round(valores[f.g] * 10) / 10).toLocaleString('pt-BR')} séries`}</title>
          {f.el({ fill: cor(valores[f.g] ?? 0, maximo) })}
        </g>
      ))}
      <text x={50} y={180} textAnchor="middle" fontSize={7} fill="var(--text-2)">{titulo}</text>
    </svg>
  );
  return (
    <div className="stack-sm">
      <div className="mapa">{desenhar(FRENTE, 'Frente')}{desenhar(COSTAS, 'Costas')}</div>
      <div className="legenda-mapa">
        <span>0</span>
        {[0, 0.33, 0.66, 1].map((t) => <span key={t} className="cor" style={{ background: t === 0 ? 'var(--muscle-empty)' : cor(t * maximo, maximo) }} />)}
        <span>{maximo}+ séries</span>
      </div>
    </div>
  );
}

/** Destaca um exercício: principal forte, secundários médios. */
export function valoresDoExercicio(grupo: Grupo, secundarios: Grupo[]): Record<Grupo, number> {
  const v = Object.fromEntries(Object.keys(NOMES_GRUPO).map((g) => [g, 0])) as Record<Grupo, number>;
  for (const s of secundarios) v[s] = 5;
  v[grupo] = 12;
  return v;
}
