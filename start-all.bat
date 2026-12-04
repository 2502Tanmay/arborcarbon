@echo off
setlocal
echo Starting ArborCarbon Urban Tree ^& Carbon Assessment Platform...
echo ===============================================================
echo Installing Python AI service dependencies (FastAPI, OpenCV)...
pushd "%~dp0ai-service-python"
python -m pip install -r requirements.txt
if errorlevel 1 (
    echo.
    echo ERROR: Could not install Python AI dependencies.
    echo Install them manually with: python -m pip install -r requirements.txt
    popd
    pause
    exit /b 1
)
start "Python AI Service" cmd /k "cd /d %~dp0ai-service-python && python server.py"
popd
timeout /t 2 /nobreak >nul
echo 1. Launching Spring Boot Backend on http://localhost:8080
start "Spring Boot Backend" cmd /k "cd /d %~dp0backend-spring && mvn spring-boot:run"
echo 2. Launching React + Vite Frontend on http://localhost:5173
start "React Frontend" cmd /k "cd /d %~dp0frontend-react && npm run dev"
echo ===============================================================
echo When ready, open your browser at: http://localhost:5173
echo Python AI health check: http://127.0.0.1:8001/health
echo ===============================================================
endlocal
