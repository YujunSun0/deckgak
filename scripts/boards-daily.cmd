@echo off
rem 윈도우 예약 작업이 매일 19:00에 부른다(PC가 꺼져 있으면 그날은 건너뜀). 등록: scripts\boards-task.ps1
cd /d "%~dp0.."
if not exist .cap mkdir .cap
echo ===== %date% %time% >> .cap\boards-daily.log
call npm run -s boards -- 40 >> .cap\boards-daily.log 2>&1
