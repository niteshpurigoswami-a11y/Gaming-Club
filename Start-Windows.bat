@echo off
cd /d "%~dp0"
py -3.12 -m venv .venv
if errorlevel 1 goto fail
.venv\Scripts\python -m pip install aiohttp==3.14.5
if errorlevel 1 goto fail
.venv\Scripts\python demo.py
:fail
pause
