import bcrypt from 'bcryptjs';
import { randomUUID } from 'node:crypto';
import type { NextFunction, Request, Response } from 'express';
import jwt from 'jsonwebtoken';
import type { Db } from './db';

const SEGREDO = (() => {
  const s = process.env.JWT_SECRET;
  if (s && s.length >= 16) return s;
  if (process.env.NODE_ENV === 'production') throw new Error('Defina JWT_SECRET (16+ caracteres) no ambiente de produção.');
  console.warn('[auth] JWT_SECRET ausente: usando segredo de desenvolvimento.');
  return 'segredo-de-desenvolvimento-nao-use';
})();

export interface Usuario { id: string; email: string; nome: string | null }

export function assinar(u: Usuario) {
  return jwt.sign({ sub: u.id, email: u.email }, SEGREDO, { expiresIn: '180d' });
}

export function exigirLogin(req: Request, res: Response, next: NextFunction) {
  const h = req.headers.authorization ?? '';
  const token = h.startsWith('Bearer ') ? h.slice(7) : null;
  if (!token) return res.status(401).json({ erro: 'Faça login.' });
  try {
    const p = jwt.verify(token, SEGREDO) as { sub: string };
    res.locals.userId = p.sub;
    next();
  } catch {
    res.status(401).json({ erro: 'Sessão expirada. Entre de novo.' });
  }
}

/** Limite simples de tentativas por IP para login/cadastro. */
const tentativas = new Map<string, { n: number; ate: number }>();
export function limitarTentativas(req: Request, res: Response, next: NextFunction) {
  const ip = req.ip ?? 'x';
  const agora = Date.now();
  const t = tentativas.get(ip);
  if (!t || t.ate < agora) { tentativas.set(ip, { n: 1, ate: agora + 15 * 60_000 }); return next(); }
  if (t.n >= 20) return res.status(429).json({ erro: 'Muitas tentativas. Aguarde alguns minutos.' });
  t.n++;
  next();
}

const emailValido = (e: string) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e);

export async function registrar(db: Db, email: string, senha: string, nome: string | null) {
  email = String(email ?? '').trim().toLowerCase();
  if (!emailValido(email)) throw new ErroHttp(400, 'E-mail inválido.');
  if (String(senha ?? '').length < 6) throw new ErroHttp(400, 'A senha precisa ter pelo menos 6 caracteres.');
  const existe = await db.query('SELECT 1 FROM usuarios WHERE email = $1', [email]);
  if (existe.length) throw new ErroHttp(409, 'Já existe uma conta com este e-mail.');
  const u: Usuario = { id: randomUUID(), email, nome: nome?.trim() || null };
  await db.query('INSERT INTO usuarios (id, email, senha_hash, nome) VALUES ($1, $2, $3, $4)', [u.id, u.email, await bcrypt.hash(senha, 10), u.nome]);
  return u;
}

export async function entrar(db: Db, email: string, senha: string) {
  email = String(email ?? '').trim().toLowerCase();
  const [row] = await db.query<{ id: string; email: string; nome: string | null; senha_hash: string }>(
    'SELECT id, email, nome, senha_hash FROM usuarios WHERE email = $1', [email]);
  if (!row || !(await bcrypt.compare(String(senha ?? ''), row.senha_hash))) throw new ErroHttp(401, 'E-mail ou senha incorretos.');
  return { id: row.id, email: row.email, nome: row.nome } as Usuario;
}

export async function trocarSenha(db: Db, userId: string, atual: string, nova: string) {
  const [row] = await db.query<{ senha_hash: string }>('SELECT senha_hash FROM usuarios WHERE id = $1', [userId]);
  if (!row || !(await bcrypt.compare(String(atual ?? ''), row.senha_hash))) throw new ErroHttp(401, 'Senha atual incorreta.');
  if (String(nova ?? '').length < 6) throw new ErroHttp(400, 'A nova senha precisa ter pelo menos 6 caracteres.');
  await db.query('UPDATE usuarios SET senha_hash = $1 WHERE id = $2', [await bcrypt.hash(nova, 10), userId]);
}

export class ErroHttp extends Error {
  constructor(public status: number, msg: string) { super(msg); }
}
