#!/bin/sh
# compila.sh <pasta com as fontes>: compila dentro do Linux e devolve o EBOOT.PBP a mesma pasta
export PSPDEV="${PSPDEV:-/usr/local/pspdev}"; export PATH="$PATH:$PSPDEV/bin"; F="$1"; B=$(mktemp -d) || exit 1; trap 'rm -rf "$B"' EXIT
command -v psp-gcc >/dev/null || { echo "psp-gcc nao encontrado (PSPDEV=$PSPDEV)"; exit 1; }
cp "$F"/* "$B"/ && cd "$B" && rm -f EBOOT.PBP && sed -i 's#"../../motor/#"#' *.h *.c && make -j"$(nproc)" > saida.txt 2>&1 || { grep -E "error|undefined|Error" saida.txt | head -30; exit 1; }
cp EBOOT.PBP "$F/EBOOT.PBP" && ls -l EBOOT.PBP
