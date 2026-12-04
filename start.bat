@echo off
REM Windows launcher - requires Python 3.10+ (python.org). No other installs needed.
cd /d "%~dp0"
python run.py %*
pause
