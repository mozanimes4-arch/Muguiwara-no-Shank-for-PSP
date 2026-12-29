# Muguiwara no Shank for PSP

Adaptação não oficial da campanha do Shank (Klei Entertainment, 2010) para a PSP.
Adaptação: **Nameless99_Afro, Malolo**.

**Este pacote não traz nada do jogo**: nem imagens, nem sons, nem filmes, nem fases, nem um executável pronto. Traz só código. Para jogar, você precisa da sua própria cópia do Shank para PC; os scripts leem essa cópia e montam a versão de PSP no seu computador.

[English instructions](README.md)

## O que é preciso

- **Shank** da Steam, instalado no PC
- **PSP 2000, 3000 ou Go** desbloqueada (a PSP 1000 não tem memória que chegue), com 550 MB livres
- Windows 10 ou 11, com 5 GB livres

Versões exatas de cada ferramenta e kit de desenvolvimento, espaço e memória: **[REQUISITOS.md](REQUISITOS.md)**.

## Montar (Windows)

Abra o PowerShell na pasta do pacote.

**1. Preparar o computador** (só na primeira vez; pergunta antes de cada instalação):

```powershell
powershell -ExecutionPolicy Bypass -File .\1_preparar.ps1
```

**2. Montar o jogo:**

```powershell
powershell -ExecutionPolicy Bypass -File .\2_montar.ps1
```

O script procura o Shank na Steam. Se não o achar, diga onde está:

```powershell
powershell -ExecutionPolicy Bypass -File .\2_montar.ps1 -Jogo "D:\Jogos\Shank"
```

Se parar a meio, corra outra vez: continua de onde ficou.

**3. Copiar:** ligue a PSP em modo USB e copie a pasta `PARA_A_PSP\PSP` para a raiz dela. Os comandos estão em `PARA_A_PSP\LEIA-ME.txt`.

## Linux e macOS (não testado)

Instale Python 3.9+, `pip install -r requisitos.txt`, Node.js, FFmpeg, Chrome ou Chromium e o [pspdev](https://github.com/pspdev/pspdev). Defina `PSPDEV` e corra `python3 montar.py --jogo "/pasta/do/Shank"`.

## Se algo falhar

- A mensagem diz qual o passo; os detalhes estão em `trabalho/registros/<passo>.txt`.
- «A pasta não tem todos os arquivos do Shank»: indique a pasta que tem dentro `bin`, `data` e `data-pc`. Na Steam: botão direito no Shank, *Gerenciar > Ver arquivos locais*, e copie esse caminho.
- «A cópia do jogo está incompleta»: na Steam, use *Propriedades > Arquivos instalados > Verificar integridade*.
- Aviso de arquivos diferentes: a sua edição não é igual à dos testes. A montagem tenta na mesma.

## Como funciona

```
a sua cópia da Steam --> extrair --> converter para a tela --> traduzir a lógica para C --> compilar --> EBOOT.PBP
```

1. **Conferir.** O `montar.py` acha o jogo e compara-o com o `original.json`, que só tem nomes, tamanhos e somas de controlo.
2. **Extrair.** Os scripts de `codigo/mugiwara_no_shanks` leem os formatos originais (fases, camadas, animações, interface, sons e filmes) para a pasta local `trabalho/`. A sua cópia não é alterada.
3. **Converter.** `codigo/portateis/ferramentas` junta e reduz os cenários para uma tela de 480 x 272, corta-os em páginas carregadas à medida que a câmera anda e guarda as imagens como texturas de 256 cores, na ordem de memória que a PSP lê mais depressa. O som passa a ADPCM e os filmes a imagens JPEG com 480 pontos de largura, 30 por segundo.
4. **Traduzir.** A lógica do jogo foi refeita primeiro em JavaScript, numa versão para navegador. O `js2c.js` passa-a para C, para o console correr código nativo.
5. **Compilar.** O C gerado, o motor comum (`codigo/portateis/motor`) e a parte própria do console (`codigo/portateis/psp/motor`: vídeo, som, comandos e gravações) são compilados com o pspdev (`psp-gcc`), num `EBOOT.PBP`.

## O que foi testado

- Jogado numa PSP Go real. O último registro de velocidade recebido dela, de uma versão antes, deu cerca de 55 quadros por segundo na primeira fase.
- 111 pontos da campanha dão o mesmo resultado nas versões de PSP e 3DS.
- A montagem completa foi feita do zero, a partir de uma cópia original, num PC com Windows. Não foram testados: a busca automática na Steam noutros PCs, Linux e macOS.

## Antes de publicar ou partilhar

- **Nunca** inclua `trabalho/`, `PARA_A_PSP/` nem o `EBOOT.PBP`: têm material do jogo. O `.gitignore` já os deixa de fora.
- Corra `python confere_pacote.py --jogo "pasta do Shank"`.

Shank é uma obra e marca da Klei Entertainment. Este projeto não é da Klei nem tem o apoio dela.
