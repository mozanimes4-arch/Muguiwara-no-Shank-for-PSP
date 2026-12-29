# Requisitos

[English](REQUIREMENTS.md) · [Voltar ao LEIA-ME](LEIA-ME.md)

O `1_preparar.ps1` confere tudo o que está nesta lista e propõe instalar o que faltar. Esta página é para quem quer saber exatamente o que é, ou prefere instalar à mão.

## 1. O jogo

Uma cópia do **Shank** para PC, da Steam (cerca de 2 GB instalado). O `original.json` lista os 1.271 arquivos de que a montagem precisa, com tamanhos e somas de controlo, e o `montar.py` confere-os primeiro.

## 2. Computador

|  | Necessário | Testado em |
|---|---|---|
| Sistema | Windows 10 ou 11, 64 bits | Windows 11 Pro 22H2 (10.0.22621) |
| Processador | x86 de 64 bits | AMD Ryzen 3 3200G, 4 núcleos |
| Memória | 8 GB sugeridos | 14 GB utilizáveis |
| Espaço livre | 5 GB, mais as ferramentas: cerca de 1 GB para o Linux privado com o pspdev | SSD |
| Internet | Só para baixar as ferramentas | — |
| Permissões | Direitos de administrador uma vez, só se o WSL ainda não estiver ligado; o script mostra os dois comandos e é preciso reiniciar | — |

Medido no PC de teste, montando do zero com 4 passos ao mesmo tempo:

- Tempo: **14 minutos**
- Maior tamanho da pasta de montagem: **1,6 GB**
- Pico de memória da montagem: **2,5 GB**

Os 8 GB são uma sugestão com base nessa medição; não foi testado num PC com 8 GB. Para gastar menos memória, reduza os passos simultâneos: `.\2_montar.ps1 -Processos 2`.

## 3. Ferramentas gerais

| Ferramenta | Mínimo | Versão testada | Instalada por |
|---|---|---|---|
| [Python](https://www.python.org/) | 3.9 | 3.12.10 | winget `Python.Python.3.12` |
| [numpy](https://numpy.org/) | 1.26 | 2.5.5, 2.6.0 | pip |
| [Pillow](https://python-pillow.org/) | 10.1 | 13.0.0 | pip |
| [Node.js](https://nodejs.org/) | — | 26.13.0 (LTS) | winget `OpenJS.NodeJS.LTS` |
| [FFmpeg (ffmpeg + ffprobe)](https://ffmpeg.org/) | — | 9.1 | winget `Gyan.FFmpeg` |
| [Microsoft Edge / Google Chrome](https://www.microsoft.com/edge) | — | Edge 159.0.4402.78 | Windows |
| [Windows PowerShell](https://learn.microsoft.com/powershell/) | — | 5.1 | Windows |

"—" quer dizer que não foi determinado um mínimo; use uma versão atual. O navegador só é usado em segundo plano, no seu PC, para desenhar as letras e a interface.

## 4. Kit de desenvolvimento (PSP)

O `1_preparar.ps1` cria um Linux pequeno e privado, chamado `shank-psp`, só para o compilador. Não mexe noutras distribuições do WSL.

| Componente | Versão testada |
|---|---|
| [WSL 1 (Windows Subsystem for Linux)](https://learn.microsoft.com/windows/wsl/) | — |
| [Ubuntu Base](https://cdimage.ubuntu.com/ubuntu-base/releases/24.04/release/) | 24.04.5 LTS, amd64 |
| [pspdev](https://github.com/pspdev/pspdev/releases/tag/v20261203) | v20261203 |
| [psp-gcc (Allegrex)](https://github.com/pspdev/gcc) | 15.2.0 |
| [binutils (Allegrex)](https://github.com/pspdev/binutils-gdb) | 2.44 |
| [newlib (Allegrex)](https://github.com/pspdev/newlib) | 4.6.0 |
| [PSPSDK](https://github.com/pspdev/pspsdk) | 6958d67 (2026-12-03) |
| [GNU Make](https://www.gnu.org/software/make/) | 4.3 |

### Downloads conferidos pelo script

Um arquivo só é usado se o SHA-256 for o esperado:

| Arquivo | SHA-256 |
|---|---|
| `ubuntu-base-24.04.5-base-amd64.tar.gz` | `e77b6f10c2590cef872b33ee9f635a0e3fd1f57fb074c0e52b5c7f56147a0c86` |
| `pspdev-ubuntu-latest-x86_64.tar.gz` | `31a0ce300f9d8551fb0687a6272459216015dbdfabc2ecbfddb1ac4ce1e7d6b0` |

## 5. Console

|  |  |
|---|---|
| Modelo | PSP 2000, 3000 ou Go. A PSP 1000 tem pouca memória |
| Firmware | Personalizado, capaz de correr homebrew |
| Espaço livre | 550 MB |
| Cabo | USB, para copiar os arquivos |
| Testado em | PSP Go |

## 6. Conferir as suas versões

```powershell
python --version
```

```powershell
node --version
```

```powershell
ffmpeg -version
```

```powershell
wsl.exe -d shank-psp -u root -- /usr/local/pspdev/bin/psp-gcc --version
```

## 7. O que não foi testado

- Outros PCs além do de cima, Windows 10, Linux e macOS
- Instalar o Node.js e ligar o WSL com o `1_preparar.ps1`; ambos já estavam no PC de teste. O Python, o numpy, o FFmpeg, o Linux privado e o pspdev foram removidos e instalados de novo pelo script em 2026-12-29 (5 min 25 s), e a montagem completa terminou depois em 16 minutos
- WSL 2, que o script só tenta se o WSL 1 não estiver disponível
- Versões diferentes das listadas
