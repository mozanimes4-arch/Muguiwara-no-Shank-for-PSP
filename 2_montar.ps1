# Monta a versao de PSP. Uso: 2_montar.ps1 [-Jogo "C:\pasta\do\Shank"]
param([string]$Jogo, [int]$Processos, [switch]$DoZero)
$A = @('-X', 'utf8', "$PSScriptRoot\montar.py"); if ($Jogo) { $A += '--jogo', $Jogo.TrimEnd('\') }; if ($Processos) { $A += '--processos', $Processos }; if ($DoZero) { $A += '--do-zero' }
python @A; exit $LASTEXITCODE
