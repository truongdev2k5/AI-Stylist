$ErrorActionPreference='Stop'
Set-Location -LiteralPath $PSScriptRoot
function Invoke-CheckedPython { param([string]$Executable,[string[]]$Arguments) & $Executable @Arguments; if($LASTEXITCODE -ne 0){throw "Lệnh thất bại: $Executable"} }
if(!(Test-Path -LiteralPath '.venv\Scripts\python.exe')) { & py -3.12 -m venv .venv; if($LASTEXITCODE -ne 0){throw 'Cần Python 3.12 và Python Launcher'} }
$python=Join-Path $PSScriptRoot '.venv\Scripts\python.exe'
Invoke-CheckedPython $python @('-m','pip','install','--upgrade','pip')
Invoke-CheckedPython $python @('-m','pip','install','torch==2.5.1','torchvision==0.20.1','--index-url','https://download.pytorch.org/whl/cpu')
Invoke-CheckedPython $python @('-m','pip','install','-r','requirements.txt')
Invoke-CheckedPython $python @('prepare_models.py')
