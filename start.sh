
#!/usr/bin/env bash
set -Eeuo pipefail

PROJECT_DIR="$HOME/online-board-game"
DOCKER_DIR="$PROJECT_DIR/docker"

cd "$DOCKER_DIR"

echo "======================================"
echo "   ONLINE BOARD GAME - STARTUP"
echo "======================================"

# Check whether Docker is installed
if ! command -v docker &>/dev/null; then
    echo "ERROR: Docker is not installed."
    exit 1
fi

# Ensure Docker daemon is running
if ! sudo docker info &>/dev/null; then
    echo "Starting Docker service..."
    sudo systemctl start docker
fi

# Start all services defined in Docker Compose
echo "Starting Docker containers..."
sudo docker compose up -d

# Display current container status
echo ""
echo "Container status:"
sudo docker compose ps

echo ""
echo "======================================"
echo "   Startup command completed!"
echo "======================================"

