# Requirements

[Português](REQUISITOS.md) · [Back to README](README.md)

`1_preparar.ps1` checks everything in this list and offers to install what is missing. This page is for anyone who wants to know exactly what that is, or prefers to install it by hand.

## 1. The game

A copy of **Shank** for PC from Steam (about 2 GB installed). `original.json` lists the 1,271 files the build needs, with sizes and checksums, and `montar.py` checks them first.

## 2. Computer

|  | Needed | Tested on |
|---|---|---|
| System | Windows 10 or 11, 64-bit | Windows 11 Pro 22H2 (10.0.22621) |
| Processor | 64-bit x86 | AMD Ryzen 3 3200G, 4 cores |
| Memory | 8 GB suggested | 14 GB usable |
| Free disk space | 5 GB, plus the tools: about 1 GB for the private Linux with pspdev | SSD |
| Internet | Only to download the tools | — |
| Permissions | Administrator rights once, only if WSL is not enabled yet; the script shows the two commands and a restart is needed | — |

Measured on the test PC, building from nothing with 4 parallel steps:

- Time: **14 minutes**
- Largest size of the build folder: **1.6 GB**
- Peak memory used by the build: **2.5 GB**

The 8 GB figure is a suggestion based on that measurement; it was not tested on a PC with 8 GB. For less memory use, lower the number of parallel steps: `.\2_montar.ps1 -Processos 2`.

## 3. General tools

| Tool | Minimum | Tested version | Installed by |
|---|---|---|---|
| [Python](https://www.python.org/) | 3.9 | 3.12.10 | winget `Python.Python.3.12` |
| [numpy](https://numpy.org/) | 1.26 | 2.5.5, 2.6.0 | pip |
| [Pillow](https://python-pillow.org/) | 10.1 | 13.0.0 | pip |
| [Node.js](https://nodejs.org/) | — | 26.13.0 (LTS) | winget `OpenJS.NodeJS.LTS` |
| [FFmpeg (ffmpeg + ffprobe)](https://ffmpeg.org/) | — | 9.1 | winget `Gyan.FFmpeg` |
| [Microsoft Edge / Google Chrome](https://www.microsoft.com/edge) | — | Edge 159.0.4402.78 | Windows |
| [Windows PowerShell](https://learn.microsoft.com/powershell/) | — | 5.1 | Windows |

"—" means no minimum has been determined; use a current version. The browser is only used in the background, on your own PC, to draw letters and interface art.

## 4. PSP development kit

`1_preparar.ps1` creates a small private Linux named `shank-psp` just for the compiler. It does not touch other WSL distributions.

| Component | Tested version |
|---|---|
| [WSL 1 (Windows Subsystem for Linux)](https://learn.microsoft.com/windows/wsl/) | — |
| [Ubuntu Base](https://cdimage.ubuntu.com/ubuntu-base/releases/24.04/release/) | 24.04.5 LTS, amd64 |
| [pspdev](https://github.com/pspdev/pspdev/releases/tag/v20261203) | v20261203 |
| [psp-gcc (Allegrex)](https://github.com/pspdev/gcc) | 15.2.0 |
| [binutils (Allegrex)](https://github.com/pspdev/binutils-gdb) | 2.44 |
| [newlib (Allegrex)](https://github.com/pspdev/newlib) | 4.6.0 |
| [PSPSDK](https://github.com/pspdev/pspsdk) | 6958d67 (2026-12-03) |
| [GNU Make](https://www.gnu.org/software/make/) | 4.3 |

### Downloads checked by the script

A file is used only if its SHA-256 matches:

| File | SHA-256 |
|---|---|
| `ubuntu-base-24.04.5-base-amd64.tar.gz` | `e77b6f10c2590cef872b33ee9f635a0e3fd1f57fb074c0e52b5c7f56147a0c86` |
| `pspdev-ubuntu-latest-x86_64.tar.gz` | `31a0ce300f9d8551fb0687a6272459216015dbdfabc2ecbfddb1ac4ce1e7d6b0` |

## 5. Console

|  |  |
|---|---|
| Model | PSP 2000, 3000 or Go. The PSP 1000 has too little memory |
| Firmware | Custom firmware able to run homebrew |
| Free space | 550 MB |
| Cable | USB, to copy the files |
| Tested on | PSP Go |

## 6. Check your versions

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

## 7. What has not been tested

- PCs other than the one above, Windows 10, Linux and macOS
- Installing Node.js and enabling WSL with `1_preparar.ps1`; both were already on the test PC. Python, numpy, FFmpeg, the private Linux and pspdev were removed and installed again by the script on 2026-12-29 (5 min 25 s), and the full build then finished in 16 minutes
- WSL 2, which the script tries only if WSL 1 is not available
- Versions other than the ones listed
