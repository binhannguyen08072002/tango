@echo off
rem Dong goi Tango thanh ung dung Windows va tao loi tat tren man hinh nen (chi tiet: build.ps1).
rem Go ung dung: build.cmd -Uninstall
powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0build.ps1" %*
if errorlevel 1 pause
