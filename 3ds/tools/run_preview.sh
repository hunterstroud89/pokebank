#!/bin/sh
# Build the host preview, serve sample JSON, and write PNG frames.
set -eu
cd "$(dirname "$0")/.."
out="${1:-/tmp/pokebank-preview}"
mkdir -p "$out" build
gcc -std=gnu11 -Wall -Wextra -Wno-unused-function -O2 -D_GNU_SOURCE \
    -Iinclude -o build/update_test \
    source/jsonutil.c source/update.c host/update_test.c
./build/update_test
export POKEBANK_CONFIG="$out/config.ini"
rm -f "$POKEBANK_CONFIG"
gcc -std=gnu11 -Wall -Wextra -Wno-unused-function -fno-strict-aliasing -O2 -D_GNU_SOURCE \
    -Iinclude -Ihost -Ithird_party \
    -o build/preview \
    source/jsonutil.c source/model.c source/sprite.c source/font_data.c source/icon.c source/sound.c source/app.c \
    host/http_posix.c host/config_posix.c host/draw_soft.c host/preview.c -lm
python3 tools/mock_server.py --port 8765 &
pid=$!
trap 'kill "$pid" 2>/dev/null || true' EXIT
ready=0
i=0
while [ "$i" -lt 25 ]; do
    if python3 -c 'import socket; socket.create_connection(("127.0.0.1", 8765), 1).close()' 2>/dev/null; then
        ready=1
        break
    fi
    i=$((i + 1))
    sleep 0.2
done
if [ "$ready" != 1 ]; then
    echo "mock server did not start" >&2
    exit 1
fi
./build/preview --host 127.0.0.1:8765 --out "$out"
python3 tools/ppm_to_png.py "$out"
