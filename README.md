# prelegal
A platform for drafting common legal agreements

> **🚧 Status: Work in progress**
>
> This project is under active development. Expected completion is **December 18, 2026**, one week from December 11, 2026.

## Run

Requires Docker. The app runs at http://localhost:8000 and starts with a fresh SQLite database each time.

```bash
scripts/start-mac.sh        # or start-linux.sh, start-windows.ps1
scripts/stop-mac.sh         # or stop-linux.sh, stop-windows.ps1
```

## Layout

- `frontend/` - Next.js app, built as a static export (`frontend/out`)
- `backend/` - FastAPI app (uv project): `/api/*` routes, SQLite database, serves the frontend
- `templates/` - Common Paper agreement templates; `documents.json` lists the supported documents, their parties and the fields to fill in
