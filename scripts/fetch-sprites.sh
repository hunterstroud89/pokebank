#!/usr/bin/env bash
# Downloads the Pokémon, shiny and Poké Ball sprites used by the web UI from the
# PokeAPI/sprites repository into web/img/. The images are not stored in git.
# Usage: scripts/fetch-sprites.sh
set -euo pipefail
cd "$(dirname "$0")/.."
BASE="https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites"
MANIFEST="scripts/sprite-manifest.txt"
JOBS="${JOBS:-8}"

fetch_one() {
  local rel="$1" remote out
  case "$rel" in
    ball/*) remote="$BASE/items/${rel#ball/}" ;;
    *)      remote="$BASE/$rel" ;;
  esac
  out="web/img/$rel"
  [ -s "$out" ] && return 0
  mkdir -p "$(dirname "$out")"
  curl -fsSL --retry 3 -o "$out.part" "$remote" && mv "$out.part" "$out"
}
export -f fetch_one
export BASE

grep -v '^[[:space:]]*$' "$MANIFEST" | xargs -P "$JOBS" -I{} bash -c 'fetch_one "$@"' _ {}
echo "Sprites are in web/img/ ($(find web/img -name '*.png' | wc -l | tr -d ' ') PNG files)."
