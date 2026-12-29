# Instala o que falta para montar o jogo. Pergunta antes de cada instalacao.
$ErrorActionPreference = 'Stop'; $env:WSL_UTF8 = 1; $D = 'shank-psp'; $falhou = $false
function Pergunta($t) { (Read-Host "$t [S/N]") -match '^[sSyY]' }
function Tem($c) { [bool](Get-Command $c -ErrorAction SilentlyContinue) }
function Corre-Python { & python @args 2>$null; $LASTEXITCODE -eq 0 }
function Instala($nome, $id) { if (-not (Tem winget)) { Write-Host "Falta $nome. Instale a mao."; return }; if (Pergunta "Falta $nome. Instalar com o winget?") { winget install --id $id -e --source winget } }
$py = $false; try { $py = [bool](Corre-Python -c 'import sys; sys.exit(sys.version_info < (3, 9))') } catch {}
if (-not $py) { Instala 'Python 3.12' 'Python.Python.3.12' }
if (-not (Tem node)) { Instala 'Node.js' 'OpenJS.NodeJS.LTS' }
if (-not (Tem ffmpeg)) { Instala 'FFmpeg' 'Gyan.FFmpeg' }
$env:Path = [Environment]::GetEnvironmentVariable('Path', 'Machine') + ';' + [Environment]::GetEnvironmentVariable('Path', 'User')
try { $lib = [bool](Corre-Python -c 'import numpy, PIL') } catch { $lib = $false }
if (-not $lib -and (Pergunta 'Faltam as bibliotecas numpy e pillow. Instalar com o pip?')) { python -m pip install -r "$PSScriptRoot\requisitos.txt" }

# compilador da PSP: um Linux pequeno (WSL 1), so para isto
# wsl.exe -e: sem -e, o Linux trocava o $1 dos comandos por nada antes de os correr
function Linux { $p = $ErrorActionPreference; $ErrorActionPreference = 'Continue'; try { & wsl.exe -d $D -u root -e @args 2>&1 | ForEach-Object { "$_" -replace "`0", '' } } catch { "$_" } finally { $ErrorActionPreference = $p } }
function Tem-Compilador { Linux sh -c 'export PATH=$PATH:/usr/local/pspdev/bin; command -v make && echo | psp-gcc -x c -c - -o /dev/null' | Out-Null; $LASTEXITCODE -eq 0 }
function Tem-Linux { Linux true | Out-Null; $LASTEXITCODE -eq 0 }
if (-not (Tem-Compilador)) {
  $p = $ErrorActionPreference; $ErrorActionPreference = 'Continue'; wsl.exe --status 2>$null | Out-Null; $temWsl = $LASTEXITCODE -eq 0; $ErrorActionPreference = $p
  if (-not $temWsl) { Write-Host "O Windows ainda nao tem o WSL ligado. Abra o PowerShell como administrador e corra estes dois comandos; depois reinicie o PC e corra este script outra vez:`n  dism.exe /online /enable-feature /featurename:Microsoft-Windows-Subsystem-Linux /all /norestart`n  wsl.exe --install --no-distribution"; exit 1 }
  if (Pergunta 'Falta o compilador da PSP. Baixar 210 MB (Ubuntu e pspdev, dos sites oficiais) e criar um Linux so para ele?') {
    $B = "$PSScriptRoot\baixados"; New-Item -ItemType Directory -Force $B | Out-Null; $ProgressPreference = 'SilentlyContinue'
    $L = @(@('https://cdimage.ubuntu.com/ubuntu-base/releases/24.04/release/ubuntu-base-24.04.5-base-amd64.tar.gz', 'e77b6f10c2590cef872b33ee9f635a0e3fd1f57fb074c0e52b5c7f56147a0c86'), @('https://github.com/pspdev/pspdev/releases/download/v20261203/pspdev-ubuntu-latest-x86_64.tar.gz', '31a0ce300f9d8551fb0687a6272459216015dbdfabc2ecbfddb1ac4ce1e7d6b0'))
    foreach ($x in $L) { $f = "$B\" + ($x[0] -split '/')[-1]
      if (-not (Test-Path $f) -or (Get-FileHash $f).Hash -ne $x[1]) { Write-Host "a baixar $($x[0])"; Invoke-WebRequest $x[0] -OutFile $f -UseBasicParsing }
      if ((Get-FileHash $f).Hash -ne $x[1]) { Write-Host "ERRO: $f veio diferente do esperado. Nao vou usar."; exit 1 } }
    $ErrorActionPreference = 'Continue'
    if (-not (Tem-Linux)) {
      Write-Host 'a criar o Linux / creating the Linux'
      foreach ($v in 1, 2) { $r = (wsl.exe --import $D "$env:USERPROFILE\$D-linux" "$B\ubuntu-base-24.04.5-base-amd64.tar.gz" --version $v 2>&1 | Out-String) -replace "`0", ''; if (Tem-Linux) { break }; Write-Host "WSL $v`: $r" }
      if (-not (Tem-Linux)) { Write-Host 'ERRO ao criar o Linux; a razao esta acima. / Could not create the Linux; see the reason above.'; exit 1 } }
    # os comandos vao num arquivo, com finais de linha do Linux
    $S = @('set -e', 'cd "$(dirname "$0")"; B="$PWD"; mkdir -p /usr/local; cd /usr/local', 'echo "a desempacotar o pspdev / unpacking pspdev"; tar xzf "$B/pspdev-ubuntu-latest-x86_64.tar.gz"', 'echo "a instalar as bibliotecas / installing libraries"; export DEBIAN_FRONTEND=noninteractive; apt-get update -qq', 'apt-get install -y -qq --no-install-recommends make libgmp10 libmpc3 libmpfr6 libisl23 libreadline8t64 libusb-0.1-4 zlib1g > /dev/null')
    [IO.File]::WriteAllText("$B\instala.sh", ($S -join "`n") + "`n")
    $m = '/mnt/' + $B.Substring(0, 1).ToLower() + $B.Substring(2).Replace('\', '/')
    Linux sh "$m/instala.sh" | Out-Host
    if ($LASTEXITCODE) { Write-Host 'ERRO ao instalar o compilador; a razao esta acima. Pode correr este script outra vez. / Could not install the compiler; see the reason above. It is safe to run this script again.'; exit 1 }
  }
}
if (-not (Tem-Compilador)) { Write-Host 'Falta: compilador da PSP / Missing: PSP compiler'; $falhou = $true }
foreach ($c in 'python', 'node', 'ffmpeg', 'ffprobe') { if (-not (Tem $c)) { Write-Host "Falta: $c (se acabou de instalar, feche esta janela e abra outra)"; $falhou = $true } }
if ($falhou) { exit 1 }; Write-Host "`nTudo pronto. Corra agora 2_montar.ps1"
