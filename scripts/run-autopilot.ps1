param(
    [int]$MaxIterations = 10,
    [int]$MaxMinutes = 45,
    [int]$TaskTimeoutSec = 420,
    [int]$MaxSameTaskRetries = 2
)

$ErrorActionPreference = "Stop"
$deadline = (Get-Date).AddMinutes($MaxMinutes)
New-Item -ItemType Directory -Force -Path ".claude/runs" | Out-Null

$lastTask = ""
$sameTaskCount = 0

function Get-CurrentTask([string]$planPath) {
    $text = Get-Content $planPath -Raw
    $m = [regex]::Match($text, '\*\*Current task\*\*\s*\|\s*([^|\r\n]+)')
    if ($m.Success) { return $m.Groups[1].Value.Trim() }
    return ""
}

function Get-SkillPrefix([string]$task) {
    if ($task -match '^(3\.2|3\.3|3\.4)\b') { return "/poker-audio-mix " }
    if ($task -match '^(4\.1|7\.)\b') { return "/threejs-postprocessing " }
    return ""
}

for ($i = 1; $i -le $MaxIterations; $i++) {
    if ((Get-Date) -ge $deadline) {
        Write-Host "STOP: Time budget ($MaxMinutes min) reached." -ForegroundColor Yellow
        break
    }

    $task = Get-CurrentTask "docs/plan.md"
    if ([string]::IsNullOrWhiteSpace($task)) {
        Write-Host "STOP: Could not read MARKER current task." -ForegroundColor Red
        break
    }

    if ($task -eq $lastTask) {
        $sameTaskCount++
        if ($sameTaskCount -gt $MaxSameTaskRetries) {
            Write-Host "STOP: Stuck on task '$task' after $MaxSameTaskRetries retries." -ForegroundColor Red
            break
        }
    } else {
        $lastTask = $task
        $sameTaskCount = 0
    }

    $skillPrefix = Get-SkillPrefix $task
    $logFile = ".claude/runs/iter-$i-$(Get-Date -Format 'HHmmss').log"

    $prompt = @"
${skillPrefix}Read docs/plan.md MARKER, git log -5, and git status only.
Execute ONLY the current unblocked task ($task) toward M1.
Hard rules:
1. Human gates (1.6 Y9, 3.5 Y4, 6.2 Y6, 6.3 Y7, 6.4 Y8) or [!] tasks: do NOT edit code; print BLOCKED_HUMAN and exit.
2. Testing budget (follow docs/plan.md "How much to test"):
   - Rules/server/protocol/docs: npm test + npm run typecheck only (no browser).
   - While working on visuals: 1280x720 single-check max; do NOT rerun passing browser checks.
   - End of visual task: shots.mcp.js quick only. End of phase: full + multitab.mcp.js.
   - Never weaken architecture.test.ts or director.test.ts.
3. Anti-loop: if the same error repeats twice, revert the bad edit, record the blocker in docs/plan.md MARKER, commit if clean, and print STUCK_LOOP.
4. Finish: commit with a clear message, update task checkbox/MARKER/session log in docs/plan.md. If M1 is complete, print M1_DONE.
"@

    Write-Host "=== [$i/$MaxIterations] Task: $task | Retry: $sameTaskCount | Skill: '$skillPrefix' ===" -ForegroundColor Cyan

    $psi = New-Object System.Diagnostics.ProcessStartInfo
    $psi.FileName = "claude"
    $psi.Arguments = "-p `"$($prompt.Replace('"','\"'))`" --permission-mode acceptEdits"
    $psi.RedirectStandardOutput = $true
    $psi.RedirectStandardError = $true
    $psi.UseShellExecute = $false
    $psi.CreateNoWindow = $true

    $proc = [System.Diagnostics.Process]::Start($psi)
    $finished = $proc.WaitForExit($TaskTimeoutSec * 1000)

    if (-not $finished) {
        try { $proc.Kill($true) } catch {}
        Write-Host "STOP: Task '$task' exceeded $TaskTimeoutSec s timeout." -ForegroundColor Red
        break
    }

    $stdout = $proc.StandardOutput.ReadToEnd()
    $stderr = $proc.StandardError.ReadToEnd()
    $combined = $stdout + "`n" + $stderr
    Set-Content -Path $logFile -Value $combined -Encoding UTF8

    if ($combined -match "BLOCKED_HUMAN|M1_DONE|STUCK_LOOP") {
        $matched = ($matches[0])
        Write-Host "STOP: Exit signal -> $matched (log: $logFile)" -ForegroundColor Yellow
        break
    }

    if ($proc.ExitCode -ne 0) {
        Write-Host "WARN: claude exited $($proc.ExitCode) on '$task' (log: $logFile)" -ForegroundColor DarkYellow
    }
}
