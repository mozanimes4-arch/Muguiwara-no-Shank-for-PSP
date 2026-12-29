# Muguiwara no Shank for PSP

Unofficial PSP adaptation of the single-player campaign of **Shank** (Klei Entertainment, 2010).
Adaptation by **Nameless99_Afro, Malolo**.

[Instruções em português](LEIA-ME.md)

> **This repository contains nothing from the game**: no art, sound, music, movies or levels, and no ready-made `EBOOT.PBP`. It is code only. You need your own PC copy of Shank. The scripts read that copy, without changing it, and build the PSP version on your computer.

## What you get

- The 10 single-player levels, with movies, music, bosses, weapons, grapples and grenades
- Three save slots, chapter select, and easy, normal and hard difficulty
- Menus in Portuguese and English (*Definições > Idioma*)

## What you need

- **Shank** for PC, installed from Steam (your own copy)
- A homebrew-enabled **PSP 2000, 3000 or Go** with 550 MB free (the PSP 1000 does not have enough memory)
- Windows 10 or 11 with 5 GB free

Exact versions of every tool and development kit, disk space and memory: **[REQUIREMENTS.md](REQUIREMENTS.md)**.

## Build it (Windows)

Download this repository (*Code > Download ZIP*), extract it, and open PowerShell in that folder.

**1. Prepare the computer** (first time only):

```powershell
powershell -ExecutionPolicy Bypass -File .\1_preparar.ps1
```

It installs whatever is missing: Python, Node.js, FFmpeg and a small private Linux (WSL) holding the pspdev compiler. It asks before each one; answer `S` or `Y`.

**2. Build the game:**

```powershell
powershell -ExecutionPolicy Bypass -File .\2_montar.ps1
```

It looks for Shank in your Steam library. If it cannot find it, say where it is:

```powershell
powershell -ExecutionPolicy Bypass -File .\2_montar.ps1 -Jogo "D:\Games\Shank"
```

Expect 10 to 60 minutes, depending on the PC. If it stops, run it again and it resumes where it left off.

**3. Install:** Connect the PSP over USB and copy `PARA_A_PSP\PSP` to its root. Start it from Game > Memory Stick / System Storage.

Controls are listed in [COMO_JOGAR.txt](COMO_JOGAR.txt) (in Portuguese).

## How it works

```
your Steam copy --> extract --> convert for the PSP --> translate the logic to C --> compile --> EBOOT.PBP
```

1. **Check.** `montar.py` finds the game and compares it with `original.json`, which holds only file names, sizes and checksums.
2. **Extract.** The scripts in `codigo/mugiwara_no_shanks` read the original formats (levels, layers, animations, interface, sound banks, movies) into a local folder, `trabalho/`.
3. **Convert.** `codigo/portateis/ferramentas` flattens and shrinks the scenery for a 480 x 272 screen, cuts it into pages that are streamed as the camera moves, and stores art as 256-colour textures in the memory order the PSP reads fastest. Sound becomes ADPCM and movies become 480-pixel-wide JPEG frames at 30 per second.
4. **Translate.** The game logic was rebuilt in JavaScript as a browser version first. `js2c.js` translates it to C, so the handheld runs native code instead of a script interpreter.
5. **Compile.** The generated C, the shared engine (`codigo/portateis/motor`) and the PSP layer (`codigo/portateis/psp/motor`: video, sound, controls, saves) are compiled with pspdev (`psp-gcc`) into an `EBOOT.PBP`.

| Folder | Contents |
|---|---|
| `codigo/mugiwara_no_shanks` | Browser version of the logic, and the extractors |
| `codigo/portateis/ferramentas` | Converters and the JavaScript-to-C translator |
| `codigo/portateis/motor` | Engine shared by the handheld versions |
| `codigo/portateis/psp/motor` | PSP-specific code |

## Tested
<p align="center">
  <img src="01_4a_adega.jpg" width="24%">
  <img src="02_1c_frigorifico.jpg" width="24%">
  <img src="03_1a_faroeste.jpg" width="24%">
  <img src="04_2b_bordel.jpg" width="24%">
</p>

<p align="center">
  <img src="05_2c_zona_vermelha.jpg" width="24%">
  <img src="06_1b_trem.jpg" width="24%">
  <img src="foto_real_1.jpg" width="24%">
  <img src="foto_real_2.jpg" width="24%">
</p>
- Played on a real PSP Go. The last speed log received from it, one version earlier, showed about 55 frames per second in the first level.
- 111 checkpoints across the campaign give the same result in the PSP and 3DS versions.
- The whole build was run from scratch from an original copy on one Windows PC. Not tested: automatic Steam detection on other PCs, Linux and macOS.

## If something fails

- The message names the step; details are in `trabalho/registros/<step>.txt`.
- "This folder is missing files of the game": give the folder that has `bin`, `data` and `data-pc` inside. In Steam, right-click Shank, then *Manage > Browse local files*, and copy that path.
- Incomplete copy: in Steam, use *Properties > Installed Files > Verify integrity*.
- A warning about different files means your edition is not the one used for testing. The build still tries.

**Linux and macOS (untested).** Install Python 3.9+, `pip install -r requisitos.txt`, Node.js, FFmpeg, Chrome or Chromium, and [pspdev](https://github.com/pspdev/pspdev) (set `PSPDEV`). Then run `python3 montar.py --jogo "/path/to/Shank"`.

## Do not share the result

`trabalho/`, `PARA_A_PSP/` and the built `EBOOT.PBP` contain material from your copy of the game and are for your own use. `.gitignore` keeps them out of the repository. `python confere_pacote.py --jogo "path to Shank"` checks that no original file has slipped in.

## Credits

Shank is a work and trademark of Klei Entertainment. This is an unofficial adaptation, not affiliated with or endorsed by Klei or the console maker.
