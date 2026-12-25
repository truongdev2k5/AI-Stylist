$ErrorActionPreference = 'Stop'
Set-Location -LiteralPath $PSScriptRoot
$mattingProcess = $null
try {
    $node = Get-Command node -ErrorAction Stop
    $npm = Get-Command npm.cmd -ErrorAction Stop
    & $node.Source -e 'process.exit(Number(process.versions.node.split(".")[0]) < 24 ? 1 : 0)'
    if ($LASTEXITCODE -ne 0) { throw 'Node.js 24 or newer is required.' }
    if (!(Test-Path -LiteralPath 'node_modules\.bin\vite.cmd')) {
        Write-Host 'Installing dependencies...'
        & $npm.Source ci
        if ($LASTEXITCODE -ne 0) { throw 'npm ci failed.' }
    }
    $matting = Join-Path $PSScriptRoot 'tools\matting'
    $python = Join-Path $matting '.venv\Scripts\python.exe'
    $model = Join-Path $matting 'models\sam2.1_hiera_large.pt'
    $parser = Join-Path $matting 'models\parser\config.json'
    $running = $false
    try {
        $health = Invoke-RestMethod 'http://127.0.0.1:8765/health' -TimeoutSec 2
        $running = $health.service -eq 'ai-stylist-matting'
    } catch {}
    if (!$running -and (Test-Path -LiteralPath $python) -and
        (Test-Path -LiteralPath $model) -and (Test-Path -LiteralPath $parser)) {
        $mattingProcess = Start-Process -FilePath $python -ArgumentList 'server.py' -WorkingDirectory $matting -WindowStyle Hidden -PassThru
        for ($i = 0; $i -lt 20; $i++) {
            Start-Sleep -Milliseconds 500
            try {
                $health = Invoke-RestMethod 'http://127.0.0.1:8765/health' -TimeoutSec 1
                if ($health.service -eq 'ai-stylist-matting') { $running = $true; break }
            } catch {}
            if ($mattingProcess.HasExited) { break }
        }
    }
    if ($running) { Write-Host 'Local matting service ready.' }
    else { Write-Host 'Using browser matting (MODNet). Local setup is optional.' }
    Write-Host 'Starting AI Stylist. Keep this window open.'
    & $npm.Source run dev -- --host 127.0.0.1 --open
    if ($LASTEXITCODE -ne 0) { throw 'Vite failed.' }
} catch {
    Write-Host $_.Exception.Message
    exit 1
} finally {
    if ($mattingProcess -and !$mattingProcess.HasExited) {
        Stop-Process -Id $mattingProcess.Id -ErrorAction SilentlyContinue
    }
}
