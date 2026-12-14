import type { Bloco, Fase, Metodo, Sugestao } from '@academia/core';
import { create } from 'zustand';
import { persist } from 'zustand/middleware';

export interface SerieTreino {
  id: string;
  numero: number;
  carga: number;
  reps: number;
  rir: number | null;
  feita: boolean;
  tipo: 'normal' | 'aquecimento';
}

export interface ConfigItem { series: number; repsMin: number; repsMax: number; incremento: number; metodo: Metodo; descanso: number }

export interface ItemTreino {
  uid: string;
  exercicio_id: string;
  fe_id: string | null;
  config: ConfigItem;
  sugestao: Sugestao;
  series: SerieTreino[];
  pulado: boolean;
  ultimaVez: { data: string; series: { carga: number; reps: number; rir: number | null }[] } | null;
}

export interface TreinoAtivo {
  sessao_id: string;
  ficha_id: string | null;
  ficha_nome: string;
  inicio: string;
  checkin: { sono: number; energia: number; dor: number };
  prontidao: number;
  fase: Fase | null;
  bloco: Bloco | null;
  itens: ItemTreino[];
  atual: number;
  descanso: { fim: number; total: number } | null;
  ultimaSerieEm: number | null;
  recordes: { exercicio_id: string; descricao: string }[];
}

interface Estado {
  ativo: TreinoAtivo | null;
  iniciar(t: TreinoAtivo): void;
  mudar(fn: (t: TreinoAtivo) => TreinoAtivo): void;
  encerrar(): void;
}

/** Treino em andamento, salvo no aparelho: sobrevive a fechar o navegador no meio do treino. */
export const useTreino = create<Estado>()(persist((set, get) => ({
  ativo: null,
  iniciar: (t) => set({ ativo: t }),
  mudar: (fn) => { const a = get().ativo; if (a) set({ ativo: fn(structuredClone(a)) }); },
  encerrar: () => set({ ativo: null }),
}), { name: 'academia-treino' }));
