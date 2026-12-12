#!/usr/bin/env bash
# Builds the Prelegal image and starts it at http://localhost:8000.
set -euo pipefail
cd "$(dirname "$0")/.."

docker build -t prelegal .
docker rm -f prelegal >/dev/null 2>&1 || true
env_args=""
[ -f .env ] && env_args="--env-file .env"
docker run -d --name prelegal -p 8000:8000 $env_args prelegal
echo "Prelegal is running at http://localhost:8000"
