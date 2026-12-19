
#!/usr/bin/env bash
set -Eeuo pipefail

cd "$HOME/online-board-game/docker"

echo "Stopping Online Board Game services..."

sudo docker compose down

echo "All project containers stopped."

