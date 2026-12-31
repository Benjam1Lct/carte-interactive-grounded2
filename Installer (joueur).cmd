@echo off
chcp 65001 >nul
title Installation - Petit client Grounded 2
cd /d "%~dp0"
if not exist "carte\installer-joueur.mjs" goto archive
call :node
if defined NODE "%NODE%" -e "process.exit(+process.versions.node.split('.')[0]>=20?0:1)"
if defined NODE if errorlevel 1 set "NODE="
if defined NODE goto python
echo Il manque Node.js, version 20 ou plus : c'est le moteur gratuit qui fait tourner le petit client.
choice /C ON /N /M "L'installer depuis le catalogue officiel de Windows (winget) ? [O/N] "
if errorlevel 2 goto manque
winget install --id OpenJS.NodeJS.LTS -e --source winget
call :node
if not defined NODE goto manque
:python
"%NODE%" --input-type=module -e "import('./carte/jeu.mjs').then(j=>process.exit(j.trouvePython()?0:1))"
if not errorlevel 1 goto go
echo.
echo Il manque Python 3 : il sert a dessiner le chemin dans le jeu.
choice /C ON /N /M "L'installer depuis le catalogue officiel de Windows (winget) ? [O/N] "
if errorlevel 2 goto manque
winget install --id Python.Python.3.12 -e --source winget --scope user
:go
"%NODE%" "carte\installer-joueur.mjs" %*
echo.
pause
exit /b
:node
set "NODE="
for /f "delims=" %%i in ('where node 2^>nul') do if not defined NODE set "NODE=%%i"
if not defined NODE if exist "%ProgramFiles%\nodejs\node.exe" set "NODE=%ProgramFiles%\nodejs\node.exe"
exit /b 0
:manque
echo.
echo Installation arretee. Tu peux installer ces programmes toi-meme, puis relancer :
echo   Node.js : https://nodejs.org
echo   Python  : https://www.python.org/downloads/
pause
exit /b 1
:archive
echo Decompresse d'abord tout le dossier (clic droit, Extraire tout), puis relance Installer.
pause
exit /b 1
