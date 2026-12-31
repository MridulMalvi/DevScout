# DevScout

An IT job aggregation platform that fetches and displays tech job listings across six domains - behind a secure authenticated dashboard.

## Tech Stack
- **Frontend:** React 18, Vite, Tailwind CSS, React Router v6
- **Backend:** Node.js, Express, MongoDB (Mongoose)
- **Auth:** JWT via httpOnly cookies (7-day sessions)
- **Jobs:** JSearch API (RapidAPI) · legacy scheduled refresh (opt-in) via `node-cron`

## Project Structure
```
DevScout/
├── client/          # React + Vite frontend
│   └── src/
│       ├── pages/   # Login, Register, Dashboard
│       ├── components/  # Navbar, JobCard, SearchFilters, Loader, ProtectedRoute
│       ├── context/ # AuthContext (login / register / logout)
│       └── api/     # Axios instance
└── server/          # Express backend
    ├── routes/      # /api/auth, /api/jobs
    ├── models/      # User, Job (Mongoose schemas)
    ├── middleware/  # JWT auth guard
    ├── cron/        # Job fetcher + seed script
    └── config/      # MongoDB connection
```

## Getting Started

### Prerequisites
- Node.js ≥ 18, MongoDB (local or Atlas)

### 1. Install dependencies

```bash
cd server && npm install
cd ../client && npm install
```

### 2. Configure environment

```bash
cd server
cp .env.example .env
```

```env
MONGO_URI=mongodb://localhost:27017/devscout
JWT_SECRET=your_random_secret_at_least_32_bytes
PORT=5000
CLIENT_URL=http://localhost:5173
RAPIDAPI_KEY=your_rapidapi_key   # optional — only needed for live fetching
RAPIDAPI_HOST=jsearch.p.rapidapi.com
```

### 3. Optional legacy sample seed (not visible in live job search)

```bash
cd server && npm run seed
```

### 4. Run

```bash
# Terminal 1 — backend
cd server && npm run dev

# Terminal 2 — frontend
cd client && npm run dev
```
Open [http://localhost:5173](http://localhost:5173) and register an account. Live discovery requires actual ingested jobs; illustrative legacy seed records are excluded. Ingestion is disabled by default. See [job ingestion configuration](docs/JOB_INGESTION.md) before enabling; the workflow and CLI both require explicit verified quotas.

## API Endpoints

| Method | Endpoint | Auth | Description |
|--------|----------|------|-------------|
| `POST` | `/api/auth/register` | — | Create account |
| `POST` | `/api/auth/login` | — | Login, sets cookie |
| `POST` | `/api/auth/logout` | — | Clears cookie |
| `GET`  | `/api/auth/me` | ✅ | Current user |
| `GET`  | `/api/jobs` | ✅ | Filtered, paginated jobs |
| `GET`  | `/api/health` | — | Health check |

**Job filters** (`GET /api/jobs`): `domain`, `type`, `remote`, `page`, `limit`

**Domains:** `SDE` · `Data Science` · `ML` · `AI` · `Cloud Computing` · `Cybersecurity`

## Scripts

| Directory | Command | Description |
|-----------|---------|-------------|
| `server/` | `npm run dev` | Start with hot-reload |
| `server/` | `npm run seed` | Seed sample job data |
| `client/` | `npm run dev` | Start Vite dev server |
| `client/` | `npm run build` | Production build |

## License
[Apache License 2.0](LICENSE)

## AI 2.0 development

See [IMPLEMENTATION_PLAN.md](IMPLEMENTATION_PLAN.md) and [migration runbook](docs/DATABASE_MIGRATION.md). Legacy API routes remain available with versioned aliases under `/api/v1`. `/api/health` checks process liveness; `/api/ready` checks database readiness. Run `npm ci && npm test` at the repository root (includes TypeScript compilation). The authenticated Resume workspace supports plain-text import, hash-based deduplication, editable confirmed skills, graduation/experience fields, project evidence, and deletion. PDF/DOCX, external AI and a dedicated candidate profile are still pending. PostgreSQL staging migration is not deployed.

The Match workspace provides a deterministic [compatibility baseline](docs/COMPATIBILITY.md) for a confirmed resume and a listing or pasted description. It is not an employer ATS score.

Application Tracker supports manual entry or tracked listings, eight stages with recorded transitions, notes, interview and follow-up dates, search, CSV export and observed conversion rates. Lists currently show the latest 200 records; export is capped at 2,000. No automatic external application or messages are sent.
