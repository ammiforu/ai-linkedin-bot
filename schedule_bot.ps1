# schedule_bot.ps1 - Automated AI LinkedIn Bot Execution
$botDir = "C:\Users\ammif\ai-linkedin-bot"
$nodePath = "node" # Assuming node is in your PATH

# Run the bot
Set-Location $botDir
& $nodePath index.js >> "$botDir\scheduler_output.log" 2>&1

# Log execution time
Add-Content -Path "$botDir\scheduler_history.log" -Value "Bot executed at $(Get-Date -Format 'yyyy-MM-dd HH:mm:ss')"
