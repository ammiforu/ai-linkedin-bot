# schedule_bot.ps1 - Automated AI LinkedIn Bot Execution
$botDir = $PSScriptRoot
if (-not $botDir) { $botDir = "D:\ai-linkedin-bot" }

$nodePath = "C:\Program Files\nodejs\node.exe"

# Log start time
$timestamp = Get-Date -Format 'yyyy-MM-dd HH:mm:ss'
Add-Content -Path "$botDir\scheduler_history.log" -Value "Bot started at $timestamp"

# Run the bot
Set-Location $botDir
try {
    & $nodePath index.js >> "$botDir\scheduler_output.log" 2>&1
    $exitCode = $LASTEXITCODE
    Add-Content -Path "$botDir\scheduler_history.log" -Value "Bot finished with exit code $exitCode at $(Get-Date -Format 'yyyy-MM-dd HH:mm:ss')"
} catch {
    Add-Content -Path "$botDir\scheduler_history.log" -Value "CRITICAL ERROR: $($_.Exception.Message) at $(Get-Date -Format 'yyyy-MM-dd HH:mm:ss')"
}
