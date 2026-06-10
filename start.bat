@echo off
title TG Clicker Mini App Local Server
set RUNNING_FROM_START_APP=true
echo ==========================================================
echo   TG Clicker Local Mini App - Dev Starter
echo ==========================================================
echo   - Dev API backend will run on port 5000
echo   - Vite frontend will run on port 8888
echo   - Admin Panel will run on port 8889 (and auto-open)
echo   - Default user account is configured as "Test User 8888"
echo ==========================================================
echo.
echo Starting servers concurrently...
npm run dev
pause
