@echo off
chcp 65001 >nul
title Carte Grounded 2
set "NODE="
for /f "delims=" %%i in ('where node 2^>nul') do if not defined NODE set "NODE=%%i"
if not defined NODE if exist "%ProgramFiles%\nodejs\node.exe" set "NODE=%ProgramFiles%\nodejs\node.exe"
if not defined NODE echo Node.js est introuvable : lance Installer.cmd.& pause & exit /b 1
cd /d "%~dp0carte"
if not exist "donnees\monde.json" echo La carte n'est pas encore fabriquee : lance Installer.cmd.& pause & exit /b 1
echo Laisse cette fenetre ouverte pendant que tu utilises la carte.
set OUVRE=1
"%NODE%" serveur.mjs
if errorlevel 1 pause
