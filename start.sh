#!/bin/bash
echo "✅ MediConnect is running!"
# Start All Services
# Usage: bash start.sh

set -e
ROOT="$(cd "$(dirname "$0")" && pwd)"
cd "$ROOT"

echo ""
echo "🚀 Starting MediConnect AI Local Stack..."
echo ""

# 1. Start backend services (DB + Redis + Backend)
echo "🐳 Starting Docker services (DB, Redis, Backend)..."
docker-compose up -d db redis backend
echo "   Waiting for backend to be ready..."
sleep 8
curl -s http://localhost:8000/health | python3 -c "import sys,json; d=json.load(sys.stdin); print('   ✅ Backend:', d['status'])" 2>/dev/null || echo "   ⚠️ Backend not ready yet, continuing..."

echo ""
echo "🌐 Starting frontend dev server..."

# ensure the frontend hits the local backend when launching via vite
export VITE_API_BASE_URL=http://localhost:8000

echo ""

# 2. Start the unified frontend in background
cd "$ROOT/frontend"
npm install # Ensure dependencies are installed
npm run dev -- --port 3000 &
FRONTEND_PID=$!

cd "$ROOT"

sleep 3
echo ""
echo "╔═══════════════════════════════════════════════════════╗"
echo "║           MediConnect AI — All Services Running         ║"
echo "╠══════════════════════════════════════════════════════╣"
# echo "----------------------------------------------------"
# echo "MediConnect: http://localhost:3000"
# echo "FastAPI:     http://localhost:8000/docs"
# echo "WhatsApp:    http://localhost:8080"
# echo "----------------------------------------------------"
echo "║     (ASHA, Doctor, & Health Officer Dashboard)        ║"
echo "╚═══════════════════════════════════════════════════════╝"
echo ""
echo "Press Ctrl+C to stop the frontend server."
echo ""

# Wait and clean up on exit
trap "echo ''; echo 'Stopping frontend...'; kill $FRONTEND_PID 2>/dev/null; echo 'Done.'" EXIT INT TERM
wait $FRONTEND_PID
