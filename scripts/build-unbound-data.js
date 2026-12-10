// Builds web/unbound-data.json from PKSX's GPL-3.0 Unbound tables (themselves built from PUSE's MIT ROM dump).
// Usage: PKSX_DIR=path/to/PKSX OFFICIAL_GROWTH=growth.json node scripts/build-unbound-data.js
// OFFICIAL_GROWTH is a JSON array (one entry per Unbound species row) of PKHeX.Core PersonalTable.SV EXPGrowth values.
const fs = require('fs'), D = (process.env.PKSX_DIR || '../PKSX') + '/engine/Pksx.Pkhex.Engine/Unbound/Data/';
const rows = f => fs.readFileSync(D + f, 'utf8').split('\n').filter(l => l && l[0] !== '#').map(l => l.split('\t'));
const species = [];
for (const r of rows('species.tsv')) { const n = r.map(Number); species[n[0]] = [n[1], n[2], n[3], n[4], n[11], n[12], n[13], n[14], n[15]]; }
for (let i = 0; i < species.length; i++) if (!species[i]) species[i] = [0, 0, 0, 0, 0, 0, 0, 0, 0];
// column 9: the growth rate PKHeX uses for that species/form (dumped from PKHeX.Core PersonalTable.SV by verify/)
const og = JSON.parse(fs.readFileSync(process.env.OFFICIAL_GROWTH || __dirname + '/official-growth.json'));
species.forEach((r, i) => r.push(og[i] ?? r[3]));
const moves = {}; for (const r of rows('moves.tsv')) moves[r[0]] = [+r[1], r[2], +(r[3] || 0)];
const items = {}; for (const r of rows('items.tsv')) items[r[0]] = [+r[1], r[2]];
const out = { source: 'Pokémon Unbound 2.1.1.1 id tables from PKSX (GPL-3.0, github.com/woahitsraj/PKSX), built from PUSE (MIT, github.com/Zannael/PUSE)',
  species_cols: 'national,form,genderRatio,growth,type1,type2,ability1,ability2,abilityHidden (PKHeX ids),officialGrowth', species, moves, items };
fs.writeFileSync(__dirname + '/../web/unbound-data.json', JSON.stringify(out));
console.log(species.length, Object.keys(moves).length, Object.keys(items).length, fs.statSync(__dirname + '/../web/unbound-data.json').size);
