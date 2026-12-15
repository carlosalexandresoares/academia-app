import { VERSAO_SCHEMA } from '@academia/core';
import compression from 'compression';
import express, { type NextFunction, type Request, type Response } from 'express';
import { existsSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { assinar, entrar, ErroHttp, exigirLogin, limitarTentativas, registrar, trocarSenha } from './auth';
import { aplicar, importar, lerTudo, type Mudanca } from './dados';
import { conectar, migrar } from './db';

const db = await conectar();
await migrar(db);

const app = express();
app.set('trust proxy', 1);
app.disable('x-powered-by');
app.use(compression());
app.use(express.json({ limit: '25mb' }));

type H = (req: Request, res: Response) => Promise<unknown>;
const rota = (fn: H) => (req: Request, res: Response, next: NextFunction) => fn(req, res).catch(next);
const uid = (res: Response) => res.locals.userId as string;

app.get('/api/health', rota(async (_req, res) => {
  await db.query('SELECT 1');
  res.json({ ok: true, banco: db.nome, versao: VERSAO_SCHEMA });
}));

app.post('/api/auth/registrar', limitarTentativas, rota(async (req, res) => {
  const u = await registrar(db, req.body?.email, req.body?.senha, req.body?.nome ?? null);
  res.status(201).json({ token: assinar(u), usuario: u });
}));

app.post('/api/auth/entrar', limitarTentativas, rota(async (req, res) => {
  const u = await entrar(db, req.body?.email, req.body?.senha);
  res.json({ token: assinar(u), usuario: u });
}));

app.use('/api', exigirLogin);

/** Token válido de uma conta excluída não serve mais. Cache curto para não consultar o banco a cada pedido. */
const contasOk = new Map<string, number>();
app.use('/api', (_req: Request, res: Response, next: NextFunction) => {
  const id = uid(res);
  if ((contasOk.get(id) ?? 0) > Date.now()) return next();
  db.query('SELECT 1 FROM usuarios WHERE id = $1', [id])
    .then(([u]) => {
      if (!u) return next(new ErroHttp(401, 'Conta não encontrada. Entre de novo.'));
      contasOk.set(id, Date.now() + 5 * 60_000);
      next();
    })
    .catch(next);
});

app.get('/api/auth/eu', rota(async (_req, res) => {
  const [u] = await db.query('SELECT id, email, nome FROM usuarios WHERE id = $1', [uid(res)]);
  if (!u) throw new ErroHttp(401, 'Conta não encontrada.');
  res.json({ usuario: u });
}));

app.post('/api/auth/senha', rota(async (req, res) => {
  await trocarSenha(db, uid(res), req.body?.atual, req.body?.nova);
  res.json({ ok: true });
}));

app.delete('/api/auth/conta', rota(async (req, res) => {
  await entrar(db, String((await db.query<{ email: string }>('SELECT email FROM usuarios WHERE id = $1', [uid(res)]))[0]?.email), req.body?.senha);
  await db.query('DELETE FROM usuarios WHERE id = $1', [uid(res)]);
  contasOk.delete(uid(res));
  res.json({ ok: true });
}));

/** Todos os dados do usuário (sem o conteúdo das fotos). `?desde=ISO` devolve só o que mudou. */
app.get('/api/dados', rota(async (req, res) => {
  const agora = new Date().toISOString();
  const desde = typeof req.query.desde === 'string' ? req.query.desde : undefined;
  res.json({ agora, tabelas: await lerTudo(db, uid(res), desde) });
}));

/** Lote de mudanças da fila do app, aplicado numa transação. */
app.post('/api/sync', rota(async (req, res) => {
  const mudancas = req.body?.mudancas as Mudanca[] | undefined;
  if (!Array.isArray(mudancas) || mudancas.length > 2000) throw new ErroHttp(400, 'Lote inválido.');
  await db.tx(async (q) => { for (const m of mudancas) await aplicar(q, uid(res), m); });
  res.json({ ok: true, aplicadas: mudancas.length });
}));

app.get('/api/fotos/:id', rota(async (req, res) => {
  const [f] = await db.query<{ dados: string | null }>('SELECT dados FROM fotos WHERE user_id = $1 AND id = $2 AND deleted = false', [uid(res), req.params.id]);
  if (!f?.dados) throw new ErroHttp(404, 'Foto não encontrada.');
  res.json({ dados: f.dados });
}));

app.get('/api/backup', rota(async (_req, res) => {
  res.json({ app: 'academia', versao: VERSAO_SCHEMA, exportado_em: new Date().toISOString(), tabelas: await lerTudo(db, uid(res), undefined, true) });
}));

app.post('/api/backup', rota(async (req, res) => {
  const b = req.body;
  if (!b || b.app !== 'academia' || typeof b.tabelas !== 'object') throw new ErroHttp(400, 'Arquivo de backup inválido.');
  if (Number(b.versao) > VERSAO_SCHEMA) throw new ErroHttp(400, 'Backup de uma versão mais nova do app. Atualize antes de importar.');
  const modo = req.body?.modo === 'mesclar' ? 'mesclar' : 'substituir';
  res.json({ ok: true, linhas: await importar(db, uid(res), b.tabelas, modo) });
}));

app.use('/api', (_req, res) => { res.status(404).json({ erro: 'Rota não encontrada.' }); });

// Site (build do Vite)
const aqui = path.dirname(fileURLToPath(import.meta.url));
const web = [path.resolve(aqui, '../../web/dist'), path.resolve(process.cwd(), 'apps/web/dist')].find((p) => existsSync(p));
if (web) {
  app.use(express.static(web, { index: false, maxAge: '1h', setHeaders: (res, p) => { if (p.includes(`${path.sep}assets${path.sep}`)) res.setHeader('Cache-Control', 'public, max-age=31536000, immutable'); } }));
  app.use((req, res, next) => {
    if (req.method !== 'GET') return next();
    res.setHeader('Cache-Control', 'no-cache');
    res.sendFile(path.join(web, 'index.html'));
  });
}

app.use((err: unknown, _req: Request, res: Response, _next: NextFunction) => {
  if (err instanceof ErroHttp) return res.status(err.status).json({ erro: err.message });
  if ((err as { type?: string })?.type === 'entity.too.large') return res.status(413).json({ erro: 'Arquivo grande demais.' });
  console.error(err);
  res.status(500).json({ erro: 'Erro interno. Tente de novo.' });
});

const porta = Number(process.env.PORT ?? 3000);
app.listen(porta, () => console.log(`[api] rodando em http://localhost:${porta} (banco: ${db.nome})`));
