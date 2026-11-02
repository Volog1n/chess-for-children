@echo off
chcp 65001 >nul
title OZVOCHKA SHAHMATY - Silero TTS
cd /d "%~dp0"

echo ============================================================
echo   OZVOCHKA PRILOZHENIYA GOLOMOM SILERO
echo ============================================================
echo.

if not exist "%~dp0venv\Scripts\python.exe" (
    echo [OPASHIBKA] Net venv. Sozdayte: py -3.11 -m venv venv
    pause
    exit /b 1
)

echo Python nayden:
"%~dp0venv\Scripts\python.exe" --version
echo.

echo Skrip generacii golosa:
echo   generate_voices.py
echo.
echo Pervyy zapusk skachayet model Silero ^(okolo 100-200 MB^).
echo Podozhdite, ne zakryvayte okno.
echo ------------------------------------------------------------
echo.

"%~dp0venv\Scripts\python.exe" generate_voices.py

echo.
echo ============================================================
echo  Gotovo. Okno mozhno zakryt.
echo  Zatem otkroyte index.html v brauzere.
echo ============================================================
pause
