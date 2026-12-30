@echo off
chcp 65001 >nul
title Mise a jour de la carte
set "NODE="
for /f "delims=" %%i in ('where node 2^>nul') do if not defined NODE set "NODE=%%i"
if not defined NODE if exist "%ProgramFiles%\nodejs\node.exe" set "NODE=%ProgramFiles%\nodejs\node.exe"
if not defined NODE echo Node.js est introuvable : lance Installer.cmd.& pause & exit /b 1
cd /d "%~dp0essai"
echo Ferme le jeu et la carte avant de continuer.
pause
"%NODE%" maj.mjs
pause
