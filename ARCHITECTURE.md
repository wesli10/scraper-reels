# Instagram Reels Scraper — Briefing de Arquitetura

## O Problema

Ferramenta onde alguém digita um username público do Instagram e vê os **20 Reels mais recentes** com métricas, numa interface usável. Sobe com `docker compose up` e nada mais.

## Decisões de Arquitetura

### Stack

| Camada     | Tecnologia          | Motivo                                                  |
|------------|---------------------|---------------------------------------------------------|
| Frontend   | React + Vite + Tailwind | SPA simples, uma tela só. Next.js seria overkill.   |
| Backend    | Node + Express + TS | JS full-stack, mesmo ecossistema.                       |
| Scraper    | Puppeteer           | Headless Chrome, simula usuário real. Mais confiável que HTTP direto. |
| Cache      | SQLite (better-sqlite3) | Zero config, sem container extra, arquivo no volume. TTL ~1h. |
| Testes     | Vitest              | Rápido, compatível com TS, mesmo ecossistema Vite.      |
| Deploy     | Docker Compose      | 2 services: frontend (nginx) + backend (node + chromium). |

### Prioridade: Backend > Frontend

O frontend deve ser funcional e limpo, mas sem elaboração excessiva. O valor do desafio está no scraper funcionar de verdade. Um frontend simples com um input e um grid de cards já é suficiente.

## Estrutura de Pastas

```
├── docker-compose.yml
├── README.md
├── frontend/
│   ├── Dockerfile
│   ├── nginx.conf
│   ├── package.json
│   ├── tsconfig.json
│   ├── vite.config.ts
│   └── src/
│       ├── App.tsx
│       ├── main.tsx
│       ├── components/
│       │   ├── SearchBar.tsx
│       │   ├── ReelCard.tsx
│       │   └── ReelGrid.tsx
│       └── types/
│           └── reel.ts
├── backend/
│   ├── Dockerfile
│   ├── package.json
│   ├── tsconfig.json
│   └── src/
│       ├── server.ts
│       ├── routes/
│       │   └── reels.ts
│       ├── scraper/
│       │   └── instagram.ts
│       ├── cache/
│       │   └── sqlite.ts
│       └── types/
│           └── reel.ts
│   └── tests/
│       ├── scraper.test.ts
│       ├── cache.test.ts
│       └── api.test.ts
└── data/               ← volume Docker pro SQLite
```

## API

### `GET /api/reels/:username`

**Response (200):**
```json
{
  "username": "natgeo",
  "scraped_at": "2025-01-15T10:30:00Z",
  "from_cache": true,
  "reels": [
    {
      "id": "abc123",
      "url": "https://www.instagram.com/reel/abc123/",
      "thumbnail_url": "https://...",
      "published_at": "2025-01-14T18:00:00Z",
      "views": 1500000,
      "likes": 45000,
      "comments": 1200
    }
  ]
}
```

**Response (404):** username não encontrado ou perfil privado.
**Response (429):** rate limit (máx ~10 req/min sugerido).
**Response (500):** erro no scraper (Instagram bloqueou, timeout, etc).

## Fluxo do Scraper

1. Recebe username, valida (alfanumérico + `.` e `_`, max 30 chars).
2. Checa cache SQLite — se hit e TTL < 1h, retorna direto.
3. Se cache miss: Puppeteer abre `https://www.instagram.com/{username}/reels/`.
4. Aguarda carregamento da página, verifica se perfil existe e é público.
5. Scrolla pra carregar até 20 reels (Instagram carrega por lazy load).
6. Extrai de cada reel: URL, thumbnail, data de publicação, métricas disponíveis (views, likes, comentários).
7. Salva resultado no SQLite com timestamp.
8. Retorna JSON.

### Estratégias anti-bloqueio

- User-Agent rotativo (pool de 5-10 user agents reais).
- Delay aleatório entre ações (1-3s).
- Retry com exponential backoff (máx 3 tentativas).
- Viewport e idioma configurados pra simular browser real.
- Desabilitar imagens no Puppeteer pra acelerar (a menos que precise das thumbnails).

## Cache (SQLite)

Tabela simples:

```sql
CREATE TABLE cache (
  username TEXT PRIMARY KEY,
  data TEXT NOT NULL,          -- JSON stringificado
  scraped_at INTEGER NOT NULL  -- unix timestamp
);
```

- TTL: 1 hora. Ao consultar, checar `scraped_at + 3600 > now()`.
- Usar `better-sqlite3` (síncrono, mais simples, sem async overhead).

## Docker Compose

```yaml
services:
  frontend:
    build: ./frontend
    ports:
      - "3000:80"    # nginx serve o build estático
    depends_on:
      - backend

  backend:
    build: ./backend
    ports:
      - "3001:3001"
    volumes:
      - ./data:/app/data    # persistir SQLite
    environment:
      - NODE_ENV=production
      - PORT=3001
      - CACHE_TTL=3600
```

**Nota sobre o Dockerfile do backend:** precisa instalar Chromium no container. Usar `node:20-slim` como base e instalar as dependências do Puppeteer (`chromium`, `fonts-liberation`, etc). Puppeteer deve ser configurado com `executablePath` apontando pro Chromium do sistema e flags `--no-sandbox --disable-setuid-sandbox`.

## Frontend

Interface mínima e funcional:

1. **Tela inicial:** input de username + botão buscar. Centralizado.
2. **Loading:** skeleton ou spinner enquanto scraper roda (pode levar 5-15s). Mostrar mensagem "Buscando reels, isso pode levar alguns segundos..."
3. **Resultado:** grid responsivo de cards (3-4 colunas). Cada card mostra thumbnail, views, likes, comentários, data. Click no card abre o reel no Instagram.
4. **Erro:** mensagem clara (perfil não encontrado, privado, rate limit, erro genérico).

## Testes

Foco nos testes do backend:

- **scraper.test.ts**: testar parsing do HTML/dados extraídos com fixtures (HTML salvo). Não testar o scraping real (flaky). Mockar o Puppeteer.
- **cache.test.ts**: testar set/get/TTL expiration com SQLite in-memory.
- **api.test.ts**: testar rotas com supertest — validação de input, cache hit/miss, error handling.

## Trade-offs Documentados

| Decisão | Prós | Contras |
|---------|------|---------|
| Puppeteer vs HTTP direto | Mais confiável, simula usuário real | Lento (5-15s), imagem Docker ~1GB |
| SQLite vs Redis | Zero config, sem container extra | Não escala horizontalmente |
| Cache 1h TTL | Reduz chamadas ao Instagram | Dados podem estar 1h defasados |
| Prioridade backend | Scraper robusto é o core do desafio | Frontend mais simples |

## Riscos

1. **Instagram bloqueia o scraper**: principal risco. Mitigação: user-agent rotation, delays, retries. Se persistir, considerar usar cookies de sessão (login manual).
2. **Estrutura do HTML muda**: Instagram muda frequentemente. Mitigação: isolar lógica de parsing em funções separadas, fáceis de atualizar.
3. **Puppeteer no Docker**: pode ter problemas de permissão/memória. Mitigação: flags `--no-sandbox`, `--disable-dev-shm-usage`, `shm_size: '2gb'` no compose.

## Ordem de Implementação Sugerida

1. Setup do projeto (monorepo, Docker, configs básicas).
2. Backend: servidor Express com rota stub.
3. Scraper: Puppeteer abrindo perfil e extraindo dados.
4. Cache: SQLite com TTL.
5. Integração: conectar scraper + cache + rota.
6. Frontend: input + grid + loading + error states.
7. Testes: scraper (com fixtures), cache, API.
8. Docker Compose: garantir que `docker compose up` funciona do zero.
9. README: documentar processo, decisões, uso de IA.
