#!/bin/bash

# GenidoChaYat Docker Startup Script

set -e

echo "🚀 GenidoChaYat - Starting Development Environment"
echo "=================================================="

# Check Docker installation
if ! command -v docker &> /dev/null; then
    echo "❌ Docker is not installed. Please install Docker Desktop."
    exit 1
fi

echo "✓ Docker found"

# Check Docker Compose
if ! docker compose version &> /dev/null; then
    echo "❌ Docker Compose is not available"
    exit 1
fi

echo "✓ Docker Compose found"

# Copy env if not exists
if [ ! -f .env ]; then
    echo "📋 Creating .env from .env.example"
    cp .env.example .env
fi

echo "📦 Starting containers..."
docker compose up -d

echo ""
echo "⏳ Waiting for services to be healthy..."
sleep 10

echo ""
echo "✓ Services started successfully!"
echo ""
echo "📊 Available at:"
echo "   Frontend:      http://localhost:3001"
echo "   API Gateway:   http://localhost:3000"
echo "   PgAdmin:       http://localhost:5050    (admin@genidochayat.ma / admin)"
echo "   Kafka UI:      http://localhost:8080"
echo "   MailHog:       http://localhost:8025"
echo ""
echo "🔗 Next steps:"
echo "   1. cd backend/api-gateway && npm install && npm run dev"
echo "   2. cd frontend && npm install && npm run dev"
echo ""
echo "📖 Documentation:"
echo "   - Architecture: docs/ARCHITECTURE.md"
echo "   - Getting Started: docs/GETTING-STARTED.md"
echo "   - Full Plan: docs/PLAN.md"
echo ""
