# WIP: Transfer clarity (feat/transfer-clarity, stacked on #24)

Done in code (NOT deployed yet; UI-only tests pass at phone 390x844 and desktop 1024x820):
- Shared Pokémon view in web/app.js: pkView, pkCardHtml (preview card), pkPanel/pkSheet, hover enlarge, pkSelTap (tap / Shift / Range), pkTray (chip tray)
- Transfer page: Open a game save / Import a Pokémon file, Recent saves (ROM hack bytes kept in this browser's IndexedDB only, never uploaded), "<Game> detected · Trainer · N Pokémon", automatic source tag + Change, Copy/Move toggle with one-line explainer, multi-select with checkmarks, Select all in box, Range, chip tray, one big Copy/Move N to Box X button, desktop side panel, phone bottom sheet (long-press or ⓘ)
- Box page: same card in the desktop side panel, ✓ badges, Select all in box, Range, Shift/Ctrl-click, chip tray in the select bar
- Menu + page title renamed Pokémon -> Boxes (this one IS live)

Not yet tested (needs PKVault writes, with backup snapshot + restore):
- bringToBank end to end: multi-copy spill into following boxes, "not enough room" warning, duplicate warning, tags, for official saves and ROM hack saves
- Move mode and "put back in game save" action
- Box page regression: moves, summary, same-box no-toast, box management at phone + desktop sizes
- Import a Pokémon file button on Transfer; screenshots of Box page selection states

Next: run those tests, fix, back up live files, deploy, report.
Note: each ROM hack copy makes ~3 PKVault backups (limit 30), so big batches push old backups out.
