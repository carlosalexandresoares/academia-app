# Academia — app de treino sem IA

Fichas, modo treino com cronômetro, progressão automática de carga, peso/medidas/fotos, gráficos de evolução,
recordes e as funções "inteligentes" por regras (gerador de treino, relatório semanal, estagnação, periodização,
prontidão, equilíbrio muscular, previsão de metas, dicas e substituição de exercício). Baseado no guia
*App de academia sem IA*.

## Estrutura

```
packages/core   Toda a lógica (src/logic) e as funções inteligentes (src/inteligencia), em TypeScript puro,
                com testes (vitest). O app de celular (Expo) vai reaproveitar este pacote.
apps/api        Node + Express + Postgres (Neon). Login por e-mail/senha (JWT), sync em lote, backup.
                Também serve o site em produção.
apps/web        React + Vite, mobile-first. Funciona offline: as mudanças entram numa fila e são enviadas
                quando a conexão volta; o treino em andamento fica salvo no aparelho.
```

A estrutura do banco está em `packages/core/src/schema.ts`; a API cria tabelas e colunas que faltam ao iniciar.

## Rodar localmente

```bash
npm install
npm run dev        # API em :3000 e site em http://localhost:5173
npm test           # testes da lógica
```

Sem `DATABASE_URL`, a API usa um Postgres embutido (PGlite) em `./.pgdata`, só para desenvolvimento.
Para usar o Neon localmente, copie `.env.example` para `.env` e preencha.

## Deploy no Render

Serviço web Node único (`render.yaml`): build `npm ci --include=dev && npm test && npm run build`,
start `npm start`, health check `/api/health`. Variáveis: `DATABASE_URL` (string de conexão do Neon, com
`sslmode=require`) e `JWT_SECRET` (gerado pelo Render).

## Próxima etapa: app de celular

Expo (React Native) importando `@academia/core` e falando com a mesma API (`/api/dados?desde=` já devolve só o
que mudou, inclusive exclusões, para sincronizar um banco SQLite local).
