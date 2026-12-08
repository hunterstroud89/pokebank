#!/usr/bin/env python3
"""Tiny HTTP stand-in for the PokéBank web UI.

Routes and JSON shapes match web/app.js and the PKVault camelCase DTOs:
  GET /api/vault/storage/main/bank
  GET /api/vault/storage/box
  GET /api/vault/storage/main/pkm-version
  GET /api/maker/names
  GET /img/pokemon/<species>.png
  GET /img/pokemon/shiny/<species>.png

Binds to the loopback address only. No real network names are used.
"""
import argparse
import json
import re
import struct
import zlib
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer

NATURES = [
    "Hardy", "Lonely", "Brave", "Adamant", "Naughty",
    "Bold", "Docile", "Relaxed", "Impish", "Lax",
    "Timid", "Hasty", "Serious", "Jolly", "Naive",
    "Modest", "Mild", "Quiet", "Bashful", "Rash",
    "Calm", "Gentle", "Sassy", "Careful", "Quirky",
]

COLORS = {
    1: (70, 170, 60, 255),
    25: (230, 190, 40, 255),
    129: (220, 110, 40, 255),
    133: (170, 130, 80, 255),
    150: (160, 140, 200, 255),
}
SHINY = {
    25: (255, 240, 90, 255),
}


def png_bytes(w, h, rgba):
    def chunk(tag, data):
        return struct.pack(">I", len(data)) + tag + data + struct.pack(">I", zlib.crc32(tag + data) & 0xFFFFFFFF)

    raw = b"".join(b"\x00" + rgba[y * w * 4:(y + 1) * w * 4] for y in range(h))
    ihdr = struct.pack(">IIBBBBB", w, h, 8, 6, 0, 0, 0)
    return b"\x89PNG\r\n\x1a\n" + chunk(b"IHDR", ihdr) + chunk(b"IDAT", zlib.compress(raw, 9)) + chunk(b"IEND", b"")


def ball_png(species, shiny):
    w = h = 40
    color = SHINY.get(species) if shiny else None
    if color is None:
        color = COLORS.get(species, ((species * 40) % 200 + 40, (species * 70) % 180 + 40, 90, 255))
    band = tuple(max(0, c - 70) if i < 3 else c for i, c in enumerate(color))
    buf = bytearray(w * h * 4)
    cx = cy = (w - 1) / 2
    radius = w * 0.40
    for y in range(h):
        for x in range(w):
            dx, dy = x - cx, y - cy
            i = (y * w + x) * 4
            if dx * dx + dy * dy > radius * radius:
                continue
            pix = band if 17 <= y <= 21 else color
            buf[i:i + 4] = bytes(pix)
    return png_bytes(w, h, bytes(buf))


def banks():
    return [
        {"id": "1", "idInt": 1, "name": "Home", "isDefault": True, "isExternal": False, "order": 0, "view": 0},
        {"id": "ext", "idInt": 2, "name": "Mirror", "isDefault": False, "isExternal": True, "order": 1, "view": 0},
    ]


def boxes():
    def box(box_id, name, order, bank_id, box_type=0):
        return {
            "id": box_id, "type": box_type, "name": name, "slotCount": 30, "order": order,
            "bankId": bank_id, "inventoryType": None, "wallpaperName": "teal", "version": 0,
        }
    # Favorites is listed first so a client that forgets to sort by order is caught.
    return [
        box("10", "Favorites", 1, "1"),
        box("11", "Breeding", 0, "1"),
        box("90", "Mirror", 0, "ext"),
        box("99", "Items", 2, "1", -1000),
    ]


def pokemon():
    def mon(**kw):
        base = {
            "form": 0, "isNicknamed": False, "nickname": "", "isShiny": False, "nature": 0,
            "gender": 2, "originTrainerName": "Ken", "version": 24, "generation": 6,
            "ability": 0, "isAbilityHidden": False, "heldItem": 0, "isExternal": False,
            "eVs": [1, 1, 1, 1, 1, 1], "ribbons": {"champion": False}, "moves": [1, 2],
            "stats": {"hp": 20}, "types": [12], "filepath": "sample",
        }
        base.update(kw)
        return base
    return [
        mon(id="a", boxId=11, boxSlot=0, species=1, nickname="Bud", level=5, nature=0,
            gender=0, ability=65, iVs=[15, 15, 15, 15, 15, 15], version=24, generation=6),
        mon(id="b", boxId=10, boxSlot=2, species=25, nickname="Spark", isNicknamed=True, level=50,
            isShiny=True, nature=10, gender=1, originTrainerName="Ash", version=32, generation=7,
            ability=9, iVs=[31, 0, 31, 31, 31, 31]),
        mon(id="c", boxId=10, boxSlot=29, species=129, level=15, nature=6, version=27, gender=0,
            iVs=[0, 0, 0, 0, 0, 0]),
        mon(id="d", boxId="11", boxSlot=4, species=133, level=20, nature=13, version=25, gender=0,
            iVs=[20, 20, 20, 20, 20, 20]),
        mon(id="e", boxId=90, boxSlot=0, species=150, level=70, nature=13, version=24, gender=2,
            iVs=[31, 31, 31, 31, 31, 31]),
    ]


def names():
    species = [""] * 151
    species[1] = "Bulbasaur"
    species[25] = "Pikachu"
    species[129] = "Magikarp"
    species[133] = "Eevee"
    species[150] = "Mewtwo"
    abilities = [""] * 66
    abilities[9] = "Static"
    abilities[65] = "Overgrow"
    return {
        "species": species,
        "moves": ["", "Pound", "Karate Chop"],
        "natures": NATURES,
        "types": ["Normal", "Fighting"],
        "items": ["", "Master Ball"],
        "abilities": abilities,
    }


ROUTES = {
    "/api/vault/storage/main/bank": banks,
    "/api/vault/storage/box": boxes,
    "/api/vault/storage/main/pkm-version": pokemon,
    "/api/maker/names": names,
}
SPRITE = re.compile(r"^/img/pokemon/(shiny/)?(\d+)\.png$")


class Handler(BaseHTTPRequestHandler):
    protocol_version = "HTTP/1.0"

    def log_message(self, fmt, *args):
        return

    def do_GET(self):
        path = self.path.split("?", 1)[0]
        sprite = SPRITE.match(path)
        if path in ROUTES:
            body = json.dumps(ROUTES[path]()).encode("utf-8")
            mime = "application/json"
        elif sprite:
            body = ball_png(int(sprite.group(2)), sprite.group(1) is not None)
            mime = "image/png"
        else:
            body = b'{"error":"not found"}'
            self._send(404, "application/json", body)
            return
        self._send(200, mime, body)

    def _send(self, status, mime, body):
        self.send_response(status)
        self.send_header("Content-Type", mime)
        self.send_header("Content-Length", str(len(body)))
        self.send_header("Connection", "close")
        self.end_headers()
        self.wfile.write(body)


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--host", default="127.0.0.1")
    parser.add_argument("--port", type=int, default=8765)
    args = parser.parse_args()
    if args.host != "127.0.0.1":
        raise SystemExit("the mock server binds to the loopback address only")
    httpd = ThreadingHTTPServer((args.host, args.port), Handler)
    print(f"mock listening on {args.host}:{args.port}", flush=True)
    httpd.serve_forever()


if __name__ == "__main__":
    main()
