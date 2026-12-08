#!/usr/bin/env bash
# Download the latest PokéBank CIA from GitHub Releases into web/3ds/.
# nginx serves that directory at /3ds/ so FBI can install it from a QR code.
# The CIA is not stored in git.
# Usage: scripts/fetch-3ds-cia.sh
set -euo pipefail
cd "$(dirname "$0")/.."
mkdir -p web/3ds
url="https://github.com/hunterstroud89/pokebank/releases/latest/download/PokeBank.cia"
tmp="web/3ds/PokeBank.cia.part"
curl -fL --retry 3 -o "$tmp" "$url"
mv "$tmp" web/3ds/PokeBank.cia
echo "Saved web/3ds/PokeBank.cia ($(wc -c < web/3ds/PokeBank.cia | tr -d ' ') bytes)."
