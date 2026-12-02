@echo off
cd /d "C:\Users\PC\.gemini\antigravity\scratch\truck-tms-pro"
echo ====================================================
echo   Truck TMS Pro - Push branch home-v2 to GitHub
echo ====================================================
git add -A
git commit -m "Update from home PC"
git push -u origin home-v2
echo.
echo Done! Press any key to close...
pause >nul
