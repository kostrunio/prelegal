# Build the frontend as static files.
FROM node:26-slim AS frontend
WORKDIR /app
COPY templates templates
COPY frontend/package.json frontend/package-lock.json frontend/
RUN cd frontend && npm ci
COPY frontend frontend
RUN cd frontend && npm run build

# Run the FastAPI backend, which also serves the static frontend.
FROM ghcr.io/astral-sh/uv:python3.12-bookworm-slim
ENV UV_COMPILE_BYTECODE=1 UV_LINK_MODE=copy
WORKDIR /app/backend
COPY backend/pyproject.toml backend/uv.lock backend/.python-version ./
RUN uv sync --locked --no-dev --no-install-project
COPY backend .
RUN uv sync --locked --no-dev
COPY templates /app/templates
COPY --from=frontend /app/frontend/out /app/frontend/out
ENV STATIC_DIR=/app/frontend/out DB_PATH=/app/backend/data/prelegal.db TEMPLATES_DIR=/app/templates
EXPOSE 8000
CMD ["uv", "run", "--no-sync", "uvicorn", "prelegal_backend.main:app", "--host", "0.0.0.0", "--port", "8000"]
