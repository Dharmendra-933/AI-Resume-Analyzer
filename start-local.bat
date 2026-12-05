@echo off
setlocal
cd /d "%~dp0"
if exist "%ProgramFiles%\nodejs\npm.cmd" set "PATH=%ProgramFiles%\nodejs;%PATH%"
if not exist "backend\venv\Scripts\python.exe" goto setup
if not exist "frontend\node_modules\next\package.json" goto setup
start "TalentFreelancer ATS API" /d "%~dp0backend" cmd /k "venv\Scripts\python.exe app.py"
start "TalentFreelancer ATS frontend" /d "%~dp0frontend" cmd /k "npm.cmd run dev"
echo Frontend http://localhost:3000
echo API http://localhost:5000/api/health
exit /b 0
:setup
echo Run setup.bat first to install the project dependencies.
exit /b 1
