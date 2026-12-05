@echo off
setlocal
cd /d "%~dp0"
where python >nul 2>nul
where py >nul 2>nul && set "ATS_PY=py"
if not defined ATS_PY set "ATS_PY=python"
if not exist "backend\venv\Scripts\python.exe" (
  %ATS_PY% -m venv backend\venv || goto fail
)
"backend\venv\Scripts\python.exe" -m pip install -r backend\requirements.txt || goto fail
if exist "%ProgramFiles%\nodejs\npm.cmd" set "PATH=%ProgramFiles%\nodejs;%PATH%"
pushd frontend
call npm.cmd ci
set "ATS_EXIT=%ERRORLEVEL%"
popd
if not "%ATS_EXIT%"=="0" goto fail
echo Setup complete. Run start-local.bat.
exit /b 0
:fail
echo Setup failed. Check that Node.js and Python are available and package registries are reachable.
exit /b 1
