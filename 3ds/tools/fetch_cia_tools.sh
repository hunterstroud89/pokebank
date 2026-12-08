#!/bin/sh
# Download bannertool and makerom into a directory on PATH.
# These are not in the devkitpro/devkitarm image.
set -eu
dest="${1:-/usr/local/bin}"
tmp="$(mktemp -d)"
trap 'rm -rf "$tmp"' EXIT
mkdir -p "$dest"
curl -fsSL -o "$tmp/bannertool.zip" \
    https://github.com/Epicpkmn11/bannertool/releases/download/v1.2.2/bannertool.zip
curl -fsSL -o "$tmp/makerom.zip" \
    https://github.com/3DSGuy/Project_CTR/releases/download/makerom-v0.19.0/makerom-v0.19.0-ubuntu_x86_64.zip
if command -v unzip >/dev/null 2>&1; then
    unzip -p "$tmp/bannertool.zip" linux-x86_64/bannertool > "$dest/bannertool"
    unzip -p "$tmp/makerom.zip" makerom > "$dest/makerom"
else
    python3 - "$tmp" "$dest" <<'PY'
import os, stat, sys, zipfile
tmp, dest = sys.argv[1], sys.argv[2]
pairs = (("bannertool.zip", "linux-x86_64/bannertool", "bannertool"),
         ("makerom.zip", "makerom", "makerom"))
for archive, member, out in pairs:
    data = zipfile.ZipFile(os.path.join(tmp, archive)).read(member)
    path = os.path.join(dest, out)
    with open(path, "wb") as handle:
        handle.write(data)
    os.chmod(path, os.stat(path).st_mode | stat.S_IEXEC)
PY
fi
chmod +x "$dest/bannertool" "$dest/makerom"
echo "installed bannertool and makerom in $dest"
