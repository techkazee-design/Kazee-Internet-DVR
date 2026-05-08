@echo off
echo.
echo  Kazee Internet DVR — Deploy
echo  ============================
echo.

:: Add git to PATH
set PATH=%PATH%;C:\Program Files\Git\bin

:: Build frontend
echo [1/3] Building frontend...
cd frontend
call npm install --silent
call npm run build
cd ..

:: Git push
echo [2/3] Pushing to GitHub...
git add .
set /p msg="Enter commit message (or press Enter for 'Update'): "
if "%msg%"=="" set msg=Update
git commit -m "%msg%"
git push

echo.
echo [3/3] Done! Railway will auto-deploy in ~2 minutes.
echo       Check: https://railway.app/dashboard
echo.
pause
