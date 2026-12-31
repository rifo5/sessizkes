@echo off
setlocal EnableExtensions DisableDelayedExpansion
chcp 65001 >nul
title SessizKes
cd /d "%~dp0"

if not exist "sunucu.mjs" (
  echo.
  echo  Program dosyalari bulunamadi.
  echo  ZIP dosyasinin icinden actiysan once klasoru disari cikar, sonra bu dosyayi tekrar ac.
  goto hata
)
node -e "process.exit(parseInt(process.versions.node) < 20 ? 1 : 0)" >nul 2>nul
if errorlevel 1 (
  echo.
  echo  Node.js 20 ya da ustu bulunamadi. https://nodejs.org adresinden LTS surumunu kur,
  echo  sonra bu dosyayi tekrar ac. Baska bir sey kurman gerekmez.
  goto hata
)

rem Kurulacak paket yok, dogrudan acilir
node sunucu.mjs %*
if errorlevel 1 goto hata
exit /b 0

:hata
echo.
if not defined SESSIZKES_SESSIZ pause
exit /b 1
