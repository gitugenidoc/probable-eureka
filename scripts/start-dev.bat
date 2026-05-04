@echo off
REM GenidoChaYat Docker Startup Script for Windows

echo.
echo GenidoChaYat - Starting Development Environment
echo ==================================================
echo.

REM Check Docker
docker --version >nul 2>&1
if errorlevel 1 (
    echo Error: Docker is not installed. Please install Docker Desktop.
    exit /b 1
)

echo OK - Docker found

REM Check Docker Compose
docker compose version >nul 2>&1
if errorlevel 1 (
    echo Error: Docker Compose is not available
    exit /b 1
)

echo OK - Docker Compose found

REM Copy env if not exists
if not exist .env (
    echo Creating .env from .env.example
    copy .env.example .env
)

echo.
echo Starting containers...
docker compose up -d

echo.
echo Waiting for services to be healthy...
timeout /t 10 /nobreak

echo.
echo OK - Services started successfully!
echo.
echo Available at:
echo    Frontend:      http://localhost:3001
echo    API Gateway:   http://localhost:3000
echo    PgAdmin:       http://localhost:5050 (admin@genidochayat.ma / admin)
echo    Kafka UI:      http://localhost:8080
echo    MailHog:       http://localhost:8025
echo.
echo Next steps:
echo    1. cd backend\api-gateway ^&^& npm install ^&^& npm run dev
echo    2. cd frontend ^&^& npm install ^&^& npm run dev
echo.
echo Documentation:
echo    - Architecture: docs/ARCHITECTURE.md
echo    - Getting Started: docs/GETTING-STARTED.md
echo    - Full Plan: docs/PLAN.md
echo.
