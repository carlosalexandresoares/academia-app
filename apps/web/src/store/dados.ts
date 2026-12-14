import { bancoVazio, NOMES_TABELAS, type Banco, type Base, type NomeTabela } from '@academia/core';
import { get as idbGet, set as idbSet } from 'idb-keyval';
import { create } from 'zustand';
import { api, ErroApi } from '../lib/api';
import { useAuth } from './auth';

export type Linha<K extends NomeTabela> = Banco[K][number];
export interface Mudanca { tabela: NomeTabela; op: 'put' | 'del'; linha?: Base & Record<string, unknown>; id?: string }

interface Estado {
  banco: Banco;
  carregado: boolean;
  pendentes: Mudanca[];
  online: boolean;
  sincronizando: boolean;
  erro: string | null;
  carregar(): Promise<void>;
  put<K extends NomeTabela>(tabela: K, linha: Linha<K>): void;
  lote(ms: Mudanca[]): void;
  del(tabela: NomeTabela, id: string): void;
  sincronizar(): Promise<void>;
  resetar(): void;
}

function aplicarLocal(b: Banco, m: Mudanca): Banco {
  const arr = b[m.tabela] as Base[];
  if (m.op === 'del') return { ...b, [m.tabela]: arr.filter((x) => x.id !== m.id) };
  const linha = m.linha!;
  const i = arr.findIndex((x) => x.id === linha.id);
  const novo = i >= 0 ? arr.map((x, j) => (j === i ? linha : x)) : [...arr, linha];
  return { ...b, [m.tabela]: novo };
}

function normalizar(t: Record<string, unknown[]>): Banco {
  const b = bancoVazio();
  for (const n of NOMES_TABELAS) (b[n] as unknown[]) = (t[n] ?? []) as unknown[];
  b.exercicios = b.exercicios.map((e) => ({
    ...e, secundarios: e.secundarios ?? [], articulacoes: e.articulacoes ?? [], instrucoes: e.instrucoes ?? [], erros_comuns: e.erros_comuns ?? [], personalizado: true,
  }));
  return b;
}

const chave = (k: string) => `${k}:${useAuth.getState().usuario?.id ?? 'anon'}`;

let timerSalvar: ReturnType<typeof setTimeout> | undefined;
let timerSync: ReturnType<typeof setTimeout> | undefined;

export const useDados = create<Estado>()((set, get) => {
  const salvar = () => {
    clearTimeout(timerSalvar);
    timerSalvar = setTimeout(() => {
      const { banco, pendentes } = get();
      // As fotos ficam no servidor; no cache local guardamos só os dados delas.
      void idbSet(chave('banco'), { ...banco, fotos: banco.fotos.map(({ dados: _d, ...f }) => f) });
      void idbSet(chave('pendentes'), pendentes);
    }, 400);
  };
  const agendarSync = (ms = 400) => { clearTimeout(timerSync); timerSync = setTimeout(() => void get().sincronizar(), ms); };
  const enfileirar = (ms: Mudanca[]) => {
    let b = get().banco;
    let pend = [...get().pendentes];
    for (const m of ms) {
      b = aplicarLocal(b, m);
      const id = m.op === 'del' ? m.id : m.linha?.id;
      // Junta mudanças da mesma linha ainda não enviadas.
      pend = pend.filter((p) => !(p.tabela === m.tabela && (p.op === 'del' ? p.id : p.linha?.id) === id));
      pend.push(m);
    }
    set({ banco: b, pendentes: pend });
    salvar();
    agendarSync();
  };

  return {
    banco: bancoVazio(),
    carregado: false,
    pendentes: [],
    online: true,
    sincronizando: false,
    erro: null,

    async carregar() {
      const [cache, pend] = await Promise.all([idbGet<Banco>(chave('banco')), idbGet<Mudanca[]>(chave('pendentes'))]);
      set({ pendentes: [...(pend ?? []), ...get().pendentes] });
      if (cache) set({ banco: normalizar(cache as unknown as Record<string, unknown[]>), carregado: true });
      try {
        const r = await api<{ tabelas: Record<string, unknown[]> }>('/dados');
        let b = normalizar(r.tabelas);
        // Mudanças locais ainda não enviadas ficam por cima do que veio do servidor.
        for (const m of get().pendentes) b = aplicarLocal(b, m);
        set({ banco: b, carregado: true, online: true, erro: null });
        salvar();
        agendarSync(0);
      } catch (e) {
        set({ carregado: true, online: false, erro: cache ? null : (e as Error).message });
      }
    },

    put(tabela, linha) {
      enfileirar([{ tabela, op: 'put', linha: { ...(linha as Base & Record<string, unknown>), updated_at: new Date().toISOString() } }]);
    },
    lote(ms) {
      enfileirar(ms.map((m) => (m.op === 'put' ? { ...m, linha: { ...m.linha!, updated_at: new Date().toISOString() } } : m)));
    },
    del(tabela, id) {
      enfileirar([{ tabela, op: 'del', id }]);
    },

    async sincronizar() {
      const { pendentes, sincronizando } = get();
      if (sincronizando || !pendentes.length || !useAuth.getState().token) return;
      const enviando = pendentes.slice(0, 300);
      set({ sincronizando: true });
      try {
        await api('/sync', { body: { mudancas: enviando } });
        set({ pendentes: get().pendentes.filter((p) => !enviando.includes(p)), online: true, erro: null });
        salvar();
        if (get().pendentes.length) agendarSync(0);
      } catch (e) {
        const st = e instanceof ErroApi ? e.status : 0;
        set({ online: st !== 0, erro: st === 0 ? null : (e as Error).message });
        if (st === 400) {
          // Lote rejeitado: descarta para não travar a fila.
          set({ pendentes: get().pendentes.filter((p) => !enviando.includes(p)) });
          salvar();
        } else agendarSync(20_000);
      } finally {
        set({ sincronizando: false });
      }
    },

    resetar() {
      set({ banco: bancoVazio(), carregado: false, pendentes: [], erro: null });
    },
  };
});

if (typeof window !== 'undefined') {
  window.addEventListener('online', () => void useDados.getState().sincronizar());
  setInterval(() => { if (useDados.getState().pendentes.length) void useDados.getState().sincronizar(); }, 30_000);
}

/** Valor de configuração (tabela configuracoes). */
export function lerConfig(b: Banco, chaveCfg: string, padrao: string): string {
  return b.configuracoes.find((c) => c.id === chaveCfg && !c.deleted)?.valor ?? padrao;
}
export function salvarConfig(chaveCfg: string, valor: string) {
  useDados.getState().put('configuracoes', { id: chaveCfg, valor });
}
