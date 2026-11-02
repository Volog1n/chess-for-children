@echo off
chcp 65001 >nul
title SHAHMATY - lokalnyy server
cd /d "%~dp0"

if not exist "%~dp0venv\Scripts\python.exe" (
    echo [OPASHIBKA] Net venv. Sozdayte: py -3.11 -m venv venv
    pause
    exit /b 1
)

rem Otkryvaem brauzer, zatem podnimaem server na 8000 porte
start "" http://localhost:8000/index.html
"%~dp0venv\Scripts\python.exe" -m http.server 8000

rem Server rabotaet, poka okno otkryto. Zakryli okno = server ostanovlen.
