# Instagram Reels Scraper

Ferramenta que recebe um username público do Instagram e retorna os **20 Reels mais recentes** com métricas (views, likes, comentários, data de publicação). Interface web simples — sobe com `docker compose up` e nada mais.

## Demo

1. Acesse `http://localhost:3000`
2. Digite um username público (ex: `natgeo`)
3. Aguarde alguns segundos — os reels aparecem num grid com thumbnails e métricas
4. Clique em qualquer card para abrir o reel no Instagram

## Como rodar

### Com Docker (recomendado)

```bash
docker compose up --build
```

- Frontend: http://localhost:3000
- Backend: http://localhost:3001

### Sem Docker (desenvolvimento)

```bash
# Terminal 1 — Backend
cd backend
npm install
npx tsx src/server.ts

# Terminal 2 — Frontend
cd frontend
npm install
npx vite --port 3000
```

## Arquitetura

```
├── frontend/          React + Vite + Tailwind (SPA)
├── backend/           Node + Express + TypeScript
│   ├── scraper/       HTTP direto (Mobile API do Instagram)
│   ├── cache/         SQLite com TTL de 1h
│   └── routes/        API REST
├── data/              Volume Docker pro SQLite
└── docker-compose.yml 2 services: frontend (nginx) + backend (node)
```

### Stack

| Camada   | Tecnologia              | Motivo                                                           |
|----------|-------------------------|------------------------------------------------------------------|
| Frontend | React + Vite + Tailwind | SPA de uma tela só. Next.js seria overkill.                      |
| Backend  | Node + Express + TS     | JS full-stack, mesmo ecossistema.                                |
| Scraper  | HTTP direto (Mobile API) | Sem browser, sem login. Usa API interna do Instagram via curl.   |
| Cache    | SQLite (better-sqlite3) | Zero config, sem container extra, arquivo no volume. TTL de 1h.  |
| Deploy   | Docker Compose          | 2 services, sobe com um comando.                                 |

## Decisões técnicas

### Evolução do scraper: Puppeteer → HTTP direto

O scraper passou por duas versões. Documentar o caminho é importante porque explica **por que** a solução final é o que é.

#### v1 — Puppeteer + interceptação de GraphQL

A primeira abordagem usava Puppeteer (Chrome headless) para abrir `/{username}/reels/`, interceptar as responses das chamadas internas do Instagram (`/api/v1/clips/user/`, `/graphql/query`), e extrair os dados dos JSONs interceptados. Funcionava — retornava 12 reels com todos os campos (views, likes, comments, data, thumbnail) numa única page load, sem precisar abrir cada reel individualmente.

**Problemas que mataram essa abordagem:**

| Problema | Detalhes |
|----------|---------|
| Login wall inconsistente | Instagram aleatoriamente redirecionava para `/accounts/login/` ou mostrava modal de signup. Mesma URL, mesmo código — comportamento diferente a cada execução. |
| Detecção de bot | Chrome headless expõe `navigator.webdriver=true`, tem TLS fingerprint diferente, e Instagram faz behavioral analysis (timing de scroll, padrões de request). `puppeteer-extra-plugin-stealth` ajuda mas não resolve. |
| Paginação impossível via scroll | Instagram **não dispara novos requests em resposta a scroll**. Usa prefetch em background. Tentamos: `window.scrollTo`, `keyboard.End`, scroll incremental, nudge (up-then-down). Nenhum funcionou — sempre 12 reels. |
| Race conditions | `page.on('response')` handlers são async mas ninguém os awaitava. O código checava `reels.length` antes dos handlers terminarem. Corrigido com `Promise.all` + flush, mas adicionou complexidade. |
| Peso | Chromium no Docker (~300MB), `shm_size: 2gb`, builds de 3-5 min. |

Tentamos contornar com: cookies persistentes, login manual, dismiss de modal via DOM (`element.remove()`), cursor-based pagination via `page.evaluate(fetch(...))`. Cada fix introduzia novos edge cases.

#### v2 — HTTP direto via Mobile API (atual)

A decisão de abandonar o Puppeteer veio de uma pesquisa sobre como scrapers open-source (instaloader, instagrapi) resolvem o problema. Descoberta-chave: **o Instagram tem APIs internas que respondem sem autenticação para perfis públicos**, desde que o request simule o app mobile.

**Processo de descoberta dos endpoints:**

1. `www.instagram.com/api/v1/users/web_profile_info/?username=X` — retorna dados completos do perfil incluindo `user_id`. Testado com curl: funciona sem auth. Testado com Node.js fetch: **429 (blocked)**. Motivo: TLS fingerprinting.

2. `i.instagram.com/api/v1/clips/user/` (POST) — retorna reels com paginação. A chave foi usar o User-Agent do app Android (`Instagram 275.0.0.27.98 Android`) e o App ID mobile (`567067343352427`, diferente do web `936619743392459`). Testado com Node.js fetch: **funciona**.

3. A paginação usa `max_id` no body do POST e a response inclui `paging_info.more_available` + `paging_info.max_id` para a próxima página. 2 requests = 24 reels, retornamos os 20 mais recentes.

### Por que dois mecanismos de HTTP (curl + fetch)?

O Instagram usa **TLS fingerprinting** para distinguir requests de bots. O Node.js `fetch` (undici) tem um handshake TLS diferente de browsers reais — o Instagram retorna 429 antes mesmo de processar os headers.

O `curl` tem um TLS fingerprint aceito pelo Instagram, então usamos `child_process.execFile('curl', ...)` para o primeiro request (buscar `user_id`). É o único request que precisa de curl — o endpoint `clips/user/` aceita Node.js fetch normalmente com o User-Agent e App ID corretos.

Alternativas consideradas e descartadas:
- **Puppeteer só para pegar o `user_id`**: overkill, volta os problemas de Chromium no Docker
- **Hardcodar `user_id` de perfis conhecidos**: não escala
- **Parsear o HTML da página de perfil**: Instagram retorna uma shell React sem dados no HTML — `user_id` não está presente no source

### Por que a Mobile API e não o GraphQL?

Testamos o endpoint GraphQL (`POST www.instagram.com/graphql/query/` com `doc_id`). Problemas:

- **`doc_id` muda a cada 2-4 semanas** — Instagram rotaciona os IDs das queries GraphQL como medida anti-scraping
- **403 para todos os `doc_id` testados** — tanto `25981206651899035` (reels) quanto `10015901848480474` (media geral) retornaram 403 do Node.js
- A Mobile API (`/api/v1/clips/user/`) é mais estável porque é usada pelo app nativo, que tem milhões de usuários — mudar esse endpoint quebraria o app

### Por que SQLite como cache?

- **Zero config** — não precisa de Redis, Memcached, nem container extra
- **Persistente** — sobrevive a restarts do container (arquivo no volume Docker)
- **TTL de 1 hora** — evita bater no Instagram repetidamente para o mesmo perfil
- **Síncrono** — `better-sqlite3` é síncrono, sem async overhead pra operações simples de cache

Trade-off: não escala horizontalmente. Para este caso (ferramenta single-user), é mais que suficiente.

### Estratégias anti-bloqueio

| Estratégia | Implementação | Por que funciona |
|------------|---------------|------------------|
| Mobile User-Agent | `Instagram 275.0.0.27.98 Android` | Instagram trata requests mobile com menos restrições que web |
| Mobile App ID | `X-IG-App-ID: 567067343352427` | ID do app Android, diferente do web (`936619743392459`) |
| curl para profile info | `child_process.execFile('curl', ...)` | TLS fingerprint aceito pelo Instagram |
| Delays aleatórios | 1.5-3s entre requests de paginação | Simula comportamento humano, evita rate limit |
| Cache SQLite | TTL 1h por username | Evita requests repetidos — a maioria dos acessos é cache hit |
| `i.instagram.com` | Subdomínio mobile em vez de `www` | Rate limits separados do domínio web |

### Detecção de cross-post para Facebook

Cada reel inclui um campo `is_shared_to_fb` (boolean). A detecção usa o campo `has_shared_to_fb` retornado diretamente pela Mobile API do Instagram — é uma **flag nativa**, não heurística.

**Limitação:** nos testes, todos os reels retornaram `has_shared_to_fb: 0`, mesmo para perfis de marcas que provavelmente crosspostam. Possíveis explicações:

- O Instagram pode não expor esse dado para requests não-autenticados
- O cross-post pode acontecer do Facebook para o Instagram (e não o inverso), caso em que essa flag não se aplicaria
- Perfis profissionais podem usar o Meta Business Suite para publicar diretamente em ambas as plataformas, sem passar pelo mecanismo de "share to Facebook" que essa flag rastreia

A flag está implementada e funcional — se o Instagram retornar `1`, o card do reel mostra um badge "FB" azul. Mas na prática, a maioria dos reels públicos retorna `0`.

### Rate limiting

Rate limiter in-memory: máximo 10 requests por minuto por IP. Retorna `429 Too Many Requests` quando excedido. Protege o backend de abusos e reduz risco de ban no Instagram.

## API

### `GET /api/reels/:username`

**200 OK:**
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
      "comments": 1200,
      "caption": "Intruder alert! Murder Hornets eat bees...",
      "is_shared_to_fb": false
    }
  ]
}
```

| Status | Significado                           |
|--------|---------------------------------------|
| 200    | Sucesso (cache hit ou scrape novo)    |
| 400    | Username inválido                     |
| 404    | Perfil não encontrado ou privado      |
| 429    | Rate limit excedido                   |
| 500    | Erro no scraper                       |

## Riscos conhecidos

| Risco | Probabilidade | Impacto | Mitigação |
|-------|--------------|---------|-----------|
| **Rate limiting por IP** | Alta (após muitos requests seguidos) | Temporário — 429 por alguns minutos | Cache SQLite (TTL 1h), delays entre paginação, rate limiter no backend |
| **Endpoints mudam** | Média (a cada meses) | Alto — scraper para de funcionar | Parser recursivo que busca padrões genéricos no JSON em vez de paths fixos |
| **TLS fingerprinting mais agressivo** | Baixa | Alto — curl também seria bloqueado | Monitorar; alternativa seria usar proxy ou library com TLS customizável |
| **Mobile App ID invalidado** | Baixa (usado por milhões de devices) | Alto — requests rejeitados | Atualizar o App ID a partir de uma versão recente do app Android |
| **User-Agent bloqueado** | Baixa | Médio — fácil de atualizar | Trocar pela string UA de uma versão mais recente do app |
