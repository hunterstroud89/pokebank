#!/bin/sh
# Pack pokebank.cia. Run this from the 3ds/ directory, with bannertool and
# makerom on PATH. The elf and smdh must already exist.
set -eu
cd "$(dirname "$0")/.."
mkdir -p build
bannertool makebanner -i assets/banner.png -a assets/banner.wav -o build/banner.bnr
makerom -f cia -o pokebank.cia -elf pokebank.elf -rsf pokebank.rsf -icon pokebank.smdh \
    -banner build/banner.bnr -exefslogo -target t
echo "built pokebank.cia"
