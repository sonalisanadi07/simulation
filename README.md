# Simulator Platform

A full-stack interactive simulation platform with two auto-detected modes:

- **Visual / Physics** — Claude generates a self-contained HTML5 canvas or p5.js simulation rendered in a sandboxed iframe
- **Human Interaction** — Live chat with a Claude-powered AI character (negotiations, interviews, debates, etc.) with post-session coaching feedback

## Tech Stack

- **Frontend:** React + Vite, axios
- **Backend:** Node.js + Express, axios (Anthropic API proxy)
- **AI:** Claude Sonnet 4.6 (`claude-sonnet-4-6`)

## Setup

### 1. Backend

```bash
cd backend
cp .env.example .env
# Edit .env and set your ANTHROPIC_API_KEY
npm install
npm run dev
```

The backend runs on `http://localhost:3001`.

### 2. Frontend

```bash
cd frontend
npm install
npm run dev
```

The frontend runs on `http://localhost:5173` and proxies `/api` requests to the backend.

## Usage

1. Type a simulation prompt in the centered input bar
2. The app auto-detects the mode:
   - Keywords like *negotiat*, *conversation*, *interview*, *debate*, *sales*, *persuad*, *conflict*, *roleplay* → **Human Interaction**
   - Everything else → **Visual / Physics**
3. A mode indicator badge shows which mode is active
4. For interaction sims, chat with the AI character, then click **End & Get Feedback** for a structured coaching report

## API Endpoints

| Method | Path | Description |
|--------|------|-------------|
| GET | `/api/health` | Health check |
| POST | `/api/detect-mode` | Detect simulation mode from prompt |
| POST | `/api/visual` | Generate visual simulation HTML |
| POST | `/api/interaction/start` | Start interaction session |
| POST | `/api/interaction/message` | Send chat message |
| POST | `/api/interaction/feedback` | Generate coaching report |

## Security

- `ANTHROPIC_API_KEY` is stored only in `backend/.env`
- All Anthropic API calls are proxied through the Express backend
- Visual simulations render in a sandboxed iframe (`allow-scripts allow-same-origin`)
