import { TABELAS, type TipoColuna } from '@academia/core';
import pg from 'pg';

export type Query = <T = Record<string, unknown>>(sql: string, params?: unknown[]) => Promise<T[]>;

export interface Db {
  query: Query;
  tx<T>(fn: (q: Query) => Promise<T>): Promise<T>;
  /** Vários comandos SQL de uma vez, sem parâmetros (uma única ida ao servidor). */
  exec(sql: string): Promise<void>;
  nome: string;
}

/** Neon (ou qualquer Postgres) se DATABASE_URL existir; senão, Postgres embutido (PGlite) em ./.pgdata. */
export async function conectar(): Promise<Db> {
  const url = process.env.DATABASE_URL;
  if (url) {
    // SSL e channel binding vão como opções (não pela URL), com verificação do certificado.
    const local = /localhost|127\.0\.0\.1/.test(url);
    const u = new URL(url);
    const binding = u.searchParams.get('channel_binding') === 'require';
    for (const p of ['sslmode', 'channel_binding']) u.searchParams.delete(p);
    const pool = new pg.Pool({ connectionString: u.toString(), max: 5, ssl: local ? undefined : true, enableChannelBinding: binding, idleTimeoutMillis: 30_000 });
    pool.on('error', (e) => console.error('[db]', e.message));
    const query: Query = async (sql, params) => (await pool.query(sql, params as unknown[])).rows;
    return {
      nome: 'postgres',
      query,
      exec: async (sql) => { await pool.query(sql); },
      async tx(fn) {
        const c = await pool.connect();
        try {
          await c.query('BEGIN');
          const r = await fn(async (sql, params) => (await c.query(sql, params as unknown[])).rows);
          await c.query('COMMIT');
          return r;
        } catch (e) {
          await c.query('ROLLBACK');
          throw e;
        } finally {
          c.release();
        }
      },
    };
  }
  const { PGlite } = await import('@electric-sql/pglite');
  const dir = process.env.PGLITE_DIR ?? '.pgdata';
  const lite = new PGlite(dir === 'memory' ? undefined : dir);
  await lite.waitReady;
  console.log(`[db] sem DATABASE_URL: usando Postgres embutido em ${dir}`);
  return {
    nome: 'pglite',
    query: async (sql, params) => (await lite.query(sql, params as unknown[])).rows as never,
    exec: async (sql) => { await lite.exec(sql); },
    tx: (fn) => lite.transaction(async (t) => fn(async (sql, params) => (await t.query(sql, params as unknown[])).rows as never)),
  };
}

const TIPO_SQL: Record<TipoColuna, string> = {
  text: 'text', int: 'integer', real: 'double precision', bool: 'boolean', json: 'jsonb',
};

/** Cria tabelas e colunas que faltam. Seguro rodar a cada início. */
export async function migrar(db: Db) {
  const sql: string[] = [];
  sql.push(`CREATE TABLE IF NOT EXISTS usuarios (
    id uuid PRIMARY KEY, email text UNIQUE NOT NULL, senha_hash text NOT NULL, nome text,
    criado_em timestamptz NOT NULL DEFAULT now())`);
  for (const [tabela, colunas] of Object.entries(TABELAS)) {
    sql.push(`CREATE TABLE IF NOT EXISTS ${tabela} (
      user_id uuid NOT NULL REFERENCES usuarios(id) ON DELETE CASCADE,
      id text NOT NULL,
      updated_at timestamptz NOT NULL DEFAULT now(),
      deleted boolean NOT NULL DEFAULT false,
      PRIMARY KEY (user_id, id))`);
    for (const [col, tipo] of Object.entries(colunas)) {
      sql.push(`ALTER TABLE ${tabela} ADD COLUMN IF NOT EXISTS ${col} ${TIPO_SQL[tipo]}`);
    }
    sql.push(`CREATE INDEX IF NOT EXISTS ${tabela}_upd ON ${tabela} (user_id, updated_at)`);
  }
  await db.exec(sql.join(';\n'));
}

export function converter(tipo: TipoColuna, v: unknown): unknown {
  if (v === undefined || v === null || v === '') return tipo === 'text' && v === '' ? '' : null;
  switch (tipo) {
    case 'json': return JSON.stringify(v);
    case 'bool': return Boolean(v);
    case 'int': { const n = Math.round(Number(v)); return Number.isFinite(n) ? n : null; }
    case 'real': { const n = Number(v); return Number.isFinite(n) ? n : null; }
    default: return String(v);
  }
}
