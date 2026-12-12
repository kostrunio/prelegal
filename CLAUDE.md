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
When writing code to make calls to LLMs, use your Cerebras skill to use LiteLLM via OpenRouter to the `openrouter/openai/gpt-oss-120b` model with Cerebras as the only inference provider (fallbacks off, so requests never silently go to another provider). You should use Structured Outputs so that you can interpret the results and populate fields in the legal document.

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

- **PL-2** (done): Common Paper templates in `templates/`, listed in `catalog.json`.
- **PL-3** (done): Mutual NDA creator with live preview and PDF download (generalised to every document in PL-6).
- **PL-4** (done): V1 foundation.
  - Backend: `backend/src/prelegal_backend/` - `main.py` (`/api/health`, `/api/chat`, mounts the static frontend at `/`), `db.py` (recreates `users` table on startup). Env vars `DB_PATH`, `STATIC_DIR`.
  - Frontend: fake sign-in at `/` (any email and password, no auth, nothing stored), document creator at `/create/`.
- **PL-5** (done): AI chat drafts the agreement; nothing is stored server side.
- **PL-8** (done): AI chat reliability. Model `openai/gpt-oss-120b` with Cerebras pinned (`allow_fallbacks: False`): `meta/muse-ember-1.1:free` had no Cerebras endpoint, so OpenRouter silently used Google or Meta. Dates and terms start blank, because the AI never asked about prefilled values. Signing dates show as `[blank]` but are a `signing` row that `countBlanks` skips.
- **PL-6** (done): all 11 document types (the NDA cover page and standard terms count as one).
  - `templates/documents.json`: per document its id, name, description, standard terms file, two parties (`role` and who they are) and key-term fields with descriptions. Each party also gets 4 generated fields: `<Role>` (company name), `<Role> Signatory Name`, `<Role> Signatory Title`, `<Role> Notice Address`. A backend test checks every term a template references has a field.
  - Backend: `documents.py` loads the spec (env var `TEMPLATES_DIR`, default `templates/`); `chat.py` has the model return `{reply, documentId, updates: [{name, value}]}` and merges only known updates server side (a `"none"` never drops the chosen document; switching documents starts empty). When a document is first chosen the model is asked again with its fields so details from the same message are kept; updates from both asks are merged. The prompt lists the fields still blank, which the model needs to track what is missing.
  - Frontend: `lib/documents/` (`parse.ts` nested clauses for all templates, `build.ts` generated cover page), `components/Document{Creator,Chat,Preview,Pdf}.tsx`. The NDA uses the same generated cover page as the others.
- **PL-7** (done): users, saved documents and polish.
  - Backend: `auth.py` (`/api/auth/{signup,signin,signout,me}`, salted `hashlib.scrypt`, random token in the `sessions` table sent as an HttpOnly `session` cookie; `CurrentUser` dependency gives 401), `history.py` (`/api/documents` list/get/create/update, scoped to the user, 404 for others' documents). `/api/chat` requires sign-in. `db.get_db` uses `check_same_thread=False` (FastAPI runs the dependency and endpoint in different threads) and `Depends(get_db, scope="function")` so the commit happens before the response is sent.
  - Frontend: `/` sign in / create account (`AuthForm`), `/documents/` saved documents (`DocumentList`), `/create/?id=N` reopens one with its chat. `SignedIn` loads `/api/auth/me` and redirects to `/` on 401. A document is saved (POST, then PUT) whenever a reply leaves no blanks; switching document type starts a new one; the first save moves the URL to `?id=N`. `Disclaimer` on the auth page, dashboard, preview and PDF.
  - E2E tests sign up a unique user per test (`e2e/helpers.ts`), since they share one database.

Testing:
```bash
cd backend && uv run pytest             # backend tests; one calls the real model if OPENROUTER_API_KEY is set
cd frontend && npm test                 # vitest unit tests
cd frontend && npm run test:e2e         # Playwright against the static build served by FastAPI on :3100, AI chat mocked
```
