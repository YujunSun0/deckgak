# 배치 그림 읽기를 매일 19:00에 돌리는 윈도우 예약 작업을 만든다(무료 한도는 17:00에 새로 찬다).
# PC가 꺼져 있던 날은 나중에 몰아서 돌리지 않는다(StartWhenAvailable 끔).
$cmd = Join-Path $PSScriptRoot 'boards-daily.cmd'
$action = New-ScheduledTaskAction -Execute 'cmd.exe' -Argument "/c `"$cmd`""
$trigger = New-ScheduledTaskTrigger -Daily -At '19:00'
$settings = New-ScheduledTaskSettingsSet -AllowStartIfOnBatteries -DontStopIfGoingOnBatteries -ExecutionTimeLimit (New-TimeSpan -Hours 2)
Register-ScheduledTask -TaskName 'deckgak-boards' -Action $action -Trigger $trigger -Settings $settings -Description '덱각: 영상 배치 그림 읽기' -Force | Out-Null
Get-ScheduledTask -TaskName 'deckgak-boards' | Select-Object TaskName, State
