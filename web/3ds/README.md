# 3DS install file

`PokeBank.cia` is not stored in git. On the server, run:

```sh
scripts/fetch-3ds-cia.sh
```

That downloads the latest GitHub Release asset into this folder. nginx serves it at `/3ds/PokeBank.cia`. The web UI turns that address into the QR code FBI scans.

You can also copy a CIA you built with `make` in `3ds/` to `web/3ds/PokeBank.cia`.
