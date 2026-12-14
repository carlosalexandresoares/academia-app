import { NOMES_TABELAS, TABELAS, type NomeTabela } from '@academia/core';
import { converter, type Db, type Query } from './db';
import { ErroHttp } from './auth';

export interface Mudanca { tabela: string; op: 'put' | 'del'; linha?: Record<string, unknown>; id?: string }

function validarTabela(t: string): NomeTabela {
  if (!(NOMES_TABELAS as string[]).includes(t)) throw new ErroHttp(400, `Tabela desconhecida: ${t}`);
  return t as NomeTabela;
}

function validarId(id: unknown): string {
  const s = String(id ?? '');
  if (!s || s.length > 100) throw new ErroHttp(400, 'id inválido');
  return s;
}

function limpar(row: Record<string, unknown>) {
  const { user_id: _u, ...resto } = row;
  if (resto.updated_at instanceof Date) resto.updated_at = resto.updated_at.toISOString();
  return resto;
}

export async function aplicar(q: Query, userId: string, m: Mudanca) {
  const tabela = validarTabela(m.tabela);
  const cols = TABELAS[tabela];
  if (m.op === 'del') {
    const id = validarId(m.id ?? m.linha?.id);
    const extra = tabela === 'fotos' ? ', dados = NULL' : '';
    await q(`UPDATE ${tabela} SET deleted = true, updated_at = now()${extra} WHERE user_id = $1 AND id = $2`, [userId, id]);
    return;
  }
  const linha = m.linha ?? {};
  const id = validarId(linha.id);
  const nomes = Object.keys(cols).filter((c) => c in linha);
  const valores = nomes.map((c) => converter(cols[c], linha[c]));
  const lista = ['user_id', 'id', 'deleted', ...nomes];
  const params = [userId, id, Boolean(linha.deleted), ...valores];
  const ph = params.map((_, i) => `$${i + 1}`).join(', ');
  const set = ['updated_at = now()', 'deleted = EXCLUDED.deleted', ...nomes.map((c) => `${c} = EXCLUDED.${c}`)].join(', ');
  await q(`INSERT INTO ${tabela} (${lista.join(', ')}) VALUES (${ph}) ON CONFLICT (user_id, id) DO UPDATE SET ${set}`, params);
}

/** Todas as tabelas do usuário. Sem `desde`: só linhas ativas. Com `desde`: o que mudou (inclusive apagados). */
export async function lerTudo(db: Db, userId: string, desde?: string, incluirFotos = false) {
  const out: Record<string, unknown[]> = {};
  for (const t of NOMES_TABELAS) {
    const cols = ['id', 'updated_at', 'deleted', ...Object.keys(TABELAS[t]).filter((c) => incluirFotos || !(t === 'fotos' && c === 'dados'))];
    const where = desde ? 'user_id = $1 AND updated_at > $2' : 'user_id = $1 AND deleted = false';
    const rows = await db.query(`SELECT ${cols.join(', ')} FROM ${t} WHERE ${where}`, desde ? [userId, desde] : [userId]);
    out[t] = rows.map((r) => limpar(r as Record<string, unknown>));
  }
  return out;
}

export async function importar(db: Db, userId: string, tabelas: Record<string, unknown[]>, modo: 'substituir' | 'mesclar') {
  let total = 0;
  await db.tx(async (q) => {
    if (modo === 'substituir') for (const t of NOMES_TABELAS) await q(`DELETE FROM ${t} WHERE user_id = $1`, [userId]);
    for (const [t, linhas] of Object.entries(tabelas ?? {})) {
      if (!(NOMES_TABELAS as string[]).includes(t) || !Array.isArray(linhas)) continue;
      for (const l of linhas) {
        if (!l || typeof l !== 'object' || (l as { deleted?: boolean }).deleted) continue;
        await aplicar(q, userId, { tabela: t, op: 'put', linha: l as Record<string, unknown> });
        total++;
      }
    }
  });
  return total;
}
