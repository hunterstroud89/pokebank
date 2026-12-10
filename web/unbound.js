/* Pokémon Unbound (2.1.x) save reader for PokéBank. Read-only: the save bytes are never changed.
   Layout and id tables follow PKSX's SAV3Unbound / PK3Unbound (GPL-3.0, github.com/woahitsraj/PKSX),
   whose tables come from PUSE's Unbound ROM dump (MIT, github.com/Zannael/PUSE).

   An Unbound save is a FireRed-style 128 KB flash save (two 14-sector slots) whose sectors carry CFRU's
   signature 0x01121999 instead of FireRed's 0x08012025. Stock PKHeX reads it as FireRed and gets every
   Pokémon wrong, so PokéBank detects it here by signature + size (never by file name) and reads it itself.
   Boxes hold 25 x 30 compressed 58-byte Pokémon spread over spare sector space; the party holds 100-byte
   unencrypted Pokémon. Each Pokémon is converted to a PK9 (the newest PKHeX format, which can hold every
   species, move, ability and item Unbound shares with the official games), keeping PID, OT name, TID/SID,
   IVs, EVs, nature, ability slot, ball, EXP, friendship and Pokérus. Anything with no standard equivalent
   is listed in `flags` instead of being dropped silently. */
(function (root) {
  const SIG = 0x01121999, SECTOR = 0x1000, SLOT = 14 * SECTOR, DATA = 0xFF0, STORED = 58, PARTY = 100, BOXES = 25;
  const BOX_BYTES = 30 * STORED;
  // (section in the live slot, or physical sector when >= 30, start, end), in box-buffer order
  const REGIONS = [[5, 4, DATA], [6, 0, DATA], [7, 0, DATA], [8, 0, DATA], [9, 0, DATA], [10, 0, DATA], [11, 0, DATA], [12, 0, DATA],
    [13, 0, 0x1A8], [30, 0xB0C, DATA], [31, 0, 0xF80], [2, 0xF18, DATA], [3, 0, 0xCC0], [0, 0xB0, 0xB0 + BOX_BYTES]];

  const u16 = (b, o) => b[o] | (b[o + 1] << 8);
  const u32 = (b, o) => (b[o] | (b[o + 1] << 8) | (b[o + 2] << 16) | (b[o + 3] << 24)) >>> 0;
  const w16 = (b, o, v) => { b[o] = v & 255; b[o + 1] = (v >> 8) & 255; };
  const w32 = (b, o, v) => { b[o] = v & 255; b[o + 1] = (v >>> 8) & 255; b[o + 2] = (v >>> 16) & 255; b[o + 3] = (v >>> 24) & 255; };

  function isUnbound(b) {
    if (!b || (b.length !== 0x20000 && b.length !== 0x20010)) return false;
    let signed = 0;
    for (let s = 0; s < 28; s++) if (u32(b, s * SECTOR + 0xFF8) === SIG) signed++;
    return signed >= 8;
  }
  // Any GBA-size save with CFRU's signature: a hack we can't read yet (Radical Red, ...) if isUnbound() fails.
  function looksCfru(b) {
    if (!b || b.length < 0x20000) return false;
    for (let s = 0; s < 32; s++) if (u32(b, s * SECTOR + 0xFF8) === SIG) return true;
    return false;
  }
  function checksum(b, off, id) {
    const len = id === 0 ? 0xF24 : id === 4 ? 0xD98 : id === 13 ? 0x450 : DATA;
    let sum = 0;
    for (let i = 0; i < len; i += 4) sum = (sum + u32(b, off + i)) >>> 0;
    return ((sum >>> 16) + (sum & 0xFFFF)) & 0xFFFF;
  }
  function slotCounter(b, slot) {
    let seen = 0;
    for (let s = 0; s < 14; s++) {
      const o = slot + s * SECTOR, id = u16(b, o + 0xFF4);
      if (id >= 14 || u32(b, o + 0xFF8) !== SIG || u16(b, o + 0xFF6) !== checksum(b, o, id)) return null;
      seen |= 1 << id;
    }
    return seen === 0x3FFF ? u32(b, slot + 0xFFC) : null;
  }
  function liveSlot(b) { // like the game: the newer slot whose 14 sections are all intact
    const a = slotCounter(b, 0), c = slotCounter(b, SLOT);
    if (a === null || c === null) return a !== null ? 0 : c !== null ? SLOT : null;
    const wrapped = a === 0xFFFFFFFF && c === 0;
    return wrapped || (c > a && !(c === 0xFFFFFFFF && a === 0)) ? SLOT : 0;
  }

  // Gen 3 English text
  const CH = {};
  ' ÀÁÂÇÈÉÊËÌ ÎÏÒÓÔŒÙÚÛÑßàá çèéêëì îïòóôœùúûñºª &+'.split('').forEach((c, i) => { if (c !== ' ' || i === 0) CH[i] = c; });
  Object.assign(CH, { 0x35: '=', 0x36: ';', 0x51: '¿', 0x52: '¡', 0x5A: 'Í', 0x5B: '%', 0x5C: '(', 0x5D: ')', 0x68: 'â', 0x6F: 'í', 0x85: '<', 0x86: '>',
    0xAB: '!', 0xAC: '?', 0xAD: '.', 0xAE: '-', 0xAF: '·', 0xB0: '…', 0xB1: '“', 0xB2: '”', 0xB3: '‘', 0xB4: '’', 0xB5: '♂', 0xB6: '♀', 0xB7: '$',
    0xB8: ',', 0xB9: '×', 0xBA: '/', 0xF0: ':', 0xF1: 'Ä', 0xF2: 'Ö', 0xF3: 'Ü', 0xF4: 'ä', 0xF5: 'ö', 0xF6: 'ü' });
  for (let i = 0; i < 10; i++) CH[0xA1 + i] = String(i);
  for (let i = 0; i < 26; i++) { CH[0xBB + i] = String.fromCharCode(65 + i); CH[0xD5 + i] = String.fromCharCode(97 + i); }
  function text(b, o, n) { let s = ''; for (let i = 0; i < n; i++) { const c = b[o + i]; if (c === 0xFF) break; s += CH[c] ?? ''; } return s.trim(); }

  function expAt(g, n) {
    if (n <= 1) return 0;
    const n3 = n * n * n;
    switch (g) {
      case 1: return n <= 50 ? Math.floor(n3 * (100 - n) / 50) : n <= 68 ? Math.floor(n3 * (150 - n) / 100) : n <= 98 ? Math.floor(n3 * Math.floor((1911 - 10 * n) / 3) / 500) : Math.floor(n3 * (160 - n) / 100);
      case 2: return n <= 15 ? Math.floor(n3 * (Math.floor((n + 1) / 3) + 24) / 50) : n <= 36 ? Math.floor(n3 * (n + 14) / 50) : Math.floor(n3 * (Math.floor(n / 2) + 32) / 50);
      case 3: return Math.floor(6 * n3 / 5) - 15 * n * n + 100 * n - 140;
      case 4: return Math.floor(4 * n3 / 5);
      case 5: return Math.floor(5 * n3 / 4);
      default: return n3;
    }
  }
  const levelOf = (g, exp) => { let l = 1; while (l < 100 && exp >= expAt(g, l + 1)) l++; return l; };
  // CFRU ball ids → PKHeX Ball
  function ball(id) {
    if (id < 16) return [id + 1, null];
    if (id === 16) return [4, 'Park Ball has no standard equivalent; stored as a Poké Ball'];
    if (id <= 24) return [id, null];
    if (id === 25) return [26, null];
    if (id === 26) return [25, null];
    return [4, `Unknown ball #${id}; stored as a Poké Ball`];
  }

  // Expand a 58-byte box record to the 100-byte party layout (PKSX PK3Unbound.FromStored)
  function expand(st) {
    const p = new Uint8Array(PARTY);
    p.set(st.subarray(0, 0x1C), 0); p.set(st.subarray(0x1C, 0x27), 0x20);
    let lo = u32(st, 0x27), hi = st[0x2B]; // 40 bits of packed moves
    for (let i = 0; i < 4; i++) {
      const bit = 10 * i; let v;
      if (bit + 10 <= 32) v = (lo >>> bit) & 0x3FF; else if (bit >= 32) v = (hi >>> (bit - 32)) & 0x3FF; else v = ((lo >>> bit) | (hi << (32 - bit))) & 0x3FF;
      w16(p, 0x2C + i * 2, v);
    }
    p.set(st.subarray(0x2C, 0x32), 0x38); p.set(st.subarray(0x32, 0x3A), 0x44);
    return p;
  }

  function decode(p, D, where) {
    const flags = [];
    const ubSpecies = u16(p, 0x20), row = D.species[ubSpecies] || [0, 0, 0, 0, 0, 0, 0, 0, 0];
    const [national, form, ratio, growth, t1, t2, a1, a2, ah, offGrowth = growth] = row;
    const pid = u32(p, 0), tid = u16(p, 4), sid = u16(p, 6);
    const iv32 = u32(p, 0x48), isEgg = !!(iv32 & (1 << 30)), hidden = !!(iv32 >>> 31);
    const exp = u32(p, 0x24), ppups = p[0x28];
    const itemRow = D.items[u16(p, 0x22)], ubItem = u16(p, 0x22);
    let item = 0;
    if (ubItem) { if (itemRow && itemRow[0]) item = itemRow[0]; else flags.push(`Held item ${itemRow ? itemRow[1] : '#' + ubItem} has no standard equivalent; not carried over`); }
    const moves = [], pp = [], ubMoves = [];
    for (let i = 0; i < 4; i++) {
      const m = u16(p, 0x2C + i * 2); ubMoves.push(m);
      const r = D.moves[m];
      if (!m) { moves.push(0); pp.push(0); continue; }
      if (!r || !r[0]) { flags.push(`Move ${r ? r[1] : '#' + m} is Unbound-only; that move slot is left empty`); moves.push(0); pp.push(0); continue; }
      const up = (ppups >> (i * 2)) & 3; moves.push(r[0]); pp.push(r[2] + Math.floor(r[2] * up / 5));
    }
    const [pkBall, ballFlag] = ball(p[0x2A]); if (ballFlag) flags.push(ballFlag);
    const slotA = pid & 1;
    let ability = hidden ? ah : slotA ? a2 : a1, abilityNumber = hidden ? 4 : 1 << slotA;
    if (!ability) { ability = a1; abilityNumber = 1; } // the game uses ability 1 when the species has no second / hidden ability
    const metInfo = u16(p, 0x46);
    const gender = ratio === 255 ? 2 : ratio === 254 ? 1 : ratio === 0 ? 0 : ((pid & 0xFF) < ratio ? 1 : 0);
    const m = {
      ...where, ubSpecies, species: national, form, pid, tid, sid,
      nickname: text(p, 0x08, 10), otName: text(p, 0x14, 7), language: p[0x12] || 2,
      item, ubItem, exp, level: national ? levelOf(growth, exp) : 0, ppups, friendship: p[0x29], ubBall: p[0x2A], ball: pkBall,
      moves, pp, ubMoves, evs: [0, 1, 2, 3, 4, 5].map(i => p[0x38 + i]),
      pokerus: p[0x44], metLocation: p[0x45], metLevel: metInfo & 0x7F, version: (metInfo >> 7) & 0xF, otGender: metInfo >> 15,
      ivs: [0, 5, 10, 15, 20, 25].map(s => (iv32 >>> s) & 31), isEgg, hidden, ability, abilityNumber,
      nature: pid % 25, gender, types: [t1, t2],
      isShiny: ((tid ^ sid ^ (pid >>> 16) ^ (pid & 0xFFFF)) >>> 0) < 16, flags, blocked: null,
    };
    // PKHeX works the level out from EXP with the official growth rate; where Unbound changed a species' rate,
    // store the EXP that gives the same level there.
    m.pkExp = exp;
    if (national && offGrowth !== growth) {
      m.pkExp = m.level >= 100 ? expAt(offGrowth, 100) : expAt(offGrowth, m.level);
      flags.push(`Unbound uses a different growth rate for this species; EXP set to keep it at Lv. ${m.level}`);
    }
    if (!national) m.blocked = `Unbound species #${ubSpecies} has no standard equivalent, so it can't be copied`;
    else if (isEgg) m.blocked = 'Eggs can\'t be copied yet; hatch it first';
    return m;
  }

  function parse(b, D) {
    if (!isUnbound(b)) throw new Error('Not a Pokémon Unbound save');
    const live = liveSlot(b);
    if (live === null) throw new Error('Neither save slot in this Unbound save is intact (checksum or signature mismatch)');
    const sec = [];
    for (let s = 0; s < 14; s++) sec[u16(b, live + s * SECTOR + 0xFF4)] = live + s * SECTOR;
    const store = new Uint8Array(BOXES * BOX_BYTES);
    let cur = 0;
    for (const [s, a, e] of REGIONS) { const base = s >= 30 ? s * SECTOR : sec[s]; store.set(b.subarray(base + a, base + e), cur); cur += e - a; }
    const s0 = sec[0], s1 = sec[1], s13 = sec[13];
    const trainer = { name: text(b, s0, 7), gender: b[s0 + 8], tid: u16(b, s0 + 0x0A), sid: u16(b, s0 + 0x0C) };
    const boxes = [], mons = [];
    const party = Math.min(b[s1 + 0x34], 6);
    boxes.push({ id: -1, name: 'Party', slotCount: 6 });
    for (let i = 0; i < party; i++) {
      const p = b.slice(s1 + 0x38 + i * PARTY, s1 + 0x38 + (i + 1) * PARTY);
      if (u16(p, 0x20)) mons.push(decode(p, D, { boxId: -1, boxSlot: i }));
    }
    for (let bx = 0; bx < BOXES; bx++) {
      const no = s13 + 0x3C4 + (bx < 14 ? bx : 13 - bx) * 9;
      boxes.push({ id: bx, name: text(b, no, 9) || 'Box ' + (bx + 1), slotCount: 30 });
      for (let sl = 0; sl < 30; sl++) {
        const o = bx * BOX_BYTES + sl * STORED;
        if (!u16(store, o + 0x1C)) continue;
        mons.push(decode(expand(store.subarray(o, o + STORED)), D, { boxId: bx, boxSlot: sl }));
      }
    }
    return { game: 'Pokémon Unbound', trainer, boxes, mons };
  }

  // PK9 (decrypted, 0x148 stored bytes). speciesName(national) gives the English species name.
  function putStr(b, o, s) { const t = [...s].slice(0, 12); t.forEach((c, i) => w16(b, o + i * 2, c.charCodeAt(0))); w16(b, o + t.length * 2, 0); }
  function toPK9(m, speciesName, now = new Date()) {
    if (m.blocked) throw new Error(m.blocked);
    const b = new Uint8Array(0x148);
    w32(b, 0x00, m.pid);                 // encryption constant = PID, as for Gen 3 transfers
    w16(b, 0x08, m.species); w16(b, 0x0A, m.item); w16(b, 0x0C, m.tid); w16(b, 0x0E, m.sid);
    w32(b, 0x10, m.pkExp ?? m.exp); w16(b, 0x14, m.ability); b[0x16] = m.abilityNumber;
    w32(b, 0x1C, m.pid); b[0x20] = m.nature; b[0x21] = m.nature; b[0x22] = (m.gender & 3) << 1; w16(b, 0x24, m.form);
    m.evs.forEach((v, i) => b[0x26 + i] = v);
    b[0x32] = m.pokerus;
    b[0x48] = 0x80; b[0x49] = 0x80; b[0x4A] = 0x80; // height / weight / scale: average
    const def = speciesName(m.species) || '';
    const nicknamed = !!m.nickname && m.nickname.toLowerCase() !== def.slice(0, 10).toLowerCase();
    putStr(b, 0x58, nicknamed ? m.nickname : def);
    m.moves.forEach((v, i) => { w16(b, 0x72 + i * 2, v); b[0x7A + i] = m.pp[i]; b[0x7E + i] = v ? (m.ppups >> (i * 2)) & 3 : 0; });
    let iv = 0; m.ivs.forEach((v, i) => iv |= (v & 31) << (5 * i)); iv = (iv | (nicknamed ? 0x80000000 : 0)) >>> 0; w32(b, 0x8C, iv);
    b[0x94] = m.types[0]; b[0x95] = 19;  // tera type = first type, no override
    b[0xC4] = 0;                         // current handler: original trainer
    b[0xCE] = m.version || 4;            // origin game as stored in the save (Unbound is built on FireRed)
    b[0xD4] = 0xFF;                      // no affixed ribbon
    b[0xD5] = m.language;
    putStr(b, 0xF8, m.otName);
    b[0x112] = m.friendship;
    b[0x11C] = now.getFullYear() - 2000; b[0x11D] = now.getMonth() + 1; b[0x11E] = now.getDate();
    b[0x11F] = m.metLevel || m.level || 1; // obedience level; must be non-zero or PKHeX reads the file as a Gen 8 PK8
    w16(b, 0x122, 0);                    // met location: none (Unbound's map ids mean nothing in official games)
    b[0x124] = m.ball; b[0x125] = (m.metLevel & 0x7F) | ((m.otGender & 1) << 7);
    let sum = 0; for (let o = 8; o < 0x148; o += 2) sum = (sum + u16(b, o)) & 0xFFFF;
    w16(b, 0x06, sum);
    return b;
  }

  const api = { isUnbound, looksCfru, parse, toPK9, levelOf, expAt };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.Unbound = api;
})(typeof window !== 'undefined' ? window : globalThis);
