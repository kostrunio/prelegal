#!/usr/bin/env bash
# Stops and removes the Prelegal container.
set -euo pipefail
docker rm -f prelegal
echo "Prelegal stopped"
