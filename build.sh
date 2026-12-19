
#!/usr/bin/env bash
set -Eeuo pipefail

PROJECT_DIR="$HOME/online-board-game"
DOCKER_DIR="$PROJECT_DIR/docker"

echo "======================================"
echo "   ONLINE BOARD GAME - BUILD"
echo "======================================"

# Check project directory
if [ ! -d "$DOCKER_DIR" ]; then
    echo "ERROR: Docker directory not found."
    exit 1
fi

cd "$DOCKER_DIR"

# Check Docker availability
if ! command -v docker &>/dev/null; then
    echo "ERROR: Docker is not installed."
    exit 1
fi

# Start Docker daemon if necessary
if ! sudo docker info &>/dev/null; then
    echo "Starting Docker service..."
    sudo systemctl start docker
fi

# Rebuild images and start containers
echo ""
echo "[1/3] Building Docker images..."
sudo docker compose build

echo ""
echo "[2/3] Starting containers..."
sudo docker compose up -d

echo ""
echo "[3/3] Checking container status..."
sudo docker compose ps

echo ""
echo "======================================"
echo "   BUILD COMPLETED"
echo "======================================"

