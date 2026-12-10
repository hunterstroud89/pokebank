/* PokéBank Home — Home-style UI over PKVault + pkmaker (same-origin via pokehome-ui nginx) */
// Follow the document base (the public proxy adds <base href=".../pokehome.php/">) so API calls stay under the
// proxy even if the address bar shows pokehome.php without the trailing slash.
const DIR = (() => { const p = new URL(document.baseURI).pathname; return p.endsWith('/') ? p : p.replace(/[^/]*$/, ''); })();
// Served locally by pokehome-ui (copied from the PokeAPI sprites set) so boxes and the Pokédex work without the internet.
const SPR = 'img/pokemon/';
const ITEM_SPR = 'img/ball/';
const TYPE_ICON = 'img/type/';
const BALLS = ['None','Master Ball','Ultra Ball','Great Ball','Poké Ball','Safari Ball','Net Ball','Dive Ball','Nest Ball','Repeat Ball','Timer Ball','Luxury Ball','Premier Ball','Dusk Ball','Heal Ball','Quick Ball','Cherish Ball','Fast Ball','Level Ball','Lure Ball','Heavy Ball','Love Ball','Friend Ball','Moon Ball','Sport Ball','Dream Ball','Beast Ball','Strange Ball','Poké Ball (Hisui)','Great Ball (Hisui)','Ultra Ball (Hisui)','Feather Ball','Wing Ball','Jet Ball','Heavy Ball (Hisui)','Leaden Ball','Gigaton Ball','Origin Ball'];
const BALL_SPR = {1:'master-ball',2:'ultra-ball',3:'great-ball',4:'poke-ball',5:'safari-ball',6:'net-ball',7:'dive-ball',8:'nest-ball',9:'repeat-ball',10:'timer-ball',11:'luxury-ball',12:'premier-ball',13:'dusk-ball',14:'heal-ball',15:'quick-ball',16:'cherish-ball',17:'fast-ball',18:'level-ball',19:'lure-ball',20:'heavy-ball',21:'love-ball',22:'friend-ball',23:'moon-ball',24:'sport-ball',25:'dream-ball',26:'beast-ball',27:'lastrange-ball',28:'lapoke-ball',29:'lagreat-ball',30:'laultra-ball',31:'lafeather-ball',32:'lawing-ball',33:'lajet-ball',34:'laheavy-ball',35:'laleaden-ball',36:'lagigaton-ball',37:'laorigin-ball'};
// PKHeX GameVersion ids
const GAMES = {1:'Sapphire',2:'Ruby',3:'Emerald',4:'FireRed',5:'LeafGreen',7:'HeartGold',8:'SoulSilver',10:'Diamond',11:'Pearl',12:'Platinum',15:'Colosseum/XD',20:'White',21:'Black',22:'White 2',23:'Black 2',24:'X',25:'Y',26:'Alpha Sapphire',27:'Omega Ruby',30:'Sun',31:'Moon',32:'Ultra Sun',33:'Ultra Moon',34:'Pokémon GO',35:'Red (VC)',36:'Green (VC)',37:'Blue (VC)',38:'Yellow (VC)',39:'Gold (VC)',40:'Silver (VC)',41:'Crystal (VC)',42:"Let's Go Pikachu",43:"Let's Go Eevee",44:'Sword',45:'Shield',47:'Legends: Arceus',48:'Brilliant Diamond',49:'Shining Pearl',50:'Scarlet',51:'Violet',52:'Legends: Z-A'};
const ORIGIN = v => v >= 24 && v <= 27 ? ['⬠', 'Kalos (Gen 6)'] : v >= 30 && v <= 33 ? ['☘', 'Alola (Gen 7)'] : v === 34 ? ['GO', 'Pokémon GO'] : v >= 35 && v <= 41 ? ['GB', 'Game Boy (Virtual Console)'] : v === 42 || v === 43 ? ['LG', "Let's Go"] : v === 44 || v === 45 ? ['⦿', 'Galar'] : v === 47 ? ['◆', 'Hisui'] : v === 48 || v === 49 ? ['◇', 'Sinnoh (BDSP)'] : v === 50 || v === 51 ? ['◎', 'Paldea'] : v === 52 ? ['Z', 'Lumiose (Z-A)'] : null;
const TYPE_COLORS = ['#A8A77A','#C22E28','#A98FF3','#A33EA1','#E2BF65','#B6A136','#A6B91A','#735797','#B7B7CE','#EE8130','#6390F0','#7AC74C','#F7D02C','#F95587','#96D9D6','#6F35FC','#705746','#D685AD','#60A1B8'];
const STAT = ['HP','Atk','Def','SpA','SpD','Spe'];
const WALLS = {
  teal: ['Home', 'linear-gradient(180deg,#3fd0c3,#18a99c)'], forest: ['Forest', 'linear-gradient(180deg,#86cf6e,#3f8f3a)'],
  city: ['City', 'linear-gradient(180deg,#a3afc0,#5d6b80)'], desert: ['Desert', 'linear-gradient(180deg,#f4d996,#d9a54a)'],
  savanna: ['Savanna', 'linear-gradient(180deg,#ecc874,#b5803a)'], crag: ['Crag', 'linear-gradient(180deg,#b7a48c,#7b6650)'],
  volcano: ['Volcano', 'linear-gradient(180deg,#f39363,#b83b3b)'], snow: ['Snow', 'linear-gradient(180deg,#eef7ff,#a9cbe8)'],
  cave: ['Cave', 'linear-gradient(180deg,#8d7b68,#4e4237)'], beach: ['Beach', 'linear-gradient(180deg,#8fdcf2 0 55%,#f3dfa2 55%)'],
  seafloor: ['Seafloor', 'linear-gradient(180deg,#4a8be0,#1d3f8a)'], river: ['River', 'linear-gradient(180deg,#7fd4e8,#2f9cc0)'],
  sky: ['Sky', 'linear-gradient(180deg,#cdeeff,#6fb8f0)'], pink: ['Blossom', 'linear-gradient(180deg,#f8bfd8,#d9709f)'],
  violet: ['Violet', 'linear-gradient(180deg,#b9a3ef,#6d4fc2)'], night: ['Night', 'linear-gradient(180deg,#3a2f6b,#16123a)'],
};

let names = null, banks = [], boxes = [], pkms = [], makerInfo = {}, saves = {}, savePkms = {}, meta = { boxes: {} };
let trMode = 'copy', trGame = '', trGameOther = '', trGameFor = null;
let hackSaves = {}; // ROM hack saves read in the browser (never uploaded to PKVault): id -> { id, trainerName, hack, gameLabel, boxes, list }
let boxIdx = 0, boxView = 'box', svIdx = 0, bkIdx = 0, trSave = null, trPick = null, dexMode = 'all', sumTab = 'info';
let selMode = false, placing = false, selected = new Set();
const filt = { type: '', shiny: '', game: '', ball: '', gender: '', gmax: false, alpha: false, lvMin: '', lvMax: '', src: '' };
let sortBy = 'box', tableSort = { k: 'box', d: 1 };

const $ = s => document.querySelector(s);
const $$ = s => [...document.querySelectorAll(s)];
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
async function api(p, o) {
  const ctl = new AbortController(); const tm = setTimeout(() => ctl.abort(), 30000);
  let r;
  try { r = await fetch(DIR + p.replace(/^\//, ''), { ...o, signal: ctl.signal, cache: 'no-store' }); }
  finally { clearTimeout(tm); }
  if (r.status === 401) throw new Error('Session expired. Reload the page and sign in again.');
  if (!r.ok) throw new Error(p.split('?')[0] + ' → ' + r.status + ' ' + (await r.text()).slice(0, 160));
  const t = await r.text();
  return t ? JSON.parse(t) : null;
}
const J = (method, body) => ({ method, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
async function commit() { try { await api('api/vault/storage/action/save', { method: 'POST', keepalive: true }); } catch (e) { await api('api/vault/storage/action/save', { method: 'POST', keepalive: true }); } }
const nm = (list, i) => (names && names[list] && names[list][i]) || ('#' + i);
const spName = p => p.isNicknamed && p.nickname ? p.nickname : nm('species', p.species);
const sprite = p => p && p.species ? SPR + (p.isShiny ? 'shiny/' : '') + p.species + '.png' : '';
const base = f => (f || '').split(/[\\/]/).pop();
const gameName = v => GAMES[v] || (typeof v === 'string' ? v : 'Game ' + v);
const ptypes = p => [...new Set((p.types || []).map(t => t - 1).filter(t => t >= 0))]; // PKVault: PokeAPI order (Normal=1) → PKHeX order (Normal=0)
const TYPE_FILES = ['normal','fighting','flying','poison','ground','rock','bug','ghost','steel','fire','water','grass','electric','psychic','ice','dragon','dark','fairy','stellar'];
const typeChip = t => `<span class="type" style="background:${TYPE_COLORS[t] || '#888'}">${TYPE_FILES[t] ? `<img class="tico" src="${TYPE_ICON}${TYPE_FILES[t]}.svg" alt="">` : ''}${esc(nm('types', t))}</span>`;
const genderSym = g => g === 0 ? '<span class="g m">♂</span>' : g === 1 ? '<span class="g f">♀</span>' : '';
function toast(msg, ms = 2600) { const t = $('#toast'); t.textContent = msg; t.hidden = false; clearTimeout(toast._t); toast._t = setTimeout(() => t.hidden = true, ms); }

/* ---------- screens ---------- */
function show(id) {
  $$('.screen').forEach(s => s.hidden = s.id !== 'scr-' + id);
  closeSheet();
  if (id !== 'boxes') exitSelect();
  if (id === 'dex') renderDex();
  if (id === 'transfer') renderTransfer();
  if (id === 'boxes') renderBoxes();
  if (id === 'create') initCreate();
  if (id === 'stats') renderStats();
  if (id === '3ds') renderDs();
  window.scrollTo(0, 0);
  history.replaceState(null, '', '#' + id);
}
$$('[data-screen]').forEach(b => b.onclick = () => show(b.dataset.screen));
$$('[data-back]').forEach(b => b.onclick = () => show(b.dataset.back));

/* ---------- data ---------- */
async function loadNames() {
  if (names) return;
  try {
    names = await api('api/maker/names');
    if (!gameData) $('#specieslist').innerHTML = names.species.slice(1, 1026).map(s => `<option value="${esc(s)}">`).join('');
    $('#natures').innerHTML += names.natures.map(n => `<option>${esc(n)}</option>`).join('');
  } catch (e) { console.warn(e); }
}
let loadSeq = 0;
async function load() {
  const seq = ++loadSeq;
  await loadNames();
  try {
    const [bk, bx, pv, sv] = await Promise.all([
      api('api/vault/storage/main/bank'), api('api/vault/storage/box'), api('api/vault/storage/main/pkm-version'), api('api/vault/save-infos')]);
    if (seq !== loadSeq || pendingMoves > 0) return; // a newer load or an unsaved move: don't overwrite it with stale data
    banks = bk; boxes = bx; pkms = pv; saves = sv;
    makerInfo = {};
    try { (await api('api/maker/pkm')).forEach(m => makerInfo[m.id] = m); } catch {}
    try { meta = await api('api/maker/meta') || {}; meta.boxes = meta.boxes || {}; meta.src = meta.src || {}; } catch { meta = { boxes: {}, src: {} }; }
    for (const id of Object.keys(saves)) {
      try { savePkms[id] = await api(`api/vault/storage/save/${id}/pkm`); } catch { savePkms[id] = []; }
    }
    if (!trSave || !(saves[trSave] || hackSaves[trSave])) trSave = Object.keys(saves)[0] || Object.keys(hackSaves)[0] || null;
    const shinies = pkms.filter(p => p.isShiny).length;
    $('#menu-status').textContent = `PKVault connected · ${pkms.length} in Bank · ${Object.keys(saves).length} save(s)`;
    $('#menu-count').textContent = `${pkms.length} stored`;
    $('#menu-stats').textContent = `${shinies} shiny`;
  } catch (e) { $('#menu-status').textContent = /Session expired/.test(e.message) ? e.message : 'PKVault unreachable (' + String(e.message).slice(0, 60) + ')'; console.error(e); }
  if (seq !== loadSeq) return;
  renderBoxes();
}
async function saveMeta() { await api('api/maker/meta', J('PUT', meta)); }

/* Home boxes = non-item boxes, excluding PKVault's read-only "external" mirror boxes */
const mainBank = () => (banks.find(b => b.isDefault && !b.isExternal) || banks.find(b => !b.isExternal) || { id: '0' }).id;
function homeBoxes() {
  const ext = new Set(banks.filter(b => b.isExternal).map(b => b.id));
  return boxes.filter(b => b.type !== -1000 && !ext.has(b.bankId)).sort((a, b) => a.order - b.order);
}
const inBox = (list, boxId) => list.filter(p => String(p.boxId) === String(boxId));
const homePkms = () => { const ids = new Set(homeBoxes().map(b => String(b.id))); return pkms.filter(p => ids.has(String(p.boxId))); };
const boxOf = p => boxes.find(b => String(b.id) === String(p.boxId));
const wallOf = box => (WALLS[(meta.boxes[box && box.id] || {}).wall] || WALLS.teal)[1];

function filterCount() { return Object.entries(filt).filter(([k, v]) => v !== '' && v !== false).length; }
function matches(p) {
  const q = $('#box-search').value.trim().toLowerCase();
  if (q && !(nm('species', p.species).toLowerCase().includes(q) || (p.nickname || '').toLowerCase().includes(q) || String(p.species) === q)) return false;
  if (filt.type !== '' && !ptypes(p).includes(+filt.type)) return false;
  if (filt.shiny === 'y' && !p.isShiny) return false;
  if (filt.shiny === 'n' && p.isShiny) return false;
  if (filt.game !== '' && String(p.version) !== filt.game) return false;
  if (filt.ball !== '' && String(p.ball) !== filt.ball) return false;
  if (filt.gender !== '' && String(p.gender) !== filt.gender) return false;
  if (filt.gmax && !p.canGigantamax) return false;
  if (filt.alpha && !p.isAlpha) return false;
  if (filt.lvMin !== '' && p.level < +filt.lvMin) return false;
  if (filt.lvMax !== '' && p.level > +filt.lvMax) return false;
  if (filt.src === 'maker' && !p.isExternal) return false;
  if (filt.src === 'save' && p.isExternal) return false;
  return true;
}
const SORTS = {
  box: (a, b) => (boxOf(a)?.order ?? 0) - (boxOf(b)?.order ?? 0) || a.boxSlot - b.boxSlot,
  dex: (a, b) => a.species - b.species || a.form - b.form,
  name: (a, b) => spName(a).localeCompare(spName(b)),
  level: (a, b) => b.level - a.level,
  met: (a, b) => String(b.originMetDate || '').localeCompare(String(a.originMetDate || '')),
};

function slotHtml(p, opts = {}) {
  if (!p) return `<div class="slot empty" data-slot="${opts.slot}"></div>`;
  const cls = ['slot', opts.sel ? 'sel' : '', opts.pick ? 'pick' : '', opts.dim ? 'dim' : ''].join(' ');
  return `<div class="${cls}" data-id="${esc(p.id)}" data-slot="${opts.slot}" draggable="${opts.drag ? 'true' : 'false'}"><img src="${sprite(p)}" alt="" loading="lazy" draggable="false">${p.isShiny ? '<span class="shiny">★</span>' : ''}${p.isAlpha ? '<span class="mk a">α</span>' : p.canGigantamax ? '<span class="mk gx">G</span>' : ''}</div>`;
}
function gridHtml(list, box, opts = {}) {
  const n = box ? box.slotCount || 30 : 30;
  const here = box ? inBox(list, box.id) : [];
  let out = '';
  for (let i = 0; i < Math.max(n, 30); i++) {
    const p = here.find(x => x.boxSlot === i) || null;
    const dim = p && ((opts.filter && !matches(p)) || !!p.blocked);
    out += slotHtml(p, { ...opts, slot: i, dim, sel: p && (opts.selSet ? opts.selSet.has(p.id) : opts.selectedId === p.id), pick: p && trPick && trPick.p.id === p.id && trPick.src === opts.src });
  }
  return out;
}

/* ---------- boxes screen ---------- */
function renderBoxes() {
  const hb = homeBoxes();
  if (boxIdx >= hb.length) boxIdx = Math.max(0, hb.length - 1);
  const box = hb[boxIdx];
  $('#boxname').textContent = box ? box.name : 'No boxes';
  $('#boxcard').style.background = wallOf(box);
  if (!patchGrid(box)) $('#grid').innerHTML = gridHtml(pkms, box, { filter: true, selSet: selected, drag: !selMode });
  const cnt = box ? inBox(pkms, box.id).length : 0;
  $('#boxcount').textContent = `${cnt}/${box ? box.slotCount : 30} · box ${hb.length ? boxIdx + 1 : 0} of ${hb.length}`;
  $('#filter-btn').textContent = filterCount() ? `Filter (${filterCount()})` : 'Filter & sort';
  $('#filter-btn').classList.toggle('on', filterCount() > 0);
  renderTable(); renderAll(); bindGrid(box); renderLandPanels();
  fitBoxGrid();
  updateSelBar();
}
function bindSlot(el, box) {
  el.onclick = () => { if (td.suppressClick) return; onSlotTap(box, +el.dataset.slot, el.dataset.id); };
  el.ondragstart = el.ondragend = null;
  if (el.dataset.id && !selMode) {
    el.ondragstart = e => { e.dataTransfer.setData('text/plain', el.dataset.id); el.classList.add('dragging'); };
    el.ondragend = () => el.classList.remove('dragging');
  }
  el.ondragover = e => { e.preventDefault(); el.classList.add('over'); };
  el.ondragleave = () => el.classList.remove('over');
  el.ondrop = async e => {
    e.preventDefault(); el.classList.remove('over');
    const id = e.dataTransfer.getData('text/plain');
    if (id && id !== el.dataset.id) await moveMany([id], box, +el.dataset.slot, true);
  };
}
function bindGrid(box) { $$('#grid .slot').forEach(el => bindSlot(el, box)); }
/* Re-draw only the grid slots whose Pokémon changed, and only when the grid on screen is the box being
   shown. A slot that still holds the same Pokémon keeps its element and its <img> untouched (only its
   select / dim / pick classes are synced in place), so after a drop nothing but the moved or swapped slots
   repaints. Before, every slot was compared by outerHTML; the live <img> carries runtime attributes
   (sprfit class, inline vars, data-spr-url), so no slot ever matched and every <img> was removed and
   re-inserted on each drop, which made all sprites flash on iOS. Returns false when a full renderBoxes()
   is needed instead. */
const SLOT_STATE = ['sel', 'pick', 'dim'];
function slotCore(el) { // what the slot shows, ignoring runtime-only attributes and state classes
  const i = el.querySelector('img');
  return [el.dataset.id || '', el.dataset.slot, i ? i.getAttribute('src') : '', el.getAttribute('draggable'), el.querySelector('.shiny') ? 1 : 0, (el.querySelector('.mk') || {}).textContent || ''].join('|');
}
/* Patch the slots of a grid element to match new grid HTML: unchanged slots keep their element and <img>,
   only state classes are synced. onNew(el) binds a slot element that had to be replaced. Returns false when
   the grid has a different number of slots (caller does a full redraw). */
function patchSlots(grid, html, onNew) {
  const els = [...grid.querySelectorAll('.slot')];
  const tpl = document.createElement('template');
  tpl.innerHTML = html;
  const want = [...tpl.content.children];
  if (!els.length || els.length !== want.length) return false;
  want.forEach((w, i) => {
    const el = els[i];
    if (slotCore(el) === slotCore(w)) { SLOT_STATE.forEach(c => el.classList.toggle(c, w.classList.contains(c))); return; }
    const oi = el.querySelector('img'), wi = w.querySelector('img');
    if (oi && wi && oi.getAttribute('src') === wi.getAttribute('src')) wi.replaceWith(oi); // keep the loaded sprite
    el.replaceWith(w);
    if (onNew) onNew(w);
  });
  return true;
}
function patchGrid(box) {
  const hb = homeBoxes();
  if (!box || hb[boxIdx] !== box) return false;
  return patchSlots($('#grid'), gridHtml(pkms, box, { filter: true, selSet: selected, drag: !selMode }), w => bindSlot(w, box));
}
function refreshAfterMove(targetBox) {
  const hb = homeBoxes(), shown = hb[boxIdx];
  if (!patchGrid(shown)) renderBoxes();
  const cnt = shown ? inBox(pkms, shown.id).length : 0;
  $('#boxcount').textContent = `${cnt}/${shown ? shown.slotCount : 30} · box ${hb.length ? boxIdx + 1 : 0} of ${hb.length}`;
  if (boxView === 'list') renderTable();
  if (boxView === 'all') renderAll();
  renderLandPanels();
  updateSelBar();
}
function onSlotTap(box, slot, id) {
  if (placing) {
    if (!id) return moveMany([...selected], box, slot, false);
    if (selected.size === 1 && !selected.has(id)) return moveMany([...selected], box, slot, true);
    return toast('Tap an empty slot (or one Pokémon to swap with)');
  }
  if (selMode) {
    if (!id) return;
    selected.has(id) ? selected.delete(id) : selected.add(id);
    return renderBoxes();
  }
  if (id) {
    lprevId = id;
    if (landMQ.matches) { renderLandPreview(); return; }
    openSummary(pkms.find(p => p.id === id));
  }
}
/* Moves are shown at once (optimistic) and saved to PKVault in the background, one after another.
   Before this, the UI waited for move (≈0.3–0.7 s) + save (≈0.8–1.6 s) + a full reload of every list. */
let moveQueue = Promise.resolve(), pendingMoves = 0, moveSyncFailed = false;
function syncMove(body) {
  pendingMoves++;
  moveQueue = moveQueue.then(async () => {
    await api('api/vault/storage/move/pkm', { ...J('PUT', body), keepalive: true });
    await commit();
  }).catch(e => {
    moveSyncFailed = true;
    toast('Move failed to save: ' + e.message, 5000);
  }).then(async () => {
    pendingMoves--;
    if (pendingMoves === 0 && moveSyncFailed) {
      // background refresh so the bank, list and All views match the server; also restores the old
      // positions if a save failed
      moveSyncFailed = false;
      await load();
      toast('Reloaded the boxes from the server', 3000);
    }
  });
}
function applyLocalMove(ids, box, slots, allowSwap) {
  const moving = ids.map(id => pkms.find(p => p.id === id)).filter(Boolean);
  if (moving.length !== ids.length) return false;
  if (allowSwap && ids.length === 1) {
    const m = moving[0];
    const occ = pkms.find(p => String(p.boxId) === String(box.id) && p.boxSlot === slots[0] && p.id !== m.id);
    if (occ) { occ.boxId = m.boxId; occ.boxSlot = m.boxSlot; } // swap: the other Pokémon takes the old slot
    m.boxId = box.id; m.boxSlot = slots[0];
    return true;
  }
  moving.forEach((p, i) => { p.boxId = box.id; p.boxSlot = slots[i]; });
  return true;
}
async function moveMany(ids, box, startSlot, allowSwap) {
  if (!box || !ids.length) return;
  const used = new Set(inBox(pkms, box.id).filter(p => !ids.includes(p.id)).map(p => p.boxSlot));
  const n = box.slotCount || 30, slots = [];
  if (allowSwap && ids.length === 1) slots.push(startSlot);
  else for (let s = startSlot; slots.length < ids.length && s < n; s++) if (!used.has(s)) slots.push(s);
  if (slots.length < ids.length) for (let s = 0; slots.length < ids.length && s < startSlot; s++) if (!used.has(s)) slots.push(s);
  if (slots.length < ids.length) return toast(`Not enough free slots in ${box.name}`);
  const body = { pkmIds: ids, sourceSaveId: null, targetSaveId: null, targetBoxId: String(box.id), targetBoxSlots: slots, attached: false };
  // no toast for a move or swap inside the box on screen; only say where it went when it changed box
  const otherBox = ids.some(id => { const q = pkms.find(p => p.id === id); return q && String(q.boxId) !== String(box.id); });
  const local = applyLocalMove(ids, box, slots, allowSwap);
  if (otherBox) toast(ids.length > 1 ? `Moved ${ids.length} Pokémon to ${box.name}` : `Moved to ${box.name}`);
  exitSelect();
  if (local) refreshAfterMove(box); else await load();
  syncMove(body);
}
function setBoxView(v) { boxView = v; $$('#box-view-seg button').forEach(b => b.classList.toggle('on', b.dataset.view === v)); ['box','list','all'].forEach(x => $('#view-' + x).hidden = x !== v); }
$$('#box-view-seg button').forEach(b => b.onclick = () => setBoxView(b.dataset.view));
$('#prev').onclick = () => { const n = homeBoxes().length; if (n) { boxIdx = (boxIdx - 1 + n) % n; renderBoxes(); } };
$('#next').onclick = () => { const n = homeBoxes().length; if (n) { boxIdx = (boxIdx + 1) % n; renderBoxes(); } };
$('#box-search').oninput = renderBoxes;
// swipe between boxes on phones (skipped while a Pokémon is being dragged)
(() => { let x0 = null; const g = $('#boxcard');
  g.addEventListener('touchstart', e => { x0 = td.active ? null : e.touches[0].clientX; }, { passive: true });
  g.addEventListener('touchend', e => { if (x0 === null || td.active) { x0 = null; return; } const dx = e.changedTouches[0].clientX - x0; x0 = null; if (Math.abs(dx) > 60 && !placing) (dx < 0 ? $('#next') : $('#prev')).click(); }, { passive: true }); })();


/* ---------- touch drag & drop (long-press a Pokémon, drag to a slot, another box via the ◀ ▶ arrows, or a box in All) ---------- */
const td = { timer: null, active: false, pend: null, ids: [], ghost: null, over: null, hoverBtn: null, hoverT: null, pid: null, suppressClick: false, srcEl: null };
function tdClearHover() {
  if (td.hoverBtn) td.hoverBtn.classList.remove('drophover');
  td.hoverBtn = null; clearTimeout(td.hoverT); td.hoverT = null;
}
function tdCancelPending() { clearTimeout(td.timer); td.timer = null; td.pend = null; $$('#grid .slot.pressing').forEach(x => x.classList.remove('pressing')); }
function tdEnd() {
  tdCancelPending(); tdClearHover();
  if (td.ghost) td.ghost.remove();
  td.ghost = null;
  $$('.over').forEach(x => x.classList.remove('over'));
  if (td.srcEl) td.srcEl.classList.remove('dragging');
  td.srcEl = null;
  document.body.classList.remove('tdrag');
  td.active = false; td.ids = []; td.pid = null;
}
function tdStart(slotEl, x, y) {
  const id = slotEl.dataset.id;
  td.active = true;
  td.ids = (selMode && selected.has(id)) ? [...selected] : [id];
  td.srcEl = slotEl; slotEl.classList.remove('pressing'); slotEl.classList.add('dragging');
  document.body.classList.add('tdrag');
  const g = document.createElement('div');
  g.className = 'drag-ghost';
  const img = slotEl.querySelector('img');
  g.innerHTML = (img ? `<img src="${img.src}" alt="">` : '') + (td.ids.length > 1 ? `<b>${td.ids.length}</b>` : '');
  const gImg = g.querySelector('img');
  if (img && gImg && img.classList.contains('sprfit')) { // #4: keep the drag ghost the same size as the slot sprite
    for (const k of ['--spr-w', '--spr-h', '--spr-x', '--spr-y']) gImg.style.setProperty(k, img.style.getPropertyValue(k));
    gImg.classList.add('sprfit');
  }
  document.body.appendChild(g);
  td.ghost = g;
  tdMove(x, y);
  if (navigator.vibrate) try { navigator.vibrate(15); } catch {}
  toast(td.ids.length > 1 ? `Dragging ${td.ids.length} Pokémon · drop on a slot, or hold over ◀ ▶ to change box` : 'Dragging · drop on a slot, or hold over ◀ ▶ to change box', 2200);
}
function tdTargetAt(x, y) {
  const el = document.elementFromPoint(x, y);
  if (!el) return null;
  return el.closest('#grid .slot, #prev, #next, .mini[data-box], #box-view-seg [data-view="all"]');
}
function tdMove(x, y) {
  if (!td.ghost) return;
  td.ghost.style.transform = `translate(${x}px, ${y}px)`;
  const t = tdTargetAt(x, y);
  $$('.over').forEach(o => { if (o !== t) o.classList.remove('over'); });
  if (t && t.matches('#grid .slot, .mini[data-box]')) t.classList.add('over');
  // hovering an arrow / the All tab for a moment switches box while still holding
  if (t && t.matches('#prev, #next, #box-view-seg [data-view="all"]')) {
    if (td.hoverBtn !== t) {
      tdClearHover(); td.hoverBtn = t; t.classList.add('drophover');
      const step = () => {
        if (t.id === 'prev' || t.id === 'next') { t.click(); setTimeout(() => t.classList.add('drophover'), 0); }
        else if (boxView !== 'all') setBoxView('all');
        td.hoverT = setTimeout(step, 900);
      };
      td.hoverT = setTimeout(step, 650);
    }
  } else tdClearHover();
}
async function tdDrop(x, y) {
  const t = tdTargetAt(x, y);
  const ids = td.ids.slice();
  const hb = homeBoxes();
  tdEnd();
  if (!t || !ids.length) return;
  if (t.matches('#grid .slot')) {
    const box = hb[boxIdx];
    const slot = +t.dataset.slot, occ = t.dataset.id;
    if (occ && ids.includes(occ)) return;
    await moveMany(ids, box, slot, ids.length === 1);
  } else if (t.id === 'prev' || t.id === 'next') {
    const n = hb.length; if (n < 2) return;
    const box = hb[(boxIdx + (t.id === 'next' ? 1 : -1) + n) % n];
    await moveMany(ids, box, 0, false);
  } else if (t.matches('.mini[data-box]')) {
    const box = hb[+t.dataset.box];
    await moveMany(ids, box, 0, false);
  }
}
/* v5 iOS drag: one pointer pipeline for touch/pen + a Touch-event fallback, 300 ms long-press, page scroll blocked while dragging */
const TD_HOLD = 220, TD_SLOP = 12; // was 300 ms; the slot now shows a 'press' ring straight away
function tdPending(slotEl, x, y, pid) {
  if (placing || td.active) return;
  td.pend = { x, y, el: slotEl, pid };
  slotEl.classList.add('pressing');
  clearTimeout(td.timer);
  td.timer = setTimeout(() => {
    if (!td.pend) return;
    const q = td.pend; td.pend = null; td.pid = q.pid;
    tdStart(q.el, q.x, q.y);
    try { if (q.pid != null && q.el.setPointerCapture) q.el.setPointerCapture(q.pid); } catch {}
  }, TD_HOLD);
}
function tdFinish(x, y) {
  tdCancelPending();
  if (td.active) { td.suppressClick = true; tdDrop(x, y); setTimeout(() => td.suppressClick = false, 450); }
}
if (window.PointerEvent) {
  document.addEventListener('pointerdown', e => {
    if (e.pointerType === 'mouse') return;
    const slotEl = e.target.closest && e.target.closest('#grid .slot[data-id]');
    if (!slotEl) return;
    tdPending(slotEl, e.clientX, e.clientY, e.pointerId);
  }, { passive: true });
  document.addEventListener('pointermove', e => {
    if (td.pend && Math.hypot(e.clientX - td.pend.x, e.clientY - td.pend.y) > TD_SLOP) tdCancelPending();
    if (td.active) tdMove(e.clientX, e.clientY);
  }, { passive: true });
  document.addEventListener('pointerup', e => tdFinish(e.clientX, e.clientY), { passive: true });
  document.addEventListener('pointercancel', () => { tdCancelPending(); if (td.active) tdEnd(); }, { passive: true });
} else {
  const t0 = e => e.touches && e.touches[0];
  document.addEventListener('touchstart', e => {
    const t = t0(e); if (!t || e.touches.length > 1) return;
    const slotEl = t.target.closest && t.target.closest('#grid .slot[data-id]');
    if (slotEl) tdPending(slotEl, t.clientX, t.clientY, null);
  }, { passive: true });
  document.addEventListener('touchmove', e => {
    const t = t0(e); if (!t) return;
    if (td.pend && Math.hypot(t.clientX - td.pend.x, t.clientY - td.pend.y) > TD_SLOP) tdCancelPending();
    if (td.active) tdMove(t.clientX, t.clientY);
  }, { passive: true });
  document.addEventListener('touchend', e => { const t = e.changedTouches && e.changedTouches[0]; tdFinish(t ? t.clientX : 0, t ? t.clientY : 0); }, { passive: true });
  document.addEventListener('touchcancel', () => { tdCancelPending(); if (td.active) tdEnd(); }, { passive: true });
}
// stop iOS from scrolling/bouncing the page once a drag has started
document.addEventListener('touchmove', e => { if (td.active && e.cancelable) e.preventDefault(); }, { passive: false });
document.addEventListener('contextmenu', e => { if (td.active || (e.target.closest && e.target.closest('#grid .slot[data-id]'))) e.preventDefault(); });
document.addEventListener('selectstart', e => { if (td.active || (e.target.closest && e.target.closest('#grid .slot'))) e.preventDefault(); });

/* multi-select */
function exitSelect() { selMode = false; placing = false; selected.clear(); $('#sel-toggle') && ($('#sel-toggle').textContent = '☑ Select'); }
function updateSelBar() {
  $('#selbar').hidden = !selMode;
  $('#sel-toggle').classList.toggle('on', selMode);
  $('#sel-count').textContent = placing ? `Tap where to put ${selected.size}` : `${selected.size} selected`;
  $('#sel-place').textContent = placing ? 'Cancel move' : 'Move…';
  ['#sel-place', '#sel-tobox', '#sel-release'].forEach(s => $(s).disabled = !selected.size);
  document.body.classList.toggle('placing', placing);
}
$('#sel-toggle').onclick = () => { if (selMode) exitSelect(); else { selMode = true; setBoxView('box'); } renderBoxes(); };
$('#sel-done').onclick = () => { exitSelect(); renderBoxes(); };
$('#sel-place').onclick = () => { placing = !placing; renderBoxes(); };
$('#sel-tobox').onclick = () => pickBox('Move to which box?', box => moveMany([...selected], box, 0, false));
$('#sel-release').onclick = () => releaseMany([...selected].map(id => pkms.find(p => p.id === id)).filter(Boolean));

function pickBox(title, cb) {
  const hb = homeBoxes();
  openSheet(`<h3>${esc(title)}</h3><div class="boxpick">${hb.map((b, i) => `<button data-i="${i}" style="background:${wallOf(b)}"><b>${esc(b.name)}</b><span>${inBox(pkms, b.id).length}/${b.slotCount}</span></button>`).join('')}</div>`);
  $$('#sheet-body .boxpick button').forEach(btn => btn.onclick = () => { closeSheet(); cb(hb[+btn.dataset.i]); });
}

/* ---------- box management (PKVault boxes + wallpaper in pkmaker meta) ---------- */
async function addBox() {
  const hb = homeBoxes();
  const name = prompt('Name for the new box', `Box ${hb.length + 1}`);
  if (name === null) return;
  try {
    const r = await api(`api/vault/storage/main/box?bankId=${encodeURIComponent(mainBank())}`, { method: 'POST' });
    await commit();
    const all = await api('api/vault/storage/box');
    const before = new Set(boxes.map(b => String(b.id)));
    const nb = all.find(b => !before.has(String(b.id)) && b.type === 0) || (r && r.mainBoxes && Object.values(r.mainBoxes.data || {}).find(b => !before.has(String(b.id))));
    if (nb && name.trim() && name.trim() !== nb.name) await updateBox(nb, { boxName: name.trim().slice(0, 64) });
    await load();
    boxIdx = Math.max(0, homeBoxes().findIndex(b => nb && String(b.id) === String(nb.id)));
    setBoxView('box'); renderBoxes();
    toast(`Added ${name.trim() || 'box'}`);
  } catch (e) { toast('Could not add box: ' + e.message, 5000); }
}
async function updateBox(box, changes) {
  const body = { boxId: String(box.id), boxName: box.name, order: box.order, bankId: String(box.bankId), slotCount: box.slotCount, type: box.type, ...changes };
  await api('api/vault/storage/main/box', J('PUT', body));
  await commit();
}
const boxDeleteNote = (count, boxCount) => count
  ? `Move the ${count} Pokémon out of this box first.`
  : boxCount < 2 ? 'You need at least one box.' : 'This box is empty and can be deleted.';
function boxOptions() {
  const hb = homeBoxes(), box = hb[boxIdx];
  if (!box) return;
  const count = inBox(pkms, box.id).length;
  const cur = (meta.boxes[box.id] || {}).wall || 'teal';
  openSheet(`<h3>Box options</h3>
    <label class="fld">Name <input id="bo-name" maxlength="64" value="${esc(box.name)}"></label>
    <div class="fld">Wallpaper</div>
    <div class="walls">${Object.entries(WALLS).map(([k, [n, bg]]) => `<button data-wall="${k}" class="${k === cur ? 'on' : ''}" style="background:${bg}" title="${n}"><span>${n}</span></button>`).join('')}</div>
    <div class="row2"><button id="bo-left" ${boxIdx === 0 ? 'disabled' : ''}>◀ Move left</button><button id="bo-right" ${boxIdx === hb.length - 1 ? 'disabled' : ''}>Move right ▶</button></div>
    <div class="row2"><button id="bo-save" class="primary">Save</button><button id="bo-del" class="danger" ${count || hb.length < 2 ? 'disabled' : ''}>Delete box</button></div>
    <p class="muted${count ? ' warn' : ''}" id="bo-del-note">${esc(boxDeleteNote(count, hb.length))}</p>`);
  let wall = cur;
  $$('#sheet-body .walls button').forEach(b => b.onclick = () => { wall = b.dataset.wall; $$('#sheet-body .walls button').forEach(x => x.classList.toggle('on', x === b)); $('#boxcard').style.background = WALLS[wall][1]; });
  $('#bo-save').onclick = async () => {
    try {
      const nm2 = $('#bo-name').value.trim();
      if (nm2 && nm2 !== box.name) await updateBox(box, { boxName: nm2 });
      if (wall !== cur) { meta.boxes[box.id] = { ...(meta.boxes[box.id] || {}), wall }; await saveMeta(); }
      closeSheet(); await load(); toast('Box saved');
    } catch (e) { toast('Save failed: ' + e.message, 5000); }
  };
  const move = async d => {
    const other = hb[boxIdx + d];
    try { await updateBox(box, { order: d < 0 ? other.order - 1 : other.order + 1 }); boxIdx += d; closeSheet(); await load(); toast('Box moved'); }
    catch (e) { toast('Move failed: ' + e.message, 5000); }
  };
  $('#bo-left').onclick = () => move(-1); $('#bo-right').onclick = () => move(1);
  // #9: never delete a box that still holds Pokémon. Ask the server how many are in it right now,
  // so a stale sheet (or another client adding Pokémon meanwhile) can't lose anything.
  // Returns null when it is safe to delete, otherwise the message explaining why not.
  const boxDeleteBlock = async () => {
    try {
      const [pv, bx] = await Promise.all([api('api/vault/storage/main/pkm-version'), api('api/vault/storage/box')]);
      pkms = pv; boxes = bx;
    } catch (e) { return 'Could not check this box, so it was not deleted.'; }
    const c = inBox(pkms, box.id).length, n = homeBoxes().length;
    return c > 0 || n < 2 ? boxDeleteNote(c, n) : null;
  };
  const showBlocked = msg => {
    $('#bo-del').disabled = true;
    const note = $('#bo-del-note');
    if (note) { note.textContent = msg; note.classList.add('warn'); }
    toast(msg, 4000);
  };
  $('#bo-del').onclick = async () => {
    const blocked = await boxDeleteBlock();
    if (blocked) return showBlocked(blocked);
    if (!confirm(`Delete ${box.name}? It is empty.`)) return;
    const blocked2 = await boxDeleteBlock(); // check again after the confirm dialog
    if (blocked2) return showBlocked(blocked2);
    try { await api(`api/vault/storage/main/box/${encodeURIComponent(box.id)}`, { method: 'DELETE' }); await commit(); delete meta.boxes[box.id]; await saveMeta().catch(() => {}); boxIdx = Math.max(0, boxIdx - 1); closeSheet(); await load(); toast('Box deleted'); }
    catch (e) { toast('Delete failed: ' + e.message, 5000); }
  };
}
$('#add-box').onclick = addBox;
$('#box-opts').onclick = boxOptions;
$('#boxname').onclick = boxOptions;

/* box jump list (Home: tap the box to pick another box) */
function boxJump() {
  const hb = homeBoxes();
  openSheet(`<h3>Jump to box</h3><input id="bj-search" type="search" placeholder="Box name" autocomplete="off" class="bjs">
    <div class="boxpick" id="bj-list">${hb.map((b, i) => `<button data-i="${i}" style="background:${wallOf(b)}" class="${i === boxIdx ? 'cur' : ''}"><b>${esc(b.name)}</b><span>${inBox(pkms, b.id).length}/${b.slotCount}</span></button>`).join('')}</div>`);
  const bind = () => $$('#bj-list button').forEach(btn => btn.onclick = () => { boxIdx = +btn.dataset.i; closeSheet(); setBoxView('box'); renderBoxes(); });
  bind();
  $('#bj-search').oninput = e => {
    const q = e.target.value.trim().toLowerCase();
    $$('#bj-list button').forEach(btn => btn.hidden = q && !hb[+btn.dataset.i].name.toLowerCase().includes(q));
  };
}
$('#box-jump').onclick = boxJump;

/* ---------- filter & sort ---------- */
function opts(list, cur, all = 'Any') { return `<option value="">${all}</option>` + list.map(([v, t]) => `<option value="${esc(v)}" ${String(cur) === String(v) ? 'selected' : ''}>${esc(t)}</option>`).join(''); }
$('#filter-btn').onclick = () => {
  const hp = homePkms();
  const games = [...new Set(hp.map(p => p.version))].map(v => [v, gameName(v)]);
  const balls = [...new Set(hp.map(p => p.ball))].map(v => [v, BALLS[v] || 'Ball ' + v]);
  const types = (names ? names.types.slice(0, 18) : []).map((t, i) => [i, t]);
  openSheet(`<h3>Filter &amp; sort</h3>
    <div class="fgrid">
      <label>Sort <select id="f-sort">${[['box','Box order'],['dex','Pokédex No.'],['name','Name'],['level','Level'],['met','Newest met']].map(([v, t]) => `<option value="${v}" ${sortBy === v ? 'selected' : ''}>${t}</option>`).join('')}</select></label>
      <label>Type <select id="f-type">${opts(types, filt.type)}</select></label>
      <label>Shiny <select id="f-shiny">${opts([['y','Shiny only'],['n','Not shiny']], filt.shiny)}</select></label>
      <label>Gender <select id="f-gender">${opts([[0,'♂ Male'],[1,'♀ Female'],[2,'Genderless']], filt.gender)}</select></label>
      <label>Game of origin <select id="f-game">${opts(games, filt.game)}</select></label>
      <label>Ball <select id="f-ball">${opts(balls, filt.ball)}</select></label>
      <label>Level from <input id="f-lvmin" type="number" min="1" max="100" value="${esc(filt.lvMin)}"></label>
      <label>to <input id="f-lvmax" type="number" min="1" max="100" value="${esc(filt.lvMax)}"></label>
      <label>Source <select id="f-src">${opts([['maker','Made / imported'],['save','From a game save']], filt.src)}</select></label>
      <label class="chk"><input type="checkbox" id="f-gmax" ${filt.gmax ? 'checked' : ''}> Gigantamax</label>
      <label class="chk"><input type="checkbox" id="f-alpha" ${filt.alpha ? 'checked' : ''}> Alpha</label>
    </div>
    <div class="row2"><button id="f-apply" class="primary">Apply</button><button id="f-clear">Clear</button></div>
    <p class="muted">In the box view, Pokémon that don't match are dimmed, like in Home. The List view shows only matches.</p>`);
  $('#f-apply').onclick = () => {
    sortBy = $('#f-sort').value; tableSort = { k: sortBy, d: 1 };
    Object.assign(filt, { type: $('#f-type').value, shiny: $('#f-shiny').value, gender: $('#f-gender').value, game: $('#f-game').value, ball: $('#f-ball').value, lvMin: $('#f-lvmin').value, lvMax: $('#f-lvmax').value, src: $('#f-src').value, gmax: $('#f-gmax').checked, alpha: $('#f-alpha').checked });
    closeSheet(); renderBoxes();
  };
  $('#f-clear').onclick = () => { Object.assign(filt, { type: '', shiny: '', game: '', ball: '', gender: '', gmax: false, alpha: false, lvMin: '', lvMax: '', src: '' }); sortBy = 'box'; tableSort = { k: 'box', d: 1 }; closeSheet(); renderBoxes(); };
};

/* ---------- list (table) view ---------- */
const TCOLS = [['dex', 'No.'], ['name', 'Pokémon'], ['level', 'Lv'], ['types', 'Type'], ['ball', 'Ball'], ['game', 'Game'], ['box', 'Box']];
const ballImg = (p, cls = 'ballimg') => BALL_SPR[p.ball] ? `<img class="${cls}" src="${ITEM_SPR}${BALL_SPR[p.ball]}.png" alt="${esc(BALLS[p.ball] || '')}" title="${esc(BALLS[p.ball] || '')}">` : '';
function renderTable() {
  const rows = homePkms().filter(matches);
  const k = tableSort.k;
  const cmp = SORTS[k] || (k === 'ball' ? (a, b) => a.ball - b.ball : k === 'game' ? (a, b) => gameName(a.version).localeCompare(gameName(b.version)) : k === 'types' ? (a, b) => (ptypes(a)[0] ?? 0) - (ptypes(b)[0] ?? 0) : SORTS.box);
  rows.sort((a, b) => cmp(a, b) * tableSort.d);
  const th = ([c, t]) => `<th data-k="${c}" class="c-${c} ${k === c ? 'on' : ''}">${t}${k === c ? (tableSort.d > 0 ? ' ▲' : ' ▼') : ''}</th>`;
  const narrow = (window.innerWidth || 999) <= 480 || (document.documentElement.clientWidth || 999) <= 480;
  // Narrow (phone / dashboard tile): one compact row per Pokémon, details on two lines, so nothing runs off the edge.
  if (narrow) {
    $('#ptable').className = 'ptable compact';
    $('#ptable').innerHTML = `<thead><tr><th></th>` + [['name', 'Pokémon · No. · ball · game'], ['level', 'Lv']].map(th).join('') + `</tr></thead><tbody>` +
      (rows.map(p => `<tr data-id="${esc(p.id)}"><td class="c-spr"><img src="${sprite(p)}" alt="" loading="lazy"></td><td class="c-main">
        <div class="l1"><span class="no">#${String(p.species).padStart(4, '0')}</span> <b>${esc(spName(p))}</b>${p.isShiny ? ' <span class="star">★</span>' : ''} ${genderSym(p.gender)} <span class="tys">${ptypes(p).map(typeChip).join('')}</span></div>
        <div class="l2">${ballImg(p)}<span>${esc(BALLS[p.ball] || '')}</span><span class="dot">·</span><span>${esc(gameName(p.version))}</span><span class="dot">·</span><span>${esc((boxOf(p) || {}).name || '')}</span></div></td>
        <td class="c-lv">${p.level}</td></tr>`).join('') || `<tr><td colspan="3" class="muted">Nothing matches</td></tr>`) + '</tbody>';
  } else {
    $('#ptable').className = 'ptable';
    $('#ptable').innerHTML = `<thead><tr><th></th>${TCOLS.map(th).join('')}</tr></thead><tbody>` +
      (rows.map(p => `<tr data-id="${esc(p.id)}"><td><img src="${sprite(p)}" alt="" loading="lazy"></td><td>${p.species}</td><td class="nmcell">${esc(spName(p))}${p.isShiny ? ' <span class="star">★</span>' : ''} ${genderSym(p.gender)}</td><td>${p.level}</td><td>${ptypes(p).map(typeChip).join('')}</td><td>${ballImg(p) || esc(BALLS[p.ball] || '')}</td><td>${esc(gameName(p.version))}</td><td>${esc((boxOf(p) || {}).name || '')}</td></tr>`).join('') || `<tr><td colspan="8" class="muted">Nothing matches</td></tr>`) + '</tbody>';
  }
  $$('#ptable th[data-k]').forEach(th2 => th2.onclick = () => { tableSort = tableSort.k === th2.dataset.k ? { k: th2.dataset.k, d: -tableSort.d } : { k: th2.dataset.k, d: 1 }; renderTable(); });
  $$('#ptable tr[data-id]').forEach(tr => tr.onclick = () => openSummary(pkms.find(p => p.id === tr.dataset.id)));
}
window.addEventListener('resize', () => { if (boxView === 'list') renderTable(); });

/* ---------- landscape side panels (box list + selected-Pokémon preview) ---------- */
let lprevId = null;
const landMQ = window.matchMedia('(orientation: landscape) and (max-height: 560px)');
function renderLandPanels() {
  const list = $('#lbox-list');
  if (!list) return;
  const hb = homeBoxes();
  list.innerHTML = hb.map((b, i) => `<button class="lbox ${i === boxIdx ? 'cur' : ''}" data-i="${i}" style="background:${wallOf(b)}"><span>${esc(b.name)}</span><span>${inBox(pkms, b.id).length}/${b.slotCount}</span></button>`).join('')
    + `<button class="lbox add" id="lbox-add" style="background:#ffffffcc;color:var(--teal3);text-shadow:none">＋ Add box</button>`;
  list.querySelectorAll('.lbox[data-i]').forEach(b => b.onclick = () => { boxIdx = +b.dataset.i; renderBoxes(); });
  $('#lbox-add').onclick = addBox;
  $$('#lside-boxes [data-proxy]').forEach(b => b.onclick = () => $(b.dataset.proxy).click());
  const st = $('#sel-toggle'); $('#lside-boxes [data-proxy="#sel-toggle"]').classList.toggle('on', st.classList.contains('on'));
  const fb = $('#filter-btn'); $('#lfilter-btn').classList.toggle('on', fb.classList.contains('on'));
  renderLandPreview();
}
function renderLandPreview() {
  const box = $('#lprev');
  if (!box) return;
  const p = lprevId && pkms.find(x => x.id === lprevId);
  if (!p) {
    box.innerHTML = `<div class="lp-empty">Tap a Pokémon to preview it here.<br><br>Tip: long-press a Pokémon to drag it.</div>`;
    return;
  }
  const origin = ORIGIN(+p.version);
  box.innerHTML = `<div class="lp-hero"><img class="spr" src="${sprite(p)}" alt="">
      <div class="lp-name">${esc(spName(p))}${p.isShiny ? ' <span class="star">★</span>' : ''}</div>
      <div class="lp-sub">No. ${String(p.species).padStart(4, '0')} · Lv. ${p.level} ${genderSym(p.gender)}</div>
      <div class="lp-types">${ptypes(p).map(typeChip).join('')}</div></div>
    <dl class="lp-dl">
      <dt>Ball</dt><dd>${ballImg(p)} ${esc(BALLS[p.ball] || '')}</dd>
      <dt>Game</dt><dd>${esc(gameName(p.version))} ${origin ? esc(origin[0]) : ''}</dd>
      <dt>Nature</dt><dd>${esc(nm('natures', p.nature))}</dd>
      <dt>Box</dt><dd>${esc((boxOf(p) || {}).name || '')}</dd>
    </dl>
    <div class="lp-actions"><button id="lp-summary">Summary</button></div>`;
  $('#lp-summary').onclick = () => openSummary(p);
}
landMQ.addEventListener && landMQ.addEventListener('change', () => renderBoxes());

/* ---------- all boxes overview ---------- */
function renderAll() {
  const hb = homeBoxes();
  $('#allboxes').innerHTML = hb.map((b, i) => {
    const here = inBox(pkms, b.id);
    let g = '';
    for (let s = 0; s < Math.max(30, b.slotCount); s++) { const p = here.find(x => x.boxSlot === s); g += `<div>${p ? `<img src="${sprite(p)}" loading="lazy" alt="">` : ''}</div>`; }
    return `<div class="mini" data-box="${i}" style="background:${wallOf(b)}"><h4><span>${esc(b.name)}</span><span>${here.length}/${b.slotCount}</span></h4><div class="g">${g}</div></div>`;
  }).join('') + `<button class="mini add" id="all-add"><span>＋</span>Add box</button>`;
  $$('.mini[data-box]').forEach(el => el.onclick = () => { boxIdx = +el.dataset.box; setBoxView('box'); renderBoxes(); });
  $('#all-add').onclick = addBox;
}

/* ---------- summary sheet ---------- */
function hexChart(stats, base) {
  const cx = 75, cy = 75, R = 52;
  const max = Math.max(200, ...stats);
  const pt = (i, r) => { const a = -Math.PI / 2 + i * Math.PI / 3; return [cx + r * Math.cos(a), cy + r * Math.sin(a)]; };
  const poly = arr => arr.map((v, i) => pt(i, R * Math.min(1, v / max)).map(n => n.toFixed(1)).join(',')).join(' ');
  let rings = '';
  for (const f of [0.25, 0.5, 0.75, 1]) rings += `<polygon points="${[0,1,2,3,4,5].map(i => pt(i, R * f).map(n => n.toFixed(1)).join(',')).join(' ')}" fill="none" stroke="#b9dcd7" stroke-width="1"/>`;
  const axes = [0,1,2,3,4,5].map(i => { const [x, y] = pt(i, R); return `<line x1="${cx}" y1="${cy}" x2="${x}" y2="${y}" stroke="#b9dcd7"/>`; }).join('');
  const labels = STAT.map((s, i) => { const [x, y] = pt(i, R + 14); return `<text x="${x}" y="${y}" font-size="10" text-anchor="middle" dominant-baseline="middle" fill="#4d6b6f">${s}</text>`; }).join('');
  return `<svg viewBox="0 0 150 150" width="150" height="150">${rings}${axes}<polygon points="${poly(base || [])}" fill="#9fd8d0" fill-opacity=".45" stroke="#7fc4bb"/><polygon points="${poly(stats)}" fill="#1cc0b1" fill-opacity=".45" stroke="#0f9a8d" stroke-width="2"/>${labels}</svg>`;
}
const judgeIv = v => v >= 31 ? 'Best' : v === 30 ? 'Fantastic' : v >= 21 ? 'Very good' : v >= 11 ? 'Pretty good' : v >= 1 ? 'Decent' : 'No good';
const judgeTotal = t => t >= 151 ? 'Outstanding potential!' : t >= 121 ? 'Relatively superior potential' : t >= 91 ? 'Above-average ability' : 'Decent ability';
const prettyRibbon = k => k.replace(/^Ribbon/, '').replace(/^Mark(.*)/, '$1 Mark').replace(/([a-z])([A-Z0-9])/g, '$1 $2').trim();
/* export works for every Pokémon: external/maker files by path, save Pokémon extracted read-only from the save by pkmaker */
function exportLink(p) {
  const file = base(p.filepath);
  let href = null, ext = 'pk';
  if (p.saveId) {
    const sv = saves[p.saveId] || saves[String(p.saveId)];
    if (sv && sv.path) { href = `${DIR}api/maker/export-save?save=${encodeURIComponent(sv.path)}&box=${p.boxId}&slot=${p.boxSlot}`; ext = 'pk' + (p.generation || ''); }
  } else if (p.filepath && /\.(pk\w*|ek\w*|pb\d|pa\d|ck3|xk3|bk4|rk4)$/i.test(file)) {
    href = `${DIR}api/maker/export?path=${encodeURIComponent(p.filepath)}`; ext = file.split('.').pop();
  }
  if (!href) return `<span class="muted">No file to export for this Pokémon.</span>`;
  const dl = `${nm('species', p.species).toLowerCase().replace(/[^a-z0-9]+/g, '-')}-${(p.nickname || '').toLowerCase().replace(/[^a-z0-9]+/g, '') || 'pkm'}.${ext}`.replace(/-\./, '.');
  return `<a class="btn" href="${href}" download="${esc(dl)}">⇩ Export .${esc(ext)}</a>`;
}
const MARK_NAMES = ['Circle', 'Triangle', 'Square', 'Heart', 'Star', 'Diamond'];
const MARK_SHAPES = ['●', '▲', '■', '♥', '★', '◆'];
function markingCount(p) { const g = +p.generation || 9; return g <= 2 ? 0 : g === 3 ? 4 : 6; }
function markingsHtml(p) {
  const n = markingCount(p);
  if (!n) return '';
  const mk = p.markings || [];
  const file = base(p.filepath);
  const editable = !p.saveId && p.isExternal && !!makerInfo[file];
  const colored = (+p.generation || 0) >= 7;
  return `<h4>Markings</h4><div class="markings" id="markings" data-edit="${editable ? 1 : 0}">${Array.from({ length: n }, (_, i) => {
    const x = +mk[i] || 0; const v = colored ? (x >= 2 ? x - 1 : x) : (x ? 1 : 0); /* PKVault reports colored marks as 2=blue,3=pink; PKHeX/game values are 1=blue,2=pink */
    return `<button type="button" class="mark m${v}" data-i="${i}" data-v="${v}" ${editable ? '' : 'disabled'} title="${MARK_NAMES[i]}" aria-label="${MARK_NAMES[i]}">${MARK_SHAPES[i]}</button>`;
  }).join('')}</div><p class="muted">${editable ? `Tap a marking to change it: off → ${colored ? 'blue → pink' : 'on'}${colored ? ' → off' : ' → off'}.` : p.saveId ? 'Markings of Pokémon in a game save can be changed in PKVault.' : 'Read-only.'}</p>`;
}
async function saveMarkings(p, marks) {
  const file = base(p.filepath);
  try {
    await api(`api/maker/pkm/${encodeURIComponent(file)}/markings`, J('PUT', marks));
    await load();
    toast('Markings saved');
  } catch (e) { toast('Could not save markings: ' + e.message, 5000); }
}
function openSummary(p) {
  if (!p) return;
  const file = base(p.filepath), m = makerInfo[file];
  const types = ptypes(p);
  const stats = p.stats || [], ivs = p.iVs || [], evs = p.eVs || [];
  const maxStat = Math.max(...stats, 1);
  const ball = BALLS[p.ball] || ('Ball #' + p.ball);
  const ballImg = BALL_SPR[p.ball] ? `<img src="${ITEM_SPR}${BALL_SPR[p.ball]}.png" alt="" class="ballimg"> ` : '';
  const moves = (p.moves || []).filter(x => x);
  const ribbons = Object.entries(p.ribbons || {}).filter(([, v]) => v).map(([k]) => k);
  const marks = ribbons.filter(r => /Mark/.test(r)), rib = ribbons.filter(r => !/Mark/.test(r));
  const origin = ORIGIN(+p.version);
  const ivTotal = ivs.reduce((a, b) => a + (b || 0), 0), evTotal = evs.reduce((a, b) => a + (b || 0), 0);
  const ivBest = ivs.length ? Math.max(...ivs) : 0;
  const bestStats = STAT.filter((s, i) => ivs[i] === ivBest).join(', ');
  const canRelease = !p.saveId && (p.isExternal ? !!m : p.canDelete !== false);
  openSheet(`
   <div class="sum-hero"><img src="${sprite(p)}" alt="">
    <div><div class="sum-name">${esc(spName(p))} ${p.isShiny ? '<span class="star">★</span>' : ''} ${p.isAlpha ? '<span class="badge">Alpha</span>' : ''}${p.canGigantamax ? '<span class="badge gx">G-Max</span>' : ''}</div>
     <div class="sum-sub">No. ${String(p.species).padStart(4, '0')} ${esc(nm('species', p.species))} · Lv. ${p.level} ${genderSym(p.gender)}</div>
     <div>${types.map(typeChip).join('')}</div>
     <div class="sum-sub" style="margin-top:6px">${ballImg}${esc(ball)} · ${esc(gameName(p.version))} ${origin ? `<span class="origin" title="Origin mark: ${esc(origin[1])}">${esc(origin[0])}</span>` : ''}</div>
     ${srcTagOf(p) ? `<div style="margin-top:6px"><span class="srctag" title="Source game">★ ${esc(srcTagOf(p).game)}</span> <span class="sum-sub">${srcVerb(srcTagOf(p))}${srcWhen(srcTagOf(p)) ? ' ' + esc(srcWhen(srcTagOf(p))) : ''}</span></div>` : ''}
     ${srcTagOf(p) && srcTagOf(p).hack ? `<div style="margin-top:6px"><span class="legal nc" title="PKHeX has no rules for ROM hacks">Legality not checked (ROM hack)</span></div>` : m ? `<div style="margin-top:6px"><span class="legal ${m.legal ? 'y' : 'n'}">${m.legal ? 'Legal (PKHeX)' : 'Not legal'}</span></div>` : ''}
    </div></div>
   <div class="tabs"><button data-tab="info">Info</button><button data-tab="stats">Stats</button><button data-tab="judge">Judge</button><button data-tab="moves">Moves</button><button data-tab="ribbons">Ribbons</button></div>
   <div data-pane="info"><dl>
     <dt>Nature</dt><dd>${esc(nm('natures', p.nature))}</dd>
     <dt>Ability</dt><dd>${esc(nm('abilities', p.ability))}${p.isAbilityHidden ? ' (Hidden)' : ''}</dd>
     <dt>Held item</dt><dd>${p.heldItem ? esc(nm('items', p.heldItem)) : 'None'}</dd>
     <dt>OT / ID</dt><dd>${esc(p.originTrainerName)} / ${p.tid ?? ''}</dd>
     ${srcTagOf(p) ? `<dt>Source game</dt><dd>${esc(srcTagOf(p).game)} · ${srcVerb(srcTagOf(p))}${srcWhen(srcTagOf(p)) ? ' ' + esc(srcWhen(srcTagOf(p))) : ''}${srcTagOf(p).from ? ' from ' + esc(srcTagOf(p).from) : ''}</dd>` : ''}
     ${srcTagOf(p) && srcTagOf(p).hack ? `<dt>Legality</dt><dd>Not checked (${esc(srcTagOf(p).hack)} is a ROM hack)</dd>` : ''}
     ${srcTagOf(p) && (srcTagOf(p).notes || []).length ? `<dt>Conversion notes</dt><dd>${srcTagOf(p).notes.map(esc).join('<br>')}</dd>` : ''}
     <dt>Origin game</dt><dd>${esc(gameName(p.version))} (Gen ${p.generation})</dd>
     <dt>Origin mark</dt><dd>${origin ? `${esc(origin[0])} ${esc(origin[1])}` : 'None'}</dd>
     <dt>Met</dt><dd>${esc(p.originMetLocation || (m && m.metLocation) || '—')}${p.originMetLevel ? ' at Lv. ' + p.originMetLevel : ''}</dd>
     <dt>Met date</dt><dd>${esc(p.originMetDate || (m && m.metDate) || '—')}</dd>
     <dt>Tera type</dt><dd>${p.teraType ? esc(nm('types', p.teraType - 1)) : '—'}</dd>
     <dt>Friendship</dt><dd>${p.friendship ?? '—'}</dd>
     <dt>Stored in</dt><dd>${p.saveId ? 'Game save' : p.isExternal ? 'Made / imported file' : 'PokéBank'}${boxOf(p) ? ' · ' + esc(boxOf(p).name) : ''}</dd>
   </dl></div>
   <div data-pane="stats" hidden><div class="statwrap"><div>
     ${STAT.map((s, i) => `<div class="statrow"><b>${s}</b>${stats[i] ?? ''}<i style="width:${Math.round(100 * (stats[i] || 0) / maxStat)}%"></i></div>`).join('')}
     </div>${hexChart(stats, p.baseStats)}</div>
     <table class="ivtab"><tr><th></th>${STAT.map(s => `<th>${s}</th>`).join('')}<th>Total</th></tr>
      <tr><td>Base</td>${STAT.map((s, i) => `<td>${(p.baseStats || [])[i] ?? ''}</td>`).join('')}<td>${(p.baseStats || []).reduce((a, b) => a + b, 0)}</td></tr>
      <tr><td>IV</td>${STAT.map((s, i) => `<td class="${ivs[i] === 31 ? 'best' : ''}">${ivs[i] ?? ''}</td>`).join('')}<td>${ivTotal}</td></tr>
      <tr><td>EV</td>${STAT.map((s, i) => `<td>${evs[i] ?? ''}</td>`).join('')}<td>${evTotal}/510</td></tr></table></div>
   <div data-pane="judge" hidden>
     <p class="judge-total">${judgeTotal(ivTotal)}</p>
     <div class="judge">${STAT.map((s, i) => `<div><b>${s}</b><span class="jv j${ivs[i] >= 31 ? 5 : ivs[i] >= 30 ? 4 : ivs[i] >= 21 ? 3 : ivs[i] >= 11 ? 2 : ivs[i] >= 1 ? 1 : 0}">${judgeIv(ivs[i] ?? 0)}</span></div>`).join('')}</div>
     <p class="muted">Best stat: ${esc(bestStats)}. Judge wording follows Home / Sword &amp; Shield.</p></div>
   <div data-pane="moves" hidden><div class="moves">${moves.map(x => `<div>${esc(nm('moves', x))}</div>`).join('') || '<div>No moves</div>'}</div></div>
   <div data-pane="ribbons" hidden>
     <h4>Marks (${marks.length})</h4><div class="chips">${marks.map(r => `<span class="chip">${esc(prettyRibbon(r))}</span>`).join('') || '<span class="muted">No marks</span>'}</div>
     <h4>Ribbons (${rib.length})</h4><div class="chips">${rib.map(r => `<span class="chip">${esc(prettyRibbon(r))}</span>`).join('') || '<span class="muted">No ribbons</span>'}</div></div>
   ${markingsHtml(p)}
   <div class="sum-actions">
     ${exportLink(p)}
     ${canRelease ? `<button class="danger" id="sum-release">Release</button>` : ''}
   </div>`);
  const body = $('#sheet-body');
  const setTab = t => { sumTab = t; body.querySelectorAll('.tabs button').forEach(b => b.classList.toggle('on', b.dataset.tab === t)); body.querySelectorAll('[data-pane]').forEach(d => d.hidden = d.dataset.pane !== t); };
  body.querySelectorAll('.tabs button').forEach(b => b.onclick = () => setTab(b.dataset.tab));
  setTab(sumTab);
  if ($('#sum-release')) $('#sum-release').onclick = () => releaseMany([p]);
  const mbox = body.querySelector('#markings');
  if (mbox && mbox.dataset.edit === '1') {
    const colored = (+p.generation || 0) >= 7;
    mbox.querySelectorAll('.mark').forEach(btn => btn.onclick = async () => {
      const n = markingCount(p);
      const marks = Array.from({ length: 6 }, (_, i) => { const b2 = mbox.querySelector(`.mark[data-i="${i}"]`); return b2 ? +b2.dataset.v : 0; });
      const i = +btn.dataset.i;
      marks[i] = colored ? (marks[i] + 1) % 3 : (marks[i] ? 0 : 1);
      btn.dataset.v = marks[i]; btn.className = `mark m${marks[i]}`;
      mbox.querySelectorAll('.mark').forEach(x => x.disabled = true);
      await saveMarkings(p, marks);
      const np = pkms.find(x => x.id === p.id);
      if (np) openSummary(np);
    });
  }
}
function openSheet(html) { $('#sheet-body').innerHTML = html; $('#sheet').hidden = false; $('#sheet').classList.add('open'); $('#sheet').setAttribute('aria-hidden', 'false'); $('#sheet-bg').hidden = false; $('#sheet').scrollTop = 0; }
function closeSheet() { $('#sheet').hidden = true; $('#sheet').classList.remove('open'); $('#sheet').setAttribute('aria-hidden', 'true'); $('#sheet-bg').hidden = true; }
$('#sheet-close').onclick = closeSheet; $('#sheet-bg').onclick = closeSheet;

/* ---------- release ---------- */
async function releaseMany(list) {
  list = list.filter(p => p && !p.saveId);
  if (!list.length) return;
  const label = list.length === 1 ? spName(list[0]) : `${list.length} Pokémon`;
  if (!confirm(`Release ${label}? This deletes ${list.length === 1 ? 'it' : 'them'} from PokéBank for good.`)) return;
  if (list.length > 3 && !confirm(`Really release all ${list.length}?`)) return;
  let ok = 0; const errs = [];
  for (const p of list) {
    try {
      const file = base(p.filepath);
      if (p.isExternal && makerInfo[file]) await api(`api/maker/pkm/${encodeURIComponent(file)}`, { method: 'DELETE' });
      else { await api('api/vault/storage/main/pkm-version', J('DELETE', { pkmVariantIds: [p.id], deleteAllRelatedVariants: true })); await commit(); }
      delete srcTags()[p.id]; ok++;
    } catch (e) { errs.push(spName(p) + ': ' + e.message); }
  }
  await saveMeta().catch(() => {});
  closeSheet(); exitSelect(); await load();
  toast(errs.length ? `Released ${ok}; failed: ${errs.join('; ').slice(0, 120)}` : `Released ${label}. Bye-bye!`, errs.length ? 6000 : 2600);
}

/* ---------- import ---------- */
$('#import-btn').onclick = () => $('#import-file').click();
/* Save files (.sav .srm .dsv, 3DS "main", ...) go into the Copy / Transfer flow; single Pokémon files (.pk*, under 1 KB) import as before. */
const isSaveFile = f => f.size >= 16384;
const HACK_SAVE = /unbound|radical\s*red|cfru|emerald\s*imperium|rom\s*hack/i;
/* ROM hack saves are recognised by their contents (signature + size), never by file name, and are read in the
   browser; they are never uploaded to PKVault, whose stock PKHeX would misread a CFRU hack as FireRed. */
let ubData = null;
async function openHackSave(f, bytes) {
  if (!ubData) ubData = await api('unbound-data.json');
  const sv = Unbound.parse(bytes, ubData);
  const id = 'hack:unbound:' + sv.trainer.tid + ':' + sv.trainer.sid + ':' + f.name;
  const list = sv.mons.map(m => ({
    id: `${id}:${m.boxId}:${m.boxSlot}`, boxId: m.boxId, boxSlot: m.boxSlot, species: m.species, form: m.form, level: m.level,
    isShiny: m.isShiny, gender: m.gender, pid: m.pid, tid: m.tid, sid: m.sid, nickname: m.nickname,
    isNicknamed: !!m.nickname && m.nickname.toLowerCase() !== nm('species', m.species).slice(0, 10).toLowerCase(),
    blocked: m.blocked, hack: m, hackGame: sv.game }));
  hackSaves[id] = { id, hack: 'unbound', gameLabel: sv.game, tagName: 'Unbound', trainerName: sv.trainer.name, file: f.name,
    boxes: sv.boxes.map(b => ({ id: String(b.id), name: b.name, slotCount: b.slotCount })), list, flagCount: sv.mons.filter(m => m.flags.length).length };
  return { id, count: list.length, blocked: list.filter(p => p.blocked).length };
}
async function importSaves(files) {
  const official = [];
  for (const f of files) {
    const bytes = new Uint8Array(await f.arrayBuffer());
    if (Unbound.isUnbound(bytes)) {
      try {
        const r = await openHackSave(f, bytes);
        trSave = r.id; trMode = 'copy'; trGameFor = null; trPick = null; svIdx = 0;
        show('transfer');
        toast(`Pokémon Unbound save read: ${r.count} Pokémon${r.blocked ? ` (${r.blocked} can't be copied, e.g. eggs)` : ''}. Copy only; the save is never changed.`, 7000);
      } catch (err) { toast(`Could not read ${f.name} as a Pokémon Unbound save: ${err.message}`, 8000); }
      continue;
    }
    if (Unbound.looksCfru(bytes) || HACK_SAVE.test(f.name)) { toast(`${f.name} looks like a ROM hack save PokéBank can't read yet (only Pokémon Unbound so far). It was not uploaded, since it would be misread as the base game.`, 8000); continue; }
    official.push(f);
  }
  if (!official.length) return;
  files = official;
  toast(`Loading ${files.length > 1 ? files.length + ' saves' : files[0].name}…`, 20000);
  try {
    await moveQueue;
    const before = new Set(Object.keys(saves));
    const fd = new FormData();
    files.forEach(f => fd.append('saveFiles', f, f.name));
    // PKVault reads the file names from the query string, not the form
    await api('api/vault/save-infos?' + files.map(f => 'saveFilesNames=' + encodeURIComponent(f.name)).join('&'), { method: 'POST', body: fd });
    await load();
    const nid = Object.keys(saves).find(id => !before.has(id));
    if (nid) trSave = nid;
    trMode = 'copy'; trGameFor = null; trPick = null; svIdx = 0;
    show('transfer');
    toast(nid ? 'Save loaded. Pick a Pokémon to Copy (the save is never changed) or switch to Transfer.' : 'That save is already loaded in PokéBank (same trainer and game), so I opened the loaded one.', 6000);
  } catch (err) { toast('Could not load that save: ' + err.message, 7000); }
}
$('#import-file').onchange = async e => {
  const files = [...e.target.files]; e.target.value = '';
  if (!files.length) return;
  const saveFiles = files.filter(isSaveFile), pkFiles = files.filter(f => !isSaveFile(f));
  if (saveFiles.length) { toast('Saves open on the Transfer tab. Opening there…', 3000); await importSaves(saveFiles); }
  if (!pkFiles.length) return;
  const box = homeBoxes()[boxIdx];
  let ok = 0; const errs = [];
  for (const f of pkFiles) {
    toast(`Importing ${f.name}…`, 10000);
    try {
      const buf = await f.arrayBuffer();
      await api(`api/maker/import?name=${encodeURIComponent(f.name)}&box=${encodeURIComponent(box ? box.id : '')}`, { method: 'POST', headers: { 'Content-Type': 'application/octet-stream' }, body: buf });
      ok++;
    } catch (err) { errs.push(f.name + ': ' + err.message); }
  }
  await load();
  toast(errs.length ? `Imported ${ok}; ${errs.join('; ').slice(0, 140)}` : `Imported ${ok} into ${box ? box.name : 'PokéBank'}`, errs.length ? 7000 : 3000);
};

/* ---------- statistics ---------- */
function bars(map, labeler) {
  const rows = Object.entries(map).sort((a, b) => b[1] - a[1]);
  const max = Math.max(1, ...rows.map(r => r[1]));
  return rows.map(([k, v]) => `<div class="barrow"><span>${labeler(k)}</span><i style="width:${Math.round(100 * v / max)}%"></i><b>${v}</b></div>`).join('') || '<p class="muted">None yet</p>';
}
function renderStats() {
  const hp = homePkms(), hb = homeBoxes();
  const count = (list, f) => list.reduce((m, p) => { for (const k of [].concat(f(p))) m[k] = (m[k] || 0) + 1; return m; }, {});
  const species = new Set(hp.map(p => p.species));
  const slots = hb.reduce((a, b) => a + (b.slotCount || 30), 0);
  const saveCount = Object.values(savePkms).reduce((a, l) => a + l.length, 0);
  $('#stats-body').innerHTML = `
    <div class="statcards">
      <div><b>${hp.length}</b><span>in PokéBank</span></div>
      <div><b>${species.size}</b><span>species</span></div>
      <div><b>${hp.filter(p => p.isShiny).length}</b><span>shiny</span></div>
      <div><b>${hb.length}</b><span>boxes (${hp.length}/${slots} slots)</span></div>
      <div><b>${hp.filter(p => p.isAlpha).length + hp.filter(p => p.canGigantamax).length}</b><span>alpha / G-Max</span></div>
      <div><b>${saveCount}</b><span>in loaded game saves</span></div>
    </div>
    <div class="card"><h4>By game of origin</h4>${bars(count(hp, p => p.version), k => esc(gameName(+k)))}</div>
    <div class="card"><h4>By type</h4>${bars(count(hp, p => ptypes(p)), k => typeChip(+k))}</div>
    <div class="card"><h4>By ball</h4>${bars(count(hp, p => p.ball), k => esc(BALLS[k] || 'Ball ' + k))}</div>
    <div class="card"><h4>By box</h4>${bars(Object.fromEntries(hb.map(b => [b.name, inBox(pkms, b.id).length])), k => esc(k))}</div>
    <div class="card"><h4>Shinies</h4><div class="chips">${hp.filter(p => p.isShiny).map(p => `<span class="chip"><img src="${sprite(p)}" alt="">${esc(spName(p))}</span>`).join('') || '<span class="muted">None yet</span>'}</div></div>`;
}

/* ---------- source-game tag (sidecar) ----------
   Every Pokémon brought in from a game save is tagged with the game the user picked. The tags live in the
   pkmaker sidecar (meta.src), keyed by the PokéBank variant id: PKVault keeps that id for the life of the
   Pokémon, so moving it between boxes, swapping or reloading keeps the tag. If an id is ever lost, the
   Pokémon is matched again by PID + OT + species. */
const SOURCE_GAMES = ['Red', 'Blue', 'Yellow', 'Gold', 'Silver', 'Crystal', 'Ruby', 'Sapphire', 'Emerald', 'FireRed', 'LeafGreen', 'Colosseum', 'XD', 'Diamond', 'Pearl', 'Platinum', 'HeartGold', 'SoulSilver', 'Black', 'White', 'Black 2', 'White 2', 'X', 'Y', 'Omega Ruby', 'Alpha Sapphire', 'Sun', 'Moon', 'Ultra Sun', 'Ultra Moon', "Let's Go, Pikachu!", "Let's Go, Eevee!", 'Sword', 'Shield', 'Brilliant Diamond', 'Shining Pearl', 'Legends: Arceus', 'Scarlet', 'Violet', 'Legends: Z-A'];
const HACK_GAMES = ['Unbound']; // ROM hacks PokéBank can read
const OTHER_GAME = 'Other…';
const srcTags = () => (meta.src = meta.src || {});
function srcTagOf(p) {
  if (!p) return null;
  const t = srcTags();
  if (t[p.id]) return t[p.id];
  return Object.values(t).find(x => x.pid != null && x.pid === p.pid && x.tid === p.tid && x.sid === p.sid && x.species === p.species) || null;
}
const srcWhen = t => t.at ? new Date(t.at).toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' }) : '';
const srcVerb = t => t.mode === 'transfer' ? 'Transferred' : 'Copied';

/* ---------- transfer ---------- */
function saveBoxes(list) {
  const ids = [...new Set(list.map(p => p.boxId))].sort((a, b) => (a < 0) - (b < 0) || a - b);
  return ids.map(id => ({ id: String(id), name: id === -1 ? 'Party' : id < 0 ? 'Special ' + id : 'Box ' + (id + 1), slotCount: id === -1 ? 6 : 30 }));
}
function srcGameName() { return trGame === OTHER_GAME ? trGameOther.trim() : trGame; }
const trSaveObj = () => saves[trSave] || hackSaves[trSave] || null;
const trList = () => hackSaves[trSave] ? hackSaves[trSave].list : (savePkms[trSave] || []);
const trBoxList = () => hackSaves[trSave] ? hackSaves[trSave].boxes : saveBoxes(trList());
const saveLabel = s => s.hack ? s.gameLabel : gameName(s.displayedVersion ?? s.version);
// PKVault ships a bundled Emerald save ("RoC"). It is labelled as a sample so it isn't mistaken for the user's own.
const isSampleSave = s => !!s && /pokemon-emerald-sample\.sav$/i.test(s.path || '');
function renderTrOptions() {
  const s = trSaveObj();
  if (s && s.hack) trMode = 'copy'; // hack saves are read-only: Copy only
  if (trGameFor !== trSave) { // new save picked: start from its game
    trGameFor = trSave;
    const g = s ? (s.hack ? s.tagName : gameName(s.displayedVersion ?? s.version)) : '';
    const known = SOURCE_GAMES.includes(g) || HACK_GAMES.includes(g);
    trGame = known ? g : OTHER_GAME; trGameOther = known ? '' : (g && !/^Game \d+$/.test(g) ? g : '');
  }
  const gs = $('#tr-game');
  if (!gs.options.length) gs.innerHTML = SOURCE_GAMES.map(g => `<option value="${esc(g)}">${esc(g)}</option>`).join('')
    + `<optgroup label="ROM hacks">${HACK_GAMES.map(g => `<option value="${esc(g)}">${esc(g)}</option>`).join('')}</optgroup>`
    + `<option value="${esc(OTHER_GAME)}">Other (type a name)…</option>`;
  gs.value = trGame;
  const oi = $('#tr-game-other'); oi.hidden = trGame !== OTHER_GAME; if (oi.value !== trGameOther) oi.value = trGameOther;
  $$('#tr-mode button').forEach(b => { b.classList.toggle('on', b.dataset.mode === trMode); b.disabled = !!(s && s.hack) && b.dataset.mode === 'transfer'; });
  $('#tr-explain').innerHTML = s && s.hack
    ? `<b>Copy only.</b> PokéBank can read ${esc(s.gameLabel)} saves but can't write them back, so Transfer is off. The save is never changed. Legality isn't checked for ROM hacks.${s.flagCount ? ` <span class="muted">${s.flagCount} Pokémon ${s.flagCount === 1 ? 'has' : 'have'} something with no standard equivalent; it's listed on their summary after copying.</span>` : ''}`
    : trMode === 'copy'
    ? '<b>Copy</b> puts a copy in PokéBank. The game save is <b>never changed</b>, so your emulator or console keeps its own save.'
    : '<b>Transfer</b> moves the Pokémon out of the game save and into PokéBank, like real Pokémon HOME. Only PokéBank\'s copy of the save changes; you put the edited save back yourself.';
}
$$('#tr-mode button').forEach(b => b.onclick = () => { if (b.disabled) return; trMode = b.dataset.mode; trPick = null; renderTransfer(); });
$('#tr-game').onchange = e => { trGame = e.target.value; renderTransfer(); if (trGame === OTHER_GAME) $('#tr-game-other').focus(); };
$('#tr-game-other').oninput = e => { trGameOther = e.target.value; };
function renderTransfer() {
  renderTrOptions();
  const sel = $('#tr-save');
  const all = [...Object.values(saves), ...Object.values(hackSaves)];
  const opts = all.map(s => `<option value="${esc(s.id)}">${isSampleSave(s) ? `Sample save (${esc(saveLabel(s))})` : `${esc(s.trainerName)} · ${esc(saveLabel(s))}`}</option>`).join('') || '<option>No save open</option>';
  if (sel.innerHTML !== opts) sel.innerHTML = opts;
  $('#tr-empty').hidden = all.length > 0;
  if (trSave) sel.value = trSave;
  const list = trList();
  const sb = trBoxList();
  if (svIdx >= sb.length) svIdx = 0;
  const svBox = sb[svIdx];
  $('#sv-boxname').textContent = svBox ? `${svBox.name} · ${inBox(list, svBox.id).length}` : '—';
  // patch only the slots that changed (a tap only moves the highlight), so sprites don't flash
  const svHtml = gridHtml(list, svBox, { src: 'save' }), bkHtmlFor = b => gridHtml(pkms, b, { src: 'bank' });
  if (!patchSlots($('#sv-grid'), svHtml)) $('#sv-grid').innerHTML = svHtml;
  const hb = homeBoxes();
  if (bkIdx >= hb.length) bkIdx = 0;
  const bkBox = hb[bkIdx];
  $('#bk-boxname').textContent = bkBox ? `${bkBox.name} · ${inBox(pkms, bkBox.id).length}` : '—';
  const bkHtml = bkHtmlFor(bkBox);
  if (!patchSlots($('#bk-grid'), bkHtml)) $('#bk-grid').innerHTML = bkHtml;
  const wall = wallOf(bkBox); if ($('#bk-grid').parentElement.style.background !== wall) $('#bk-grid').parentElement.style.background = wall;
  $('#to-bank').disabled = !(trPick && trPick.src === 'save');
  $('#to-game').disabled = !(trMode === 'transfer' && trPick && trPick.src === 'bank');
  const arrow = trPick ? (trPick.src === 'save' ? $('#to-bank') : $('#to-game')) : null;
  $$('.tr-mid button').forEach(b => b.classList.toggle('ready', b === arrow));
  $('#tr-hint').innerHTML = trPick
    ? `<span class="tr-sel"><img src="${sprite(trPick.p)}" alt=""><span><b>${esc(spName(trPick.p))}</b> Lv. ${trPick.p.level}${trPick.p.isShiny ? ' ★' : ''}<br>${trPick.src === 'save' ? `${trMode === 'copy' ? 'Copy' : 'Transfer'}: game → PokéBank <b>${esc(bkBox ? bkBox.name : '')}</b>` : `PokéBank → game <b>${esc(svBox ? svBox.name : '')}</b>`}</span></span>
       ${trPick.src === 'bank' && trMode === 'copy' ? '<span class="muted">Switch to Transfer to put a Pokémon back into the game save.</span>' : `<button class="primary tr-go" id="tr-go">${trPick.src === 'save' ? (trMode === 'copy' ? 'Copy to PokéBank ▶' : 'Transfer to PokéBank ▶') : '◀ Move to game'}</button>`}`
    : (trMode === 'copy' ? 'Tap a Pokémon in the game, then tap the glowing arrow (or the Copy button). The game save is not changed.' : 'Tap a Pokémon on either side, then tap the glowing arrow (or the Move button) to send it to the box shown on the other side.');
  if ($('#tr-go')) $('#tr-go').onclick = () => doTransfer(trPick.src === 'save' ? 'bank' : 'game');
}
// one delegated tap handler per grid (set once), so patched slots never need re-binding
$('#sv-grid').onclick = e => { const el = e.target.closest('.slot[data-id]'); if (el) pickTransfer(trList().find(p => p.id === el.dataset.id), 'save'); };
$('#bk-grid').onclick = e => { const el = e.target.closest('.slot[data-id]'); if (el) pickTransfer(pkms.find(p => p.id === el.dataset.id), 'bank'); };
function pickTransfer(p, src) {
  if (!p) return;
  trPick = (trPick && trPick.p.id === p.id) ? null : { p, src };
  renderTransfer();
}
const step = (i, n, d) => n ? (i + d + n) % n : 0;
$('#sv-prev').onclick = () => { svIdx = step(svIdx, trBoxList().length, -1); renderTransfer(); };
$('#sv-next').onclick = () => { svIdx = step(svIdx, trBoxList().length, 1); renderTransfer(); };
$('#bk-prev').onclick = () => { bkIdx = step(bkIdx, homeBoxes().length, -1); renderTransfer(); };
$('#bk-next').onclick = () => { bkIdx = step(bkIdx, homeBoxes().length, 1); renderTransfer(); };
$('#tr-save').onchange = e => { trSave = e.target.value; svIdx = 0; trPick = null; renderTransfer(); };
$('#tr-refresh').onclick = async () => { await load(); renderTransfer(); };
// Transfer tab: open a game save (official or Pokémon Unbound) and show its boxes beside the bank
$('#tr-open').onclick = () => $('#tr-open-file').click();
$('#tr-open-file').onchange = async e => { const files = [...e.target.files]; e.target.value = ''; if (files.length) await importSaves(files); };

function freeSlot(list, boxId, count) { const used = new Set(inBox(list, boxId).map(p => p.boxSlot)); for (let i = 0; i < count; i++) if (!used.has(i)) return i; return -1; }
async function movePkm(p, sourceSaveId, targetSaveId, targetBoxId, slot) {
  await api('api/vault/storage/move/pkm', J('PUT', { pkmIds: [p.id], sourceSaveId, targetSaveId, targetBoxId: String(targetBoxId), targetBoxSlots: [slot], attached: false }));
  await commit();
}
/* Bring one Pokémon from a game save into PokéBank. Copy = clone it, then detach the clone from the save
   (so nothing is ever written to or synced with the save). Transfer = the normal PKVault move. Either way the
   new PokéBank Pokémon is tagged with the source game. */
async function importToBank(p, copy) {
  const game = srcGameName();
  if (!game) return toast('Pick or type the source game first');
  const box = homeBoxes()[bkIdx];
  if (!box) return toast('No PokéBank box to put it in');
  const slot = freeSlot(pkms, box.id, box.slotCount || 30);
  if (slot < 0) return toast('That Bank box is full');
  if (p.blocked) return toast(p.blocked, 5000);
  if (p.hack && !copy) return toast('ROM hack saves are Copy only');
  if (copy ? p.canMoveAttachedToMain === false : p.canMoveToMain === false) return toast(`${spName(p)} can't be ${copy ? 'copied' : 'moved'} out of this save (egg or shadow Pokémon)`, 4500);
  const dup = pkms.find(q => !q.isExternal && q.species === p.species && q.pid === p.pid && q.tid === p.tid && q.sid === p.sid);
  if (dup && !confirm(`${spName(p)} looks like one you already have in PokéBank (same Pokémon, same trainer ID${srcTagOf(dup) ? ', from ' + srcTagOf(dup).game : ''}). ${copy ? 'Copy' : 'Transfer'} it again anyway?`)) return;
  await moveQueue; // let any box moves finish saving first
  const before = new Set(pkms.map(q => q.id));
  const from = (trSaveObj() || {}).trainerName || '';
  if (p.hack) return importHackToBank(p, box, game, from, before);
  await api('api/vault/storage/move/pkm', J('PUT', { pkmIds: [p.id], sourceSaveId: Number(trSave), targetSaveId: null, targetBoxId: String(box.id), targetBoxSlots: [slot], attached: copy }));
  const fresh = await api('api/vault/storage/main/pkm-version');
  const made = fresh.filter(q => !before.has(q.id));
  if (copy && made.length) {
    try { await api('api/vault/storage/main/pkm/detach-save', J('PUT', { pkmVariantIds: made.map(q => q.id) })); }
    catch (e) { // never leave a clone linked to the save: undo the unsaved session
      await api('api/vault/storage/action', { method: 'DELETE' }).catch(() => {});
      throw new Error('Could not detach the copy from the save, so nothing was copied (' + e.message + ')');
    }
  }
  await commit();
  const tags = srcTags(), at = new Date().toISOString();
  made.forEach(q => { tags[q.id] = { game, mode: copy ? 'copy' : 'transfer', at, from, pid: q.pid, tid: q.tid, sid: q.sid, species: q.species }; });
  await saveMeta();
  return { box, made };
}
/* A ROM hack Pokémon: converted to a PK9 in the browser (unbound.js) and imported through pkmaker, which
   validates it with PKHeX and stores it in PokéBank. Nothing is written to the hack save. */
async function importHackToBank(p, box, game, from, before) {
  const bytes = Unbound.toPK9(p.hack, i => nm('species', i));
  const name = nm('species', p.species).toLowerCase().replace(/[^a-z0-9]+/g, '-') + '.pk9';
  const r = await api(`api/maker/import?name=${encodeURIComponent(name)}&box=${encodeURIComponent(box.id)}`, { method: 'POST', headers: { 'Content-Type': 'application/octet-stream' }, body: bytes });
  const fresh = await api('api/vault/storage/main/pkm-version');
  let made = fresh.filter(q => !before.has(q.id));
  if (!made.length && r && r.push && r.push.moved) made = fresh.filter(q => q.id === r.push.moved.pkVaultId);
  const tags = srcTags(), at = new Date().toISOString();
  made.forEach(q => { tags[q.id] = { game, mode: 'copy', at, from, pid: q.pid, tid: q.tid, sid: q.sid, species: q.species, hack: p.hackGame, legality: 'not checked', notes: p.hack.flags.slice(), file: r && r.pokemon ? r.pokemon.id : undefined }; });
  await saveMeta();
  return { box, made };
}
async function doTransfer(dir) {
  if (!trPick) return;
  const p = trPick.p;
  try {
    if (dir === 'bank') {
      const copy = trMode === 'copy';
      const r = await importToBank(p, copy);
      if (!r) return;
      toast(copy ? `${spName(p)} copied to ${r.box.name} · tagged ${srcGameName()} · game save untouched` : `${spName(p)} moved to ${r.box.name} · tagged ${srcGameName()}`, 4500);
    } else {
      if (trMode !== 'transfer') return toast('Switch to Transfer to put a Pokémon back into the game save');
      if (hackSaves[trSave]) return toast('ROM hack saves are Copy only');
      const sb = saveBoxes(savePkms[trSave] || []);
      const box = sb[svIdx];
      if (!box || Number(box.id) < 0) return toast('Pick a normal game box on the left');
      const slot = freeSlot(savePkms[trSave] || [], box.id, box.slotCount);
      if (slot < 0) return toast('That game box is full');
      await movePkm(p, null, Number(trSave), box.id, slot);
      toast(`${spName(p)} moved to the game's ${box.name} (in PKVault's session; use PKVault to write the save file)`, 5000);
    }
    trPick = null;
    await load(); renderTransfer();
  } catch (e) { toast((dir === 'bank' ? (trMode === 'copy' ? 'Copy failed: ' : 'Transfer failed: ') : 'Move failed: ') + e.message, 5000); await load().catch(() => {}); renderTransfer(); }
}
$('#to-bank').onclick = () => doTransfer('bank');
$('#to-game').onclick = () => doTransfer('game');

/* ---------- dex (offline data from PKVault static-data + PokeAPI CSV, bundled locally) ---------- */
let dexCache = null, dexData = null, dexList = 'national';
async function loadDexData() {
  if (dexData) return dexData;
  try { dexData = await api('dexdata.json'); } catch (e) { dexData = { species: {}, dexes: { national: { name: 'National', idx: {} } }, forms: {} }; }
  const sel = $('#dex-list');
  const list = Object.entries(dexData.dexes || {}).sort((a, b) => a[1].order - b[1].order).filter(([k]) => k !== 'conquest-gallery');
  sel.innerHTML = list.map(([k, v]) => `<option value="${k}">${esc(v.name)} Pokédex (${Object.keys(v.idx).length})</option>`).join('');
  sel.value = dexList;
  return dexData;
}
function dexStatus(s) {
  const forms = Object.values((dexCache && dexCache[s]) || {}).flatMap(e => e.forms || []);
  const mine = pkms.filter(p => p.species === s);
  const saveMine = Object.values(savePkms).flat().filter(p => p.species === s);
  return {
    seen: forms.some(f => f.isSeen) || mine.length > 0 || saveMine.length > 0,
    caught: forms.some(f => f.isCaught || f.isOwned) || mine.length > 0 || saveMine.length > 0,
    shiny: forms.some(f => f.isOwnedShiny) || mine.some(p => p.isShiny) || saveMine.some(p => p.isShiny),
  };
}
function dexSpeciesList() {
  const dx = dexData && dexData.dexes && dexData.dexes[dexList];
  if (!dx || dexList === 'national') return Array.from({ length: 1025 }, (_, i) => [i + 1, i + 1]);
  return Object.entries(dx.idx).map(([s, i]) => [+s, +i]).sort((a, b) => a[1] - b[1]);
}
async function renderDex() {
  if (!dexCache) { try { dexCache = await api('api/vault/dex'); } catch (e) { dexCache = {}; } }
  await loadDexData();
  const q = $('#dex-search').value.trim().toLowerCase();
  const shinySpr = $('#dex-shiny').checked;
  const cells = []; let seen = 0, caught = 0, shinyCount = 0;
  const list = dexSpeciesList();
  for (const [s, no] of list) {
    const st = dexStatus(s);
    if (st.seen) seen++; if (st.caught) caught++; if (st.shiny) shinyCount++;
    if (dexMode === 'owned' && !st.caught) continue;
    if (dexMode === 'shiny' && !st.shiny) continue;
    const name = nm('species', s);
    if (q && !name.toLowerCase().includes(q) && String(s) !== q.replace(/^0+/, '') && String(no) !== q.replace(/^0+/, '')) continue;
    cells.push(`<div class="dexcell ${st.caught ? 'owned' : st.seen ? 'seen' : 'unseen'}" data-s="${s}"><div class="no">No. ${String(no).padStart(3, '0')}</div><img src="${SPR}${shinySpr ? 'shiny/' : ''}${s}.png" loading="lazy" alt=""><div class="nm">${esc(name)}</div>${st.shiny ? '<span class="tag star">★</span>' : ''}</div>`);
  }
  const dxName = ((dexData.dexes || {})[dexList] || {}).name || 'National';
  $('#dex-stats').innerHTML = `<b>${esc(dxName)} Pokédex</b> · Seen ${seen} · Caught ${caught} · Shiny ${shinyCount} / ${list.length}`;
  $('#dex-bar').style.width = `${list.length ? Math.round(100 * caught / list.length) : 0}%`;
  const nat = Array.from({ length: 1025 }, (_, i) => i + 1).filter(s => dexStatus(s).caught).length;
  $('#menu-dex').textContent = `${nat} caught`;
  $('#dexgrid').innerHTML = cells.join('');
  $$('#dexgrid .dexcell').forEach(c => c.onclick = () => dexEntry(+c.dataset.s));
}
$$('#dex-seg button').forEach(b => b.onclick = () => { dexMode = b.dataset.dex; $$('#dex-seg button').forEach(x => x.classList.toggle('on', x === b)); renderDex(); });
$('#dex-search').oninput = () => renderDex();
$('#dex-shiny').onchange = () => renderDex();
$('#dex-list').onchange = e => { dexList = e.target.value; renderDex(); };

// Pokédex completion per regional dex / game (Home shows completion for each game's dex).
const DEX_GAMES = {
  kanto: 'Red / Blue / Yellow', 'original-johto': 'Gold / Silver / Crystal', hoenn: 'Ruby / Sapphire / Emerald', 'original-sinnoh': 'Diamond / Pearl', 'extended-sinnoh': 'Platinum',
  'updated-johto': 'HeartGold / SoulSilver', 'original-unova': 'Black / White', 'updated-unova': 'Black 2 / White 2', 'kalos-central': 'X / Y', 'updated-hoenn': 'Omega Ruby / Alpha Sapphire',
  'updated-alola': 'Sun / Moon / Ultra', 'letsgo-kanto': "Let's Go", galar: 'Sword / Shield', hisui: 'Legends: Arceus', paldea: 'Scarlet / Violet', 'lumiose-city': 'Legends: Z-A',
};
async function dexCompletion() {
  await loadDexData();
  if (!dexCache) { try { dexCache = await api('api/vault/dex'); } catch { dexCache = {}; } }
  const rows = Object.entries(dexData.dexes || {}).filter(([k]) => k !== 'conquest-gallery').sort((a, b) => a[1].order - b[1].order).map(([k, v]) => {
    const sp = Object.keys(v.idx).map(Number);
    const caught = sp.filter(s => dexStatus(s).caught).length, seen = sp.filter(s => dexStatus(s).seen).length;
    return { k, name: v.name, games: DEX_GAMES[k] || '', total: sp.length, caught, seen };
  });
  openSheet(`<h3>Pokédex completion</h3>
    <p class="muted">Caught = in PokéBank, in a loaded game save, or registered in PKVault's Pokédex.</p>
    <div class="compl">${rows.map(r => `<button class="complrow" data-k="${r.k}">
      <div class="ct"><b>${esc(r.name)}</b>${r.games ? `<span>${esc(r.games)}</span>` : ''}<em>${r.caught} / ${r.total}</em></div>
      <div class="cbar"><i style="width:${r.total ? 100 * r.caught / r.total : 0}%"></i><u style="width:${r.total ? 100 * r.seen / r.total : 0}%"></u></div>
      <div class="cs">Seen ${r.seen} · ${r.total ? (100 * r.caught / r.total).toFixed(1) : 0}% complete</div></button>`).join('')}</div>`);
  $$('#sheet-body .complrow').forEach(b => b.onclick = () => { dexList = b.dataset.k; $('#dex-list').value = dexList; closeSheet(); renderDex(); });
}
$('#dex-completion').onclick = dexCompletion;

async function dexEntry(s) {
  await loadDexData();
  const mine = pkms.filter(p => p.species === s);
  const saveMine = Object.values(savePkms).flat().filter(p => p.species === s);
  const st = dexStatus(s);
  let shiny = $('#dex-shiny').checked;
  const d = (dexData.species || {})[s] || {};
  const forms = (dexData.forms || {})[s] || [];
  const draw = () => {
    openSheet(`<div class="sum-hero"><img src="${SPR}${shiny ? 'shiny/' : ''}${s}.png" alt="">
      <div><div class="sum-name">${esc(nm('species', s))}</div><div class="sum-sub">No. ${String(s).padStart(4, '0')} ${d.g ? '· ' + esc(d.g) : ''}</div>
      <div>${(d.t || []).map(typeChip).join('')}</div>
      <div class="sum-sub">${d.h != null ? `${d.h.toFixed(1)} m · ${d.w.toFixed(1)} kg` : ''}</div>
      <label class="chk small"><input type="checkbox" id="de-shiny" ${shiny ? 'checked' : ''}> ✨ Shiny sprite</label></div></div>
      ${d.f ? `<p class="flavor">${esc(d.f)}</p>` : ''}
      ${forms.length > 1 ? `<h4>Forms (${forms.length})</h4><div class="formgrid">${forms.map(f => `<div class="formcell"><img src="${SPR}${shiny ? 'shiny/' + f.sh : f.s}" loading="lazy" alt=""><span>${esc(f.n)}</span></div>`).join('')}</div>` : ''}
      <h4>Your records</h4><dl><dt>Seen</dt><dd>${st.seen ? 'Yes' : 'No'}</dd><dt>Caught</dt><dd>${st.caught ? 'Yes' : 'No'}</dd><dt>In PokéBank</dt><dd>${mine.length}${mine.some(p => p.isShiny) ? ' (incl. shiny)' : ''}</dd>${saveMine.length ? `<dt>In game saves</dt><dd>${saveMine.length}</dd>` : ''}</dl>
      ${mine.length ? `<div class="chips">${mine.map(p => `<button class="chip" data-id="${esc(p.id)}"><img src="${sprite(p)}" alt="">${esc(spName(p))} Lv.${p.level}</button>`).join('')}</div>` : ''}`);
    $('#de-shiny').onchange = e => { shiny = e.target.checked; draw(); };
    $$('#sheet-body .chip[data-id]').forEach(b => b.onclick = () => openSummary(pkms.find(p => p.id === b.dataset.id)));
  };
  draw();
}

/* ---------- create: every generation/game PKHeX can create, limited to what that game allows ---------- */
let gamesByGen = null, gameData = null, gameDetail = null, createReady = false;
async function initCreate() {
  if (createReady) return;
  createReady = true;
  try { gamesByGen = await api('api/maker/games'); } catch (e) { createReady = false; return; }
  const gen = $('#c-gen');
  gen.innerHTML = gamesByGen.map(g => `<option value="${g.generation}">${esc(g.label)}</option>`).join('');
  gen.value = '9';
  fillGameSelect('SL');
  await loadGameData();
}
function fillGameSelect(code) {
  const g = gamesByGen.find(x => String(x.generation) === $('#c-gen').value) || gamesByGen[0];
  $('#c-game').innerHTML = g.games.map(x => `<option value="${esc(x.code)}">${esc(x.name)}</option>`).join('');
  if (code && g.games.some(x => x.code === code)) $('#c-game').value = code;
}
async function loadGameData() {
  const v = $('#c-game').value;
  try { gameData = await api('api/maker/gamedata?version=' + encodeURIComponent(v)); } catch (e) { $('#c-gameinfo').textContent = e.message; return; }
  $('#specieslist').innerHTML = gameData.species.map(s => `<option value="${esc(s.name)}">#${s.id}</option>`).join('');
  const bits = [`Writes .${gameData.format} files`, `${gameData.species.length} species in this game`];
  if (!gameData.hasAbilities) bits.push('no abilities in Gen 1–2');
  if (!gameData.hasBalls) bits.push('balls not stored in Gen 1–2');
  $('#c-gameinfo').textContent = bits.join(' · ');
  $('#c-naturewrap').hidden = !gameData.hasNatures;
  $('#c-ballwrap').hidden = !gameData.hasBalls;
  $('#c-ball').innerHTML = '<option value="">Default</option>' + gameData.balls.map(b => `<option value="${esc(b.name)}">${esc(b.name)}</option>`).join('');
  const sp = $('#c-species');
  if (sp.value && !gameData.species.some(s => s.name.toLowerCase() === sp.value.trim().toLowerCase())) {
    sp.value = gameData.species.length ? gameData.species[0].name : '';
  }
  await loadSpeciesDetail();
}
async function loadSpeciesDetail() {
  const v = $('#c-game').value, sp = $('#c-species').value.trim();
  gameDetail = null;
  if (!sp || !gameData || !gameData.species.some(s => s.name.toLowerCase() === sp.toLowerCase())) { $('#c-formwrap').hidden = true; $('#c-abilwrap').hidden = true; $('#movelist').innerHTML = ''; return; }
  try { const d = await api(`api/maker/gamedata?version=${encodeURIComponent(v)}&species=${encodeURIComponent(sp)}`); gameDetail = d.detail; } catch (e) { return; }
  if (!gameDetail) return;
  const forms = gameDetail.forms || [];
  $('#c-formwrap').hidden = forms.length <= 1;
  $('#c-form').innerHTML = forms.map(f => `<option value="${f.id}">${esc(f.name)}</option>`).join('');
  const ab = gameDetail.abilities || [];
  $('#c-abilwrap').hidden = !gameData.hasAbilities || ab.length === 0;
  $('#c-ability').innerHTML = '<option value="">Default</option>' + ab.map(a => `<option value="${esc(a.name)}">${esc(a.name)}${a.hidden ? ' (Hidden)' : ''}</option>`).join('');
  $('#movelist').innerHTML = (gameDetail.moves || []).map(m => `<option value="${esc(m.name)}">`).join('');
}
async function loadFormDetail() {
  const v = $('#c-game').value, sp = $('#c-species').value.trim(), f = $('#c-form').value;
  if (!sp) return;
  try {
    const d = await api(`api/maker/gamedata?version=${encodeURIComponent(v)}&species=${encodeURIComponent(sp)}&form=${encodeURIComponent(f)}`);
    if (!d.detail) return;
    const ab = d.detail.abilities || [];
    $('#c-ability').innerHTML = '<option value="">Default</option>' + ab.map(a => `<option value="${esc(a.name)}">${esc(a.name)}${a.hidden ? ' (Hidden)' : ''}</option>`).join('');
    $('#movelist').innerHTML = (d.detail.moves || []).map(m => `<option value="${esc(m.name)}">`).join('');
  } catch (e) { }
}
$('#c-gen').onchange = async () => { fillGameSelect(); await loadGameData(); };
$('#c-game').onchange = loadGameData;
$('#c-species').onchange = loadSpeciesDetail;
$('#c-form').onchange = loadFormDetail;

/* ---------- create ---------- */
$('#create').onsubmit = async ev => {
  ev.preventDefault();
  const f = new FormData(ev.target), btn = ev.target.querySelector('button'), msg = $('#createmsg');
  const body = { species: (f.get('species') || '').trim(), level: +f.get('level') || 5, version: f.get('version'), shiny: !!f.get('shiny'),
    nature: $('#c-naturewrap').hidden ? null : (f.get('nature') || null), nickname: f.get('nickname') || null,
    form: $('#c-formwrap').hidden ? null : +f.get('form'), ability: $('#c-abilwrap').hidden ? null : (f.get('ability') || null),
    ball: $('#c-ballwrap').hidden ? null : (f.get('ball') || null),
    moves: (f.get('moves') || '').split(',').map(s => s.trim()).filter(Boolean) };
  btn.disabled = true; msg.className = ''; msg.textContent = 'Generating with PKHeX…';
  try {
    const r = await api('api/maker/create', J('POST', body));
    const p = r.pokemon;
    msg.className = p.legal ? 'ok' : 'bad';
    const gname = ($('#c-game').selectedOptions[0] || {}).textContent || p.version;
    msg.textContent = `${p.speciesName} Lv.${p.level} (${gname}, .${p.extension}) created (${p.legal ? 'legal' : 'not legal'}). ${r.push && r.push.rescanned ? 'Added to PokéBank.' : 'PKVault rescan failed.'}`;
    await load();
  } catch (e) { msg.className = 'bad'; msg.textContent = e.message; }
  btn.disabled = false;
};

load().then(() => {
  const [h, extra] = location.hash.replace('#', '').split('/');
  if (h && $('#scr-' + h)) show(h);
  else if (h === 'create' || !$('#scr-create').hidden) initCreate();
  if (h === 'boxes' && extra && ['list', 'all'].includes(extra)) setBoxView(extra);
  if (extra === 'sum' && pkms[0]) openSummary(pkms[0]);
});

$('#lbox-search').oninput = e => { $('#box-search').value = e.target.value; renderBoxes(); };
$('#box-search').addEventListener('input', () => { $('#lbox-search').value = $('#box-search').value; });
$('#lfilter-btn').onclick = () => $('#filter-btn').click();

/* ---------- v5: size the box slots from the space actually available (width AND height), so slots stay square everywhere ---------- */
function fitBoxGrid() {
  const grid = $('#grid'), card = $('#boxcard'), vb = $('#view-box');
  if (!grid || !card || !vb || vb.hidden || !grid.isConnected) return;
  const root = document.documentElement;
  const gap = parseFloat(getComputedStyle(grid).columnGap) || 5;
  const cs = getComputedStyle(card);
  const padX = (parseFloat(cs.paddingLeft) || 0) + (parseFloat(cs.paddingRight) || 0) + (parseFloat(cs.borderLeftWidth) || 0) + (parseFloat(cs.borderRightWidth) || 0);
  const padB = (parseFloat(cs.paddingBottom) || 0);
  // available width: the middle column of #view-box when the landscape side panels are laid out, otherwise the card's content width
  let availW;
  const vbcs = getComputedStyle(vb);
  const tracks = vbcs.display === 'grid' ? vbcs.gridTemplateColumns.split(' ').map(parseFloat).filter(n => !isNaN(n)) : [];
  if (tracks.length === 3) {
    const vgap = parseFloat(vbcs.columnGap) || 0;
    const vpad = (parseFloat(vbcs.paddingLeft) || 0) + (parseFloat(vbcs.paddingRight) || 0);
    availW = vb.clientWidth - vpad - tracks[0] - tracks[2] - 2 * vgap - padX;
  } else {
    availW = card.clientWidth - padX;
  }
  // available height
  const vh = (window.visualViewport && window.visualViewport.height) || window.innerHeight;
  const foot = card.querySelector('.boxfoot');
  const head = card.querySelector('.boxhead');
  let availH;
  const centred = getComputedStyle(card).display === 'flex' && /center/.test(getComputedStyle(card).justifyContent);
  if (centred) {
    // landscape: the card fills the screen height; the grid may use the card minus its header and footer
    let inner = card.clientHeight - (parseFloat(cs.paddingTop) || 0) - padB;
    if (head) { const h = getComputedStyle(head); inner -= head.getBoundingClientRect().height + (parseFloat(h.marginTop) || 0) + (parseFloat(h.marginBottom) || 0); }
    if (foot) { const f = getComputedStyle(foot); inner -= foot.getBoundingClientRect().height + (parseFloat(f.marginTop) || 0) + (parseFloat(f.marginBottom) || 0); }
    availH = Math.min(inner, vh - card.getBoundingClientRect().top) - 2;
  } else {
    const gridTop = grid.getBoundingClientRect().top + window.scrollY;
    let below = padB;
    if (foot) { const f = getComputedStyle(foot); below += foot.getBoundingClientRect().height + (parseFloat(f.marginTop) || 0) + (parseFloat(f.marginBottom) || 0); }
    const actions = vb.querySelector(':scope > .box-actions');
    if (actions && getComputedStyle(actions).display !== 'none') { const a = getComputedStyle(actions); below += actions.getBoundingClientRect().height + (parseFloat(a.marginTop) || 0) + (parseFloat(a.marginBottom) || 0); }
    const scr = $('#scr-boxes'); if (scr) below += parseFloat(getComputedStyle(scr).paddingBottom) || 0;
    availH = vh - gridTop - below - 6;
  }
  let slot = Math.floor(Math.min((availW - 5 * gap) / 6, (availH - 4 * gap) / 5));
  slot = Math.max(24, Math.min(slot, 110));
  if (String(slot) + 'px' !== root.style.getPropertyValue('--slot')) root.style.setProperty('--slot', slot + 'px');
}
(() => {
  let raf = 0;
  const run = () => { cancelAnimationFrame(raf); raf = requestAnimationFrame(() => { fitBoxGrid(); requestAnimationFrame(fitBoxGrid); }); };
  window.addEventListener('resize', run);
  window.addEventListener('orientationchange', run);
  window.addEventListener('pageshow', run);
  if (window.visualViewport) window.visualViewport.addEventListener('resize', run);
  if (window.ResizeObserver) { const ro = new ResizeObserver(run); const vb = $('#view-box'); if (vb) ro.observe(vb); }
  document.addEventListener('DOMContentLoaded', run);
  run();
})();

/* ---------- #4: bigger sprites in box slots ----------
   The sprite PNGs are 96×96 with a lot of transparent padding, so even an <img> at 86–96% of the slot
   shows a Pokémon that fills only about half of it. Measure each sprite's visible (non-transparent) bounds
   once, then size and offset the <img> so the visible part fills SPRITE_FILL of the slot, centred.
   Uses width/height/left/top (not transforms) so image-rendering: pixelated still applies. */
const SPRITE_FILL = 0.94;
const spriteBounds = new Map(); // url -> Promise<{l,t,w,h}|null> in 0..1 fractions of the image
function measureSprite(url) {
  if (spriteBounds.has(url)) return spriteBounds.get(url);
  const pr = new Promise(resolve => {
    const im = new Image();
    im.onload = () => {
      try {
        const W = im.naturalWidth, H = im.naturalHeight;
        const c = document.createElement('canvas'); c.width = W; c.height = H;
        const ctx = c.getContext('2d', { willReadFrequently: true });
        ctx.drawImage(im, 0, 0);
        const d = ctx.getImageData(0, 0, W, H).data;
        let x0 = W, y0 = H, x1 = -1, y1 = -1;
        for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
          if (d[(y * W + x) * 4 + 3] > 8) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
        }
        if (x1 < x0 || y1 < y0) return resolve(null);
        resolve({ l: x0 / W, t: y0 / H, w: (x1 - x0 + 1) / W, h: (y1 - y0 + 1) / H });
      } catch (e) { resolve(null); } // e.g. tainted canvas: leave the sprite as it was
    };
    im.onerror = () => resolve(null);
    im.src = url;
  });
  spriteBounds.set(url, pr);
  return pr;
}
function spriteFitVars(b) {
  // scale the whole image so its visible box's longer side = SPRITE_FILL of the slot
  const k = SPRITE_FILL / Math.max(b.w, b.h);
  const cx = b.l + b.w / 2, cy = b.t + b.h / 2; // visible centre within the image
  const pct = v => (v * 100).toFixed(3) + '%';
  return { '--spr-w': pct(k), '--spr-h': pct(k), '--spr-x': pct(0.5 - cx * k), '--spr-y': pct(0.5 - cy * k) };
}
function fitSpriteImg(img) {
  const url = img.currentSrc || img.src;
  if (!url) return;
  img.dataset.sprUrl = url;
  measureSprite(url).then(b => {
    if (!b || img.dataset.sprUrl !== url) return;
    const vars = spriteFitVars(b);
    for (const [k, v] of Object.entries(vars)) img.style.setProperty(k, v);
    img.classList.add('sprfit');
  });
}
const SPRITE_FIT_SEL = '#grid .slot img, .mini .g img';
function fitSlotSprites(root = document) { root.querySelectorAll(SPRITE_FIT_SEL).forEach(fitSpriteImg); }
if (window.MutationObserver) {
  const sprObs = new MutationObserver(muts => {
    for (const m of muts) for (const n of m.addedNodes) {
      if (n.nodeType !== 1) continue;
      if (n.matches && n.matches(SPRITE_FIT_SEL)) fitSpriteImg(n);
      else if (n.querySelector && n.querySelector(SPRITE_FIT_SEL)) fitSlotSprites(n);
    }
  });
  sprObs.observe(document.body, { childList: true, subtree: true });
}
fitSlotSprites();

/* ---------- 3DS install QR ---------- */
const DS_KEY = 'pokebank.3dsLan';
const DS_RELEASE = 'https://github.com/hunterstroud89/pokebank/releases/latest/download/PokeBank.cia';

function dsPrivateOrigin() {
  if (location.protocol !== 'http:') return '';
  const m = /^(\d+)\.(\d+)\.(\d+)\.(\d+)$/.exec(location.hostname);
  if (!m) return '';
  const a = +m[1], b = +m[2];
  const priv = a === 10 || (a === 192 && b === 168) || (a === 172 && b >= 16 && b <= 31);
  return priv ? location.origin : '';
}

function dsCiaUrl(raw) {
  let s = (raw || '').trim();
  if (!s) return { url: '', https: false, bad: false };
  if (!/^[a-z][a-z0-9+.-]*:\/\//i.test(s)) s = 'http://' + s;
  let u;
  try { u = new URL(s); } catch (e) { return { url: '', https: false, bad: true }; }
  const pathOk = u.pathname === '/' || u.pathname === '';
  if ((u.protocol !== 'http:' && u.protocol !== 'https:') || u.username || u.password || !pathOk || u.search || u.hash || !u.hostname) {
    return { url: '', https: false, bad: true };
  }
  return { url: u.origin + '/3ds/PokeBank.cia', https: u.protocol === 'https:', bad: false };
}

function dsDraw(el, text) {
  el.replaceChildren();
  if (!text || typeof QRCode !== 'function') { el.hidden = true; return; }
  el.hidden = false;
  new QRCode(el, {
    text: text,
    width: 196,
    height: 196,
    colorDark: '#0c5f58',
    colorLight: '#ffffff',
    correctLevel: QRCode.CorrectLevel.M,
    useSVG: true
  });
}

let dsProbeSeq = 0;
function renderDs() {
  const input = $('#ds-lan');
  if (!input) return;
  if (!renderDs.bound) {
    renderDs.bound = true;
    const saved = localStorage.getItem(DS_KEY);
    if (saved !== null) input.value = saved;
    else {
      input.value = dsPrivateOrigin();
      if (input.value) localStorage.setItem(DS_KEY, input.value);
    }
    input.addEventListener('input', () => {
      localStorage.setItem(DS_KEY, input.value.trim());
      renderDs();
    });
    const gh = $('#ds-url-gh');
    gh.href = DS_RELEASE;
    gh.textContent = DS_RELEASE;
    dsDraw($('#ds-qr-gh'), DS_RELEASE);
  }
  const parsed = dsCiaUrl(input.value);
  $('#ds-https').hidden = !parsed.https;
  const urlEl = $('#ds-url-lan');
  const note = $('#ds-lan-note');
  if (!parsed.url) {
    dsDraw($('#ds-qr-lan'), '');
    urlEl.textContent = parsed.bad ? 'Use a host and an optional port, with no path.' : '';
    note.textContent = parsed.bad ? '' : 'Enter the address of this server on your LAN.';
    return;
  }
  dsDraw($('#ds-qr-lan'), parsed.url);
  urlEl.textContent = parsed.url;
  const seq = ++dsProbeSeq;
  note.textContent = 'Checking whether this server has the CIA…';
  fetch(parsed.url, { method: 'HEAD', cache: 'no-store' }).then(r => {
    if (seq !== dsProbeSeq) return;
    const type = (r.headers.get('content-type') || '').toLowerCase();
    if (r.ok && !type.includes('text/html')) note.textContent = 'This server has the CIA. FBI can download it from the code above.';
    else note.textContent = 'This server does not have PokeBank.cia yet. Run scripts/fetch-3ds-cia.sh, or scan the GitHub code below.';
  }).catch(() => {
    if (seq !== dsProbeSeq) return;
    note.textContent = 'This browser could not check that address. The 3DS can still scan the code when the address is the LAN UI.';
  });
}
