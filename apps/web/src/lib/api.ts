import { useAuth } from '../store/auth';

const BASE = (import.meta.env.VITE_API_URL as string | undefined) ?? '';

export class ErroApi extends Error {
  constructor(public status: number, msg: string) { super(msg); }
}

/** Chamada à API. Erro de rede vira ErroApi com status 0 (sem conexão). */
export async function api<T = unknown>(caminho: string, opts: { method?: string; body?: unknown } = {}): Promise<T> {
  const token = useAuth.getState().token;
  let r: Response;
  try {
    r = await fetch(`${BASE}/api${caminho}`, {
      method: opts.method ?? (opts.body !== undefined ? 'POST' : 'GET'),
      headers: { 'content-type': 'application/json', ...(token ? { authorization: `Bearer ${token}` } : {}) },
      body: opts.body !== undefined ? JSON.stringify(opts.body) : undefined,
    });
  } catch {
    throw new ErroApi(0, 'Sem conexão com o servidor.');
  }
  const j = (await r.json().catch(() => ({}))) as { erro?: string };
  if (!r.ok) {
    if (r.status === 401 && token && caminho !== '/auth/senha') useAuth.getState().sair();
    throw new ErroApi(r.status, j.erro ?? `Erro ${r.status}`);
  }
  return j as T;
}

export function uuid(): string {
  if (typeof crypto !== 'undefined' && 'randomUUID' in crypto) {
    try { return crypto.randomUUID(); } catch { /* contexto inseguro (http na rede local) */ }
  }
  const b = new Uint8Array(16);
  crypto.getRandomValues(b);
  b[6] = (b[6] & 0x0f) | 0x40; b[8] = (b[8] & 0x3f) | 0x80;
  const h = [...b].map((x) => x.toString(16).padStart(2, '0')).join('');
  return `${h.slice(0, 8)}-${h.slice(8, 12)}-${h.slice(12, 16)}-${h.slice(16, 20)}-${h.slice(20)}`;
}
