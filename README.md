# NSWI153 Repository

# Team-011 Web Project — Kompletná špecifikácia

---

## Prehľad

Monitorini je full-stack webová aplikácia na monitorovanie projektov a služieb. Skladá sa z React frontend-u (Nginx), Deno backend-u, MongoDB databázy a monitoring služby. Umožňuje vytvárať projekty, pridávať monitory (ping/website), sledovať ich stav, vizualizovať históriu a spravovať dáta cez REST API.

---

## Štruktúra projektu

```
team-011/
│
├── backend/              # Deno backend API (REST + GraphQL)
├── frontend/             # React frontend (Vite, Nginx)
├── mongo-database/       # MongoDB + seed script
├── monitoring-service/   # Monitorovanie endpointov
├── docs/                 # API špecifikácia (OpenAPI)
├── docker-compose.yml    # Orchestrácia služieb
└── .env                  # Konfigurácia prostredia
```

---

## Frontend

- **Technológie:** React 19, Vite, Nginx
- **Dockerfile:**  
  - Build: Node.js 20-alpine, `npm ci`, `npm run build`
  - Serve: Nginx 1.27-alpine, custom config, healthcheck
- **Routing:** React Router (`src/App.jsx`)
- **Funkcie:**  
  - Pristup na landing page, zoznam projektov, detail projektu, vytvorenie/úprava projektu, detail monitoru
  - Filtrovanie, stránkovanie, triedenie projektov/monitorov
  - Vizualizácia histórie monitorov (graf, kalendár, tabuľka)
- **Štýly:** Moderný dizajn, responzívne, tmavý/light režim, burger menu
- **API komunikácia:**  
  - `src/api/projects.js` — CRUD projekty
  - `src/api/monitors.js` — CRUD monitory, statusy, badge
- **Konfigurácia:**  
  - Proxy na backend (`vite.config.js`)
  - Prettier, ESLint, .gitignore, .dockerignore

---

## Backend

- **Technológie:** Deno 2.x, TypeScript
- **Dockerfile:**  
  - Build: denoland/deno:2.4.3
  - CMD: `deno run --watch --allow-net --allow-env --allow-read --allow-import src/main.ts`
- **Funkcie:**  
  - REST API pre projekty, monitory, statusy
  - GraphQL endpoint
  - Validácia vstupov, error handling
  - DI container, modularizácia
- **Testy:**  
  - `tests/` — unit/integration testy handlerov

---

## Monitoring Service

- **Technológie:** Node.js/TypeScript
- **Dockerfile:**  
  - Build: monitoring-service/Dockerfile
- **Funkcie:**  
  - Periodické monitorovanie endpointov (ping, website)
  - Ukladanie výsledkov do MongoDB
  - Konfigurácia intervalu cez env (`MONITOR_POLLING_INTERVAL`)

---

## MongoDB

- **Dockerfile:**  
  - Build: mongo:8.0.12-noble
  - Seed: `init-mongo/seed-script.js`
- **Konfigurácia:**  
  - Root user, heslo, názov DB z `.env`
  - Volume: `mongo_data:/data/db`

---

## Docker Compose

- **Služby:** frontend, backend, monitor-service, mongo
- **Prepojenie:**  
  - Frontend proxy na backend
  - Backend komunikuje s MongoDB
  - Monitor-service komunikuje s backendom a MongoDB
- **Healthcheck:**  
  - Nginx, backend, mongo
- **Env variables:**  
  - Porty, MongoDB credentials, polling interval

---

## .env

```properties
HTTP_MAIN_PORT=8080
HTTP_FRONTEND_PORT=8081
HTTP_BACKEND_PORT=8082
MONGO_ROOT_USERNAME=rootUser
MONGO_ROOT_PASSWORD=source123
MONGO_DATABASE_NAME=monitordb
MONITOR_POLLING_INTERVAL=30000
PRODUCTION=true
```

---

## API Špecifikácia

- **OpenAPI:** [`docs/api.yaml`](docs/api.yaml)
- **Hlavné endpointy:**
  - `/api/v1/projects` — CRUD projekty
  - `/api/v1/projects/:id/monitors` — CRUD monitory
  - `/api/v1/projects/:pid/monitors/:mid/status` — statusy monitorov
  - `/api/v1/projects/:pid/monitors/:mid/badge` — badge URL
- **Autentifikácia:** Zatiaľ bez, možnosť rozšírenia
- **Error handling:** Štruktúrované JSON odpovede

---

## Spustenie

1. **Klonuj repozitár:**
   ```powershell
   git clone https://gitlab.mff.cuni.cz/teaching/nswi153/2024-25/team-011.git
   cd team-011
   ```

2. **Spusti všetko cez Docker Compose:**
   ```powershell
   docker-compose up --build
   ```

3. **Prístup:**
   - Frontend: [http://localhost:8080/]
   - API: podľa OpenAPI špecifikácie

---

## Vývoj

- **Frontend:**  
  ```powershell
  cd frontend
  npm install
  npm run dev
  ```
- **Backend:**  
  ```powershell
  cd backend
  deno run --allow-net --allow-env --allow-read src/main.ts
  ```
- **Monitoring service:**  
  ```powershell
  cd monitoring-service
  npm install
  npm run start
  ```

---

## Licencia

Projekt je určený pre výučbové účely (NSWI153, MFF UK).

---

## Vyhotovili

Vyhotovili: Erik Leššo a Jakub Maťa

---