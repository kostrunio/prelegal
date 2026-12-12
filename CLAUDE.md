# Prelegal Project
## Overview
This is a SaaS product to allow users to draft legal agreements based on templates in the templates/ directory. The user can carry AI chat in order to establish what document they want and how to fill the fields. The available documents are covered in the catalog.json file in the project root, included here:

@catalog.json

Current state: see "Implementation status" at the end of this file.

## Development process

When instructed to build a feature:
1. Use your Atlassian tools to read the feature instructions from Jira
2. Develop the feature - do not skip any step from the feature-dev 7 step process
3. Thoroughly test the feature with unit tests and integration tests and fix any issues
4. Submit a PR using github tools
5. When start working on Jira ticket move it In Progress, when create PR - to Review and if merge PR - to Done

## AI design
When writing code to make calls to LLMs, use your Cerebras skill to use LiteLLM via OpenRouter to the `openrouter/meta/muse-ember-1.1:free` model with Cerebras as the inference provider. You should use Structured Outputs so that you can interpret the results and populate fields in the legal document.

There is an OPENROUTER_API_KEY in the .env file in the project root.

## Technical design

The entire project is packaged into one Docker container (multi-stage `Dockerfile`).  
The backend is in backend/, a uv project using FastAPI.  
The frontend is in frontend/, a Next.js app built as a static export (`frontend/out`) and served by FastAPI.  
The database is SQLite, created from scratch each time the app starts, with a users table for sign up and sign in.  
Start/stop scripts in scripts/:  
```bash
# Mac
scripts/start-mac.sh #Start
scripts/stop-mac.sh  #Stop

# Linux
scripts/start-linux.sh #Start
scripts/stop-linux.sh  #Stop

# Windows
scripts/start-windows.ps1 #Start
scripts/stop-windows.ps1  #Stop
```

Backend available at http://localhost:8000

## Color scheme

- Acent Yellow: #ecad0a
- Blue Primary: #209dd7
- Purple Secondary: #753991 (submit buttons)
- Dark Navy: #032147 (headings)
- Gray Text: #888888

## Implementation status

- **PL-3** (done): Mutual NDA creator - live preview and PDF download, built from `templates/Mutual-NDA*.md` (its form was replaced by the chat in PL-5).
- **PL-4** (done): V1 foundation.
  - Backend: `backend/src/prelegal_backend/` - `main.py` (`/api/health`, `/api/chat`, mounts the static frontend at `/`), `db.py` (recreates `users` table on startup). Env vars `DB_PATH`, `STATIC_DIR`.
  - Frontend: fake sign-in at `/` (any email and password, no auth, nothing stored), NDA creator at `/nda/`.
- **PL-5** (done): AI chat replaces the NDA form.
  - Backend: `chat.py` (LiteLLM -> OpenRouter -> Cerebras, structured output `ChatTurn {reply, fields}`) behind `POST /api/chat`. The request carries the full chat history, current fields and today's date; the AI returns all fields every turn. Nothing is stored server side.
  - Frontend: `components/NdaChat.tsx`, `lib/chat.ts`; the AI's fields replace the NDA values that drive the preview and PDF.
- Not yet: real sign up / sign in against the users table, documents other than the Mutual NDA.

Testing:
```bash
cd backend && uv run pytest             # backend tests; one calls the real model if OPENROUTER_API_KEY is set
cd frontend && npm test                 # vitest unit tests
cd frontend && npm run test:e2e         # Playwright against the static build served by FastAPI on :3100, AI chat mocked
```
