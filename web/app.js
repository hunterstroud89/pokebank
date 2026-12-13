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
const GAMES = {1:'Sapphire',2:'Ruby',3:'Emerald',4:'FireRed',5:'LeafGreen',7:'HeartGold',8:'SoulSilver',10:'Diamond',11:'Pearl',12:'Platinum',15:'Colosseum/XD',20:'White',21:'Black',22:'White 2',23:'Black 2',24:'X',25:'Y',26:'Alpha Sapphire',27:'Omega Ruby',30:'Sun',31:'Moon',32:'Ultra Sun',33:'Ultra Moon',34:'Pokémon GO',35:'Red (VC)',36:'Green (VC)',37:'Blue (VC)',38:'Yellow (VC)',39:'Gold (VC)',40:'Silver (VC)',41:'Crystal (VC)',42:"Let's Go Pikachu",43:"Let's Go Eevee",44:'Sword',45:'Shield',47:'Legends: Arceus',48:'Brilliant Diamond',49:'Shining Pearl',50:'Scarlet',51:'Violet',52:'Legends: Z-A',53:'Champions'};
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
let boxIdx = 0, boxView = 'box', svIdx = 0, bkIdx = 0, trSave = null, dexMode = 'all', sumTab = 'info';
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
  if (id === 'menu') { renderHome.visit++; renderHome.dismissed = false; renderHome(); }
  if (id === 'settings') renderSettings();
  window.scrollTo(0, 0);
  history.replaceState(null, '', '#' + id);
}
$$('[data-screen]').forEach(b => b.onclick = () => { show(b.dataset.screen); if (b.dataset.view && b.closest('#scr-menu')) setBoxView(b.dataset.view); }); // Home tiles: Boxes opens the All view (every box), Pokémon List opens the List view
$$('[data-back]').forEach(b => b.onclick = () => show(b.dataset.back));

/* ---------- home screen + settings (device-local choices live in localStorage) ---------- */
const PREF = { get: (k, d) => { try { const v = localStorage.getItem('pokebank.' + k); return v === null ? d : v; } catch { return d; } }, set: (k, v) => { try { localStorage.setItem('pokebank.' + k, v); } catch {} } };
const prefOn = (k, d) => PREF.get(k, d ? '1' : '0') === '1';
function applyLook() {
  document.documentElement.classList.toggle('calm', prefOn('calm', false));
  if (typeof syncAni === 'function') syncAni();
  const c = $('#hm-cubes'); if (c) c.hidden = !prefOn('cubes', true);
}
const TIPS = [
  'Press and hold a Pokémon to pick it up, then drop it on another slot, box or the box strip. On a computer you can just drag it.',
  'Tap ☑ in a box to select several Pokémon, then move, export or release them together.',
  'Tap the box name to jump to any box. Hold it (or right-click) for Box options: rename, wallpaper, move, delete.',
  'Open a Pokémon and use ‹ › (or the ← → keys) to flip through the rest of its box.',
  'The summary shows what PKHeX thinks of a Pokémon. "Make legal" fixes only your PokéBank copy and shows you the changes first.',
  'The ＋ button in a box adds a new box or imports a Pokémon file (.pk*).',
  'The All view shows every box at once. The List view lists every Pokémon with sorting and filters.',
  'Transfer copies Pokémon between a game save and PokéBank. Your game save is never overwritten by browsing.'
];
function renderHome() {
  const name = PREF.get('name', '').trim() || (Object.values(saves).filter(x => x && !isSampleSave(x)).map(x => x.trainerName).find(Boolean)) || 'Trainer';
  const hb = homeBoxes(), hp = homePkms(), ns = Object.keys(saves).length, nh = Object.keys(hackSaves || {}).length, sh = hp.filter(p => p.isShiny).length;
  const set = (id, v) => { const e = $(id); if (e) e.textContent = v; };
  set('#hm-name', name); set('#hm-pm-name', name);
  set('#hm-sub', `PokéBank trainer · ${pkms.length || ns ? 'PKVault connected' : 'connecting…'}`);
  set('#hm-n-pk', hp.length); set('#hm-n-box', hb.length); set('#hm-n-shiny', sh); set('#hm-n-save', ns + nh);
  const mc = $('#menu-count'); if (mc) mc.innerHTML = `<i>${hb.length} box${hb.length === 1 ? '' : 'es'}</i><i>${hp.length} Pokémon</i>`;
  set('#hm-c-save', ns + nh ? `${ns + nh} save${ns + nh === 1 ? '' : 's'} found` : 'No saves yet');
  set('#hm-c-list', `${hp.length} Pokémon`);
  // one tip per visit: the next one each time the home screen is shown; ✕ hides it until the next visit
  const tip = $('#hm-tip');
  if (prefOn('tips', true) && !renderHome.dismissed) {
    if (renderHome.tipFor !== renderHome.visit) { renderHome.tipFor = renderHome.visit; PREF.set('tip', ((+PREF.get('tip', '-1') + 1) % TIPS.length)); }
    set('#hm-tip-t', TIPS[+PREF.get('tip', '0') % TIPS.length]); tip.hidden = false;
  } else tip.hidden = true;
  renderFeatured(hp);
  renderRecentBox(hb);
  applyLook();
}
/* featured Pokémon: one random Pokémon from the Bank, a new one each time the home screen is shown (kept while you stay on it) */
function renderFeatured(hp) {
  const host = $('#hm-feat'); if (!host) return;
  if (!hp.length) { host.hidden = true; return; }
  if (renderHome.featFor !== renderHome.visit || !hp.some(p => p.id === renderHome.featId)) {
    renderHome.featFor = renderHome.visit;
    const pool = hp.filter(p => p.id !== renderHome.featId);
    renderHome.featId = (pool.length ? pool : hp)[Math.floor(Math.random() * (pool.length ? pool.length : hp.length))].id;
  }
  const p = hp.find(x => x.id === renderHome.featId);
  const types = ptypes(p), t0 = types[0] ?? 0, c0 = TYPE_COLORS[t0] || '#6aa', c1 = TYPE_COLORS[types[1] ?? t0] || c0;
  const html = `<button class="hm-feat-btn" data-feat="${esc(p.id)}" style="--ty:${c0};--ty2:${c1}">
      <span class="hm-feat-lbl">Featured Pokémon</span>
      <span class="hm-feat-stage"><span class="hm-feat-spot"></span><span class="hm-feat-art">${heroImg(p)}</span></span>
      <span class="hm-feat-name">${esc(spName(p))}${p.isShiny ? ' <span class="star" title="Shiny">★</span>' : ''}</span>
      <span class="hm-feat-sub">Lv. ${p.level} ${genderSym(p.gender)}</span>
      <span class="hm-feat-types">${types.map(typeChip).join('')}</span></button>`;
  if (host._html !== html) { host.innerHTML = html; host._html = html; }
  host.hidden = false;
}
/* recent box: the box you last had open (kept on this device), else the first box */
function renderRecentBox(hb) {
  const host = $('#hm-recent'); if (!host) return;
  if (!hb.length) { host.hidden = true; return; }
  const last = PREF.get('lastBox', ''), i = Math.max(0, hb.findIndex(b => String(b.id) === last)), b = hb[i], here = inBox(pkms, b.id);
  let g = '';
  for (let sl = 0; sl < 30; sl++) { const p = here.find(x => x.boxSlot === sl); g += `<span>${p ? spriteImgTag(p, ' loading="lazy"') : ''}</span>`; }
  const html = `<div class="hm-rb-head"><span><small>Recent box</small><b>${esc(b.name)}</b></span><span class="hm-rb-cnt">${here.length}/${b.slotCount}</span></div>
    <button class="hm-rb-grid" data-box="${i}" style="background:${wallOf(b)}" aria-label="Open ${esc(b.name)}">${g}</button>
    <button class="hm-rb-all" data-all="1">Show all boxes →</button>`;
  if (host._html !== html) { host.innerHTML = html; host._html = html; }
  host.hidden = false;
}
$('#hm-feat') && $('#hm-feat').addEventListener('click', e => { const b = e.target.closest('[data-feat]'); const p = b && pkms.find(x => x.id === b.dataset.feat); if (p) openSummary(p); });
$('#hm-recent') && $('#hm-recent').addEventListener('click', e => {
  const all = e.target.closest('[data-all]'), bx = e.target.closest('[data-box]');
  if (all) { show('boxes'); setBoxView('all'); }
  else if (bx) { boxIdx = +bx.dataset.box; show('boxes'); setBoxView('box'); renderBoxes(); }
});
/* profile menu (top right) */
function profMenu(open) { const m = $('#hm-prof-menu'); m.hidden = !open; $('#hm-prof-btn').setAttribute('aria-expanded', String(open)); }
$('#hm-prof-btn').onclick = e => { e.stopPropagation(); profMenu($('#hm-prof-menu').hidden); };
document.addEventListener('click', e => { if (!e.target.closest('#hm-profile')) profMenu(false); });
document.addEventListener('keydown', e => { if (e.key === 'Escape' && !$('#hm-prof-menu').hidden) profMenu(false); });
$('#hm-prof-menu').addEventListener('click', e => { if (e.target.closest('[data-screen]')) profMenu(false); });
renderHome.visit = 1;
$('#hm-tip-x').onclick = () => { renderHome.dismissed = true; $('#hm-tip').hidden = true; };

function renderSettings() {
  const hp = homePkms(), ids = Object.keys(saves), hk = Object.keys(hackSaves || {});
  const tog = (k, d, t, sub) => `<label class="set-row"><span><b>${t}</b><small>${sub}</small></span><input type="checkbox" data-pref="${k}" ${prefOn(k, d) ? 'checked' : ''}><i class="set-sw"></i></label>`;
  $('#settings-body').innerHTML = `
    <section class="set-card"><h4>You</h4>
      <label class="set-row set-in"><span><b>Trainer name</b><small>Shown on the home screen. Kept on this device only.</small></span><input id="set-name" type="text" maxlength="20" placeholder="Trainer" value="${esc(PREF.get('name', ''))}" autocomplete="off"></label>
    </section>
    <section class="set-card"><h4>Look</h4>
      <div class="set-row"><span><b>Box sprites</b><small>Pixel: the animated pixel sprite, frozen on its first frame. 3D: the still 3D HOME renders. Only the boxes and lists; the pop-up, side card and featured Pokémon always use the animated pixel sprite.</small></span><span class="set-seg" role="group" aria-label="Box sprites"><button type="button" data-boxspr="pixel">Pixel</button><button type="button" data-boxspr="3d">3D</button></span></div>
      ${tog('cubes', true, 'Floating cubes', 'The slow mint cubes behind the home screen.')}
      ${tog('calm', false, 'Calm mode', 'Turns off cubes and the shiny sparkle, and freezes the animated pixel sprites on their first frame. PokéBank also does this by itself if your device asks for reduced motion.')}
      ${tog('tips', true, 'Tips on the home screen', 'One short tip at a time. Tap ✕ on a tip to hide it until your next visit.')}
      <p class="set-note">Each box has its own wallpaper. Tap the box name (or hold it / right-click) and choose Box options.</p>
    </section>
    <section class="set-card"><h4>PKVault</h4>
      <div class="set-kv"><span>Connection</span><b>${esc($('#menu-status').textContent)}</b></div>
      <div class="set-kv"><span>In the Bank</span><b>${hp.length} Pokémon · ${homeBoxes().length} boxes</b></div>
      <div class="set-kv"><span>Game saves</span><b>${ids.length + hk.length ? [...ids.map(i => isSampleSave(saves[i]) ? 'Sample save' : esc(saves[i].trainerName || 'Save') + ' (' + esc(saveLabel(saves[i])) + ')'), ...hk.map(i => esc(hackSaves[i].trainerName || 'ROM hack save'))].join(', ') : 'None found'}</b></div>
      <p class="set-note">Your Pokémon live on your own server in PKVault; PokéBank only reads and edits them through it. Backups are PKVault's own, not something this page changes.</p>
    </section>
    <section class="set-card"><h4>3DS</h4>
      <button class="pillbtn set-go" data-screen="3ds">Open the 3DS app page →</button>
    </section>`;
  const spSync = () => $$('#settings-body [data-boxspr]').forEach(b => { const on = b.dataset.boxspr === PREF.get('boxSprites', 'pixel'); b.classList.toggle('on', on); b.setAttribute('aria-pressed', String(on)); });
  spSync();
  $$('#settings-body [data-boxspr]').forEach(b => b.onclick = () => { PREF.set('boxSprites', b.dataset.boxspr); applyLook(); spSync(); });
  $('#set-name').oninput = e => { PREF.set('name', e.target.value); };
  $$('#settings-body [data-pref]').forEach(i => i.onchange = () => { PREF.set(i.dataset.pref, i.checked ? '1' : '0'); applyLook(); });
  $$('#settings-body [data-screen]').forEach(b => b.onclick = () => show(b.dataset.screen));
}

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
    $('#menu-stats').textContent = `${shinies} shiny`;
    renderHome();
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
/* A wallpaper is a built-in key (teal, forest, ...) or "real:<file>" for an image the user put in wallpapers/real/ on the server */
const wallCss = k => typeof k === 'string' && k.startsWith('real:')
  ? `url(wallpapers/real/${encodeURI(k.slice(5))}) center/100% 100% no-repeat, #3fd0c3`
  : (WALLS[k] || WALLS.teal)[1];
const wallOf = box => wallCss((meta.boxes[box && box.id] || {}).wall);
let realWalls; // manifest of real wallpapers (null = none installed), loaded once
async function loadRealWalls() {
  if (realWalls !== undefined) return realWalls;
  try {
    const r = await fetch(DIR + 'wallpapers/real/manifest.json', { cache: 'no-store' });
    const m = r.ok && /json/.test(r.headers.get('content-type') || '') ? await r.json() : null;
    realWalls = m && Array.isArray(m.wallpapers) && m.wallpapers.length ? m.wallpapers.filter(w => w && w.file && w.name) : null;
  } catch { realWalls = null; }
  return realWalls;
}
function realWallsHtml(list, cur) {
  const groups = new Map();
  list.forEach(w => { const k = w.game || 'Other'; (groups.get(k) || groups.set(k, []).get(k)).push(w); });
  return `<div class="fld">Real wallpapers</div>` + [...groups].map(([game, ws]) => {
    const open = ws.some(w => 'real:' + w.file === cur);
    return `<details class="rwgroup" ${open ? 'open' : ''}><summary>${esc(game)} <small>${ws.length}</small></summary><div class="walls real">${ws.map(w => `<button data-wall="real:${esc(w.file)}" class="${'real:' + w.file === cur ? 'on' : ''}" style="background:${wallCss('real:' + w.file)}" title="${esc(w.name)}"><span>${esc(w.name)}</span></button>`).join('')}</div></details>`;
  }).join('');
}

function filterCount() { return Object.entries(filt).filter(([k, v]) => v !== '' && v !== false).length; }
function matches(p) {
  const q = $('#box-search').value.trim().toLowerCase();
  if (q && !(nm('species', p.species).toLowerCase().includes(q) || (p.nickname || '').toLowerCase().includes(q) || String(p.species) === q)) return false;
  if (filt.type !== '' && !ptypes(p).includes(+filt.type)) return false;
  if (filt.shiny === 'y' && !p.isShiny) return false;
  if (filt.shiny === 'n' && p.isShiny) return false;
  if (filt.game !== '' && originKey(p) !== filt.game) return false;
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
  const cls = ['slot', opts.sel ? 'sel' : '', opts.focus ? 'focus' : '', opts.dim ? 'dim' : ''].join(' ');
  return `<div class="${cls}" data-id="${esc(p.id)}" data-slot="${opts.slot}" draggable="${opts.drag ? 'true' : 'false'}">${spriteImgTag(p, ' loading="lazy" draggable="false"')}${p.isShiny ? '<span class="shiny">★</span>' : ''}${p.isAlpha ? '<span class="mk a">α</span>' : p.canGigantamax ? '<span class="mk gx">G</span>' : ''}<span class="ck">✓</span>${opts.info ? '<i class="ib">i</i>' : ''}${/egg/i.test(p.blocked || '') ? '<span class="eggtag">Egg</span>' : ''}</div>`;
}
function gridHtml(list, box, opts = {}) {
  const n = box ? box.slotCount || 30 : 30;
  const here = box ? inBox(list, box.id) : [];
  let out = '';
  for (let i = 0; i < Math.max(n, 30); i++) {
    const p = here.find(x => x.boxSlot === i) || null;
    const dim = p && ((opts.filter && !matches(p)) || (opts.dimFn ? opts.dimFn(p) : !!p.blocked));
    out += slotHtml(p, { ...opts, slot: i, dim, sel: p && (opts.selSet ? opts.selSet.has(p.id) : opts.selectedId === p.id), focus: p && opts.focusId === p.id });
  }
  return out;
}

/* ---------- shared Pokémon view: preview card, side panel / bottom sheet, hover enlarge, check-select, chip tray ----------
   One set of components used by BOTH the Box page and the Transfer page (and mirrored by the 3DS app):
   pkView() normalises any Pokémon (PKVault bank/save, or a ROM-hack mon read in the browser) into display fields,
   pkCardHtml() draws the card, pkPanel() puts it in a panel or the sheet, pkTipShow() is the hover enlarge,
   pkSelTap() is tap / Shift-tap / Range select, pkTray() is the chip tray. */
const ubName = (kind, id) => { const r = ubData && ubData[kind] && ubData[kind][id]; return r ? r[1] : '#' + id; };
function pkView(p) {
  const h = p.hack, tag = h ? null : srcTagOf(p);
  const moves = h ? h.moves.map((m, i) => m ? nm('moves', m) : h.ubMoves[i] ? ubName('moves', h.ubMoves[i]) + ' (Unbound only)' : '')
    : (p.moves || []).map(m => m ? nm('moves', m) : '');
  while (moves.length < 4) moves.push('');
  const notes = h ? h.flags.slice() : ((tag && tag.notes) || []).slice();
  return {
    name: spName(p), species: nm('species', p.species), no: p.species, level: p.level, gender: p.gender, shiny: !!p.isShiny,
    types: h ? [...new Set(h.types)] : ptypes(p), ball: h ? h.ball : p.ball,
    nature: nm('natures', h ? h.nature : p.nature),
    ability: h ? nm('abilities', h.ability) + (h.hidden ? ' (Hidden)' : '') : nm('abilities', p.ability) + (p.isAbilityHidden ? ' (Hidden)' : ''),
    item: h ? (h.item ? nm('items', h.item) : h.ubItem ? ubName('items', h.ubItem) + ' (Unbound only)' : 'None') : (p.heldItem ? nm('items', p.heldItem) : 'None'),
    ot: h ? h.otName : p.originTrainerName, tid: h ? h.tid : p.tid,
    game: h ? p.hackGame : originName(p), moves: moves.slice(0, 4), notes, blocked: p.blocked || '', tag,
  };
}
/* moves as type pills (PP when the Pokémon's file could be read); hack Pokémon only have names */
function pkMovesHtml(p) {
  if (p.hack) return pkView(p).moves.map(m => `<div class="mvp sm${m ? '' : ' none'}"><b>${esc(m || '—')}</b></div>`).join('');
  const mv = (p.moves || []).map((id, i) => [id, i]).filter(x => x[0]);
  return mv.length ? mv.map(([id, i]) => mvPill(p, id, i, false)).join('') : '<div class="mvp sm none"><b>No moves</b></div>';
}
function pkCardHtml(p) {
  const v = pkView(p);
  const ballName = BALLS[v.ball] || '';
  const t0 = v.types[0] ?? 0, c0 = TYPE_COLORS[t0] || '#6aa', c1 = TYPE_COLORS[v.types[1] ?? t0] || c0;
  const st = p.hack ? null : p.stats, hex = st && st.length === 6 && st.every(n => typeof n === 'number');
  const ef = p.hack ? null : natEffect(p.nature);
  const full = !p.hack && !p.saveId;
  return `<div class="pkc" style="--ty:${c0};--ty2:${c1}">
    <div class="pkc-hero">
      ${full ? `<button class="pkc-full" data-full="1" title="Open the full card" aria-label="Open the full card">⤢</button>` : ''}
      <div class="pkc-stage"><span class="pkc-spot"></span><span class="pkc-art">${heroImg(p)}</span></div>
      <div class="pkc-id">
        <div class="pkc-name">${esc(v.name)}${v.shiny ? '<span class="pkc-shiny" title="Shiny">★</span>' : ''}</div>
        <div class="pkc-sp">No. ${String(v.no).padStart(4, '0')} · Lv. ${v.level} ${genderSym(v.gender)}</div>
        <div class="pkc-types">${v.types.map(typeChip).join('')}</div>
        <div class="pkc-ball">${BALL_SPR[v.ball] ? ballImg({ ball: v.ball }) : ''}${esc(ballName)}${ballName && v.game ? ' · ' : ''}${v.game ? gameTile(v.game, 14) + ' ' : ''}${esc(v.game)}</div>
      </div></div>
    <div class="pkc-body">
      ${hex ? `<div class="pkc-hex">${hexNat(st, p, true)}<div class="pkc-nat">${ef ? `<span class="np" style="--nc:${STAT_HUE[ef.up]}">${esc(v.nature)}</span> <span class="up">▲ ${STAT_FULL[ef.up]}</span> <span class="dn">▼ ${STAT_FULL[ef.down]}</span>` : `<span class="np" style="--nc:#1cc0b1">${esc(v.nature)}</span>`}</div></div>`
        : `<div class="pkc-nat"><span class="np" style="--nc:#1cc0b1">${esc(v.nature)}</span></div>`}
      <div class="pkc-mvs" data-pid="${esc(p.id)}">${pkMovesHtml(p)}</div>
      <div class="pkc-facts"><span><small>Ability</small><b>${esc(v.ability)}</b></span><span><small>Item</small><b>${esc(v.item)}</b></span></div>
      ${v.tag ? `<div class="pkc-tag"><span class="srctag">${gameTile(v.tag.game, 16)} ${esc(v.tag.game)}</span> <span>${srcVerb(v.tag)}${srcWhen(v.tag) ? ' ' + esc(srcWhen(v.tag)) : ''}</span></div>` : ''}
      ${v.blocked ? `<div class="pkc-note warn"><b>Can't be copied</b>${esc(v.blocked)}</div>` : ''}
      ${v.notes.length ? `<div class="pkc-note"><b>Conversion notes</b>${v.notes.map(esc).join('<br>')}</div>` : ''}
    </div>
  </div>`;
}
/* Fill a panel host (desktop side panel, or the phone sheet) with the card + action buttons. Re-rendering the same
   content is a no-op, so the big sprite never flashes. */
function pkPanel(host, p, o = {}) {
  if (!host) return;
  const acts = p ? (o.actions || []) : [];
  host._acts = acts; host._p = p || null; host._o = o;
  const html = p
    ? pkCardHtml(p) + (acts.length ? `<div class="pkc-acts">${acts.map(a => `<button class="${esc(a.cls || '')}" data-act="${esc(a.id)}">${esc(a.label)}</button>`).join('')}</div>` : '')
    : `<div class="pkc-empty">${o.empty || 'Pick a Pokémon to see it here.'}</div>`;
  if (host._html !== html) { host.innerHTML = html; host._html = html; }
  if (p && !p.hack && pkFileUrl(p) && !ppCache.has(ppKey(p))) loadPP(p).then(() => { if (host._p === p) pkPanel(host, p, host._o); });
  if (!host._bound) {
    host._bound = true;
    host.addEventListener('click', e => {
      if (e.target.closest('[data-full]') && host._p) { openSummary(host._p); return; }
      const b = e.target.closest('[data-act]'); const a = b && (host._acts || []).find(x => x.id === b.dataset.act); if (a) a.fn(b);
    });
  }
}
/* the same card in the bottom sheet (phones): opened by long-press or the ⓘ on a slot */
function pkSheet(p, actions) {
  openSheet('<div id="pk-sheet" class="pk-panel"></div>');
  pkPanel($('#pk-sheet'), p, { actions });
}
const pkSheetOpen = () => !!$('#pk-sheet') && !$('#sheet').hidden;
const panelMQ = window.matchMedia('(min-width: 900px)');
/* hover enlarge (mouse only) */
const pkTip = { el: null, slot: null };
const pkCanHover = () => window.matchMedia('(hover: hover) and (pointer: fine)').matches;
function pkTipHide() { if (pkTip.el) pkTip.el.hidden = true; pkTip.slot = null; }
function pkTipShow(slotEl, p) {
  const t = pkTip.el || (pkTip.el = $('#pk-tip')), v = pkView(p);
  t.innerHTML = `<img src="${sprite(p)}" alt=""><div class="pkt-t"><b>${esc(v.name)}</b>${v.shiny ? ' <span class="star">★</span>' : ''}<span>Lv. ${v.level} ${genderSym(v.gender)}</span><div>${v.types.map(typeChip).join('')}</div></div>`;
  t.hidden = false;
  const r = slotEl.getBoundingClientRect(), tw = t.offsetWidth, th = t.offsetHeight;
  let x = r.right + 10; if (x + tw > window.innerWidth - 6) x = r.left - tw - 10; if (x < 6) x = 6;
  const y = Math.max(6, Math.min(r.top + r.height / 2 - th / 2, window.innerHeight - th - 6));
  t.style.left = x + 'px'; t.style.top = y + 'px';
}
document.addEventListener('mouseover', e => {
  if (!pkCanHover() || td.active) return;
  const el = e.target.closest && e.target.closest('#sv-grid .slot[data-id], #bk-grid .slot[data-id]'); // Transfer page only: in the Box page the bubble was smaller than the slot sprite
  if (!el) return pkTipHide();
  if (pkTip.slot === el) return;
  const p = el.closest('#sv-grid') ? trList().find(q => q.id === el.dataset.id) : pkms.find(q => q.id === el.dataset.id);
  if (!p) return pkTipHide();
  pkTip.slot = el; pkTipShow(el, p);
});
document.addEventListener('scroll', pkTipHide, true);
document.addEventListener('pointerdown', e => { if (e.pointerType !== 'mouse') pkTipHide(); }, { passive: true });
/* tap / Shift-tap / Range select. ctx = { anchor, range }. Plain tap toggles one; Shift-tap (or the Range chip, then tap
   the last one) toggles everything from the last tapped to this one. `order` = ids in slot order, canPick(id) filters. */
function pkSelTap(set, ctx, id, order, ev, canPick = () => true) {
  const ranged = (ev && ev.shiftKey) || ctx.range;
  ctx.range = false;
  if (ranged && ctx.anchor && ctx.anchor !== id && order.includes(ctx.anchor)) {
    let a = order.indexOf(ctx.anchor), b = order.indexOf(id); if (a > b) [a, b] = [b, a];
    const ids = order.slice(a, b + 1).filter(canPick), allOn = ids.every(x => set.has(x));
    ids.forEach(x => allOn ? set.delete(x) : set.add(x));
  } else set.has(id) ? set.delete(id) : set.add(id);
  ctx.anchor = id;
}
/* chip tray: patched by id, so chips (and their sprites) that stay are never redrawn */
const pkChipHtml = p => `<span class="chip2" data-id="${esc(p.id)}"><img src="${sprite(p)}" alt=""><span class="cn">${esc(spName(p))}<small>Lv. ${p.level}${p.isShiny ? ' ★' : ''}</small></span><b class="cx" role="button" aria-label="Remove">×</b></span>`;
function pkTray(el, list) {
  const have = new Map([...el.children].map(c => [c.dataset.id, c])), want = new Set(list.map(p => String(p.id)));
  have.forEach((c, id) => { if (!want.has(id)) c.remove(); });
  let prev = null;
  list.forEach(p => {
    let c = have.get(String(p.id));
    if (!c) { const t = document.createElement('template'); t.innerHTML = pkChipHtml(p); c = t.content.firstElementChild; }
    if ((prev ? prev.nextElementSibling : el.firstElementChild) !== c) el.insertBefore(c, prev ? prev.nextSibling : el.firstChild);
    prev = c;
  });
}

/* ---------- boxes screen ---------- */
function renderBoxes() {
  const hb = homeBoxes();
  if (boxIdx >= hb.length) boxIdx = Math.max(0, hb.length - 1);
  const box = hb[boxIdx];
  if (box && !$('#scr-boxes').hidden && boxView === 'box') PREF.set('lastBox', String(box.id));
  if (bnEditing !== (box && String(box.id))) { bnEditing = null; bnShowInput(false); $('#boxname .bn-name').textContent = box ? box.name : 'No boxes'; }
  $('#boxcard').style.background = wallOf(box);
  if (!patchGrid(box)) $('#grid').innerHTML = gridHtml(pkms, box, { filter: true, selSet: selected, drag: !selMode, focusId: boxFocusId() });
  const cnt = box ? inBox(pkms, box.id).length : 0;
  $('#boxcount').textContent = `${cnt}/${box ? box.slotCount : 30} · box ${hb.length ? boxIdx + 1 : 0} of ${hb.length}`;
  $('#filter-btn').textContent = filterCount() ? `Filter (${filterCount()})` : 'Filter & sort';
  $('#filter-btn').classList.toggle('on', filterCount() > 0);
  renderTable(); renderAll(); bindGrid(box); renderLandPanels();
  fitBoxGrid();
  updateSelBar();
  if (!$('#bpick').hidden) bpRender();
}
function bindSlot(el, box) {
  el.onclick = e => { if (td.suppressClick) return; onSlotTap(box, +el.dataset.slot, el.dataset.id, e); };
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
const SLOT_STATE = ['sel', 'focus', 'dim'];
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
  return patchSlots($('#grid'), gridHtml(pkms, box, { filter: true, selSet: selected, drag: !selMode, focusId: boxFocusId() }), w => bindSlot(w, box));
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
const boxCtx = { anchor: null, range: false };
const boxFocusId = () => (panelMQ.matches || landMQ.matches) ? lprevId : null;
const boxOrder = box => inBox(pkms, box.id).sort((a, b) => a.boxSlot - b.boxSlot).map(p => p.id);
function onSlotTap(box, slot, id, ev) {
  if (placing) {
    if (!id) return moveMany([...selected], box, slot, false);
    if (selected.size === 1 && !selected.has(id)) return moveMany([...selected], box, slot, true);
    return toast('Tap an empty slot (or one Pokémon to swap with)');
  }
  const mod = ev && (ev.shiftKey || ev.metaKey || ev.ctrlKey);
  if (selMode || (mod && id)) { // select mode, or Shift/Ctrl-click on a desktop starts it
    if (!id) return;
    if (!selMode) { selMode = true; boxCtx.anchor = lprevId && pkms.some(p => p.id === lprevId) ? lprevId : null; }
    pkSelTap(selected, boxCtx, id, boxOrder(box), ev);
    lprevId = id;
    return renderBoxes();
  }
  if (id) {
    lprevId = id;
    if (panelMQ.matches || landMQ.matches) { refreshAfterMove(box); return; } // side panel: show the card, Summary is a button there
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
  g.innerHTML = td.ids.length > 1 ? `<b>${td.ids.length}</b>` : '';
  let gImg = null;
  if (img) { gImg = img.cloneNode(); gImg.removeAttribute('loading'); gImg.removeAttribute('draggable'); g.prepend(gImg); }
  if (img && gImg && (img.classList.contains('pxa') || img.classList.contains('pxs'))) { // keep the drag ghost the same crisp size as the slot sprite
    for (const k of ['--ps', '--cw', '--ch']) if (img.style.getPropertyValue(k)) gImg.style.setProperty(k, img.style.getPropertyValue(k));
    if (img.classList.contains('pxfit')) gImg.classList.add('pxfit');
  } else if (img && gImg && img.classList.contains('sprfit')) { // #4: keep the drag ghost the same size as the slot sprite (old pixel sprites only)
    for (const k of ['--spr-w', '--spr-h', '--spr-x', '--spr-y']) gImg.style.setProperty(k, img.style.getPropertyValue(k));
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
document.addEventListener('touchmove', e => { if ((td.active || bd.active) && e.cancelable) e.preventDefault(); }, { passive: false });
document.addEventListener('contextmenu', e => { if (td.active || (e.target.closest && e.target.closest('#grid .slot[data-id]'))) e.preventDefault(); });
document.addEventListener('selectstart', e => { if (td.active || (e.target.closest && e.target.closest('#grid .slot'))) e.preventDefault(); });

/* multi-select */
/* The select bar (Boxes and Transfer share it): count pill, All, Range, actions. The chip tray and the "more" menu are popovers
   that overlay the page, so the layout underneath never changes. */
const selPop = { box: '', tr: '' };
function setSelLabel(btn, text, hasList) {
  const l = btn.querySelector('.lbl'); if (l.textContent !== text) l.textContent = text;
  btn.classList.toggle('has', hasList);
}
function applySelPop(w) {
  const o = selPop[w], ids = w === 'box' ? ['#sel-pop-tray', '#sel-pop-more', '#sel-count', '#sel-more'] : ['#tr-tray-wrap', null, '#tr-count', null];
  const t = $(ids[0]), m = ids[1] && $(ids[1]), c = $(ids[2]), mb = ids[3] && $(ids[3]);
  t.hidden = o !== 'tray'; if (m) m.hidden = o !== 'more';
  c.setAttribute('aria-expanded', o === 'tray'); if (mb) mb.setAttribute('aria-expanded', o === 'more');
}
function toggleSelPop(w, which) { selPop[w] = selPop[w] === which ? '' : which; if (w === 'box' && !selected.size) selPop.box = ''; applySelPop(w); }
document.addEventListener('click', e => {
  if (!e.target.closest('.selbar') && (selPop.box || selPop.tr)) { selPop.box = selPop.tr = ''; applySelPop('box'); applySelPop('tr'); }
  else if (e.target.closest('#sel-pop-more button')) { selPop.box = ''; applySelPop('box'); }
});
$('#sel-count').onclick = () => { if (selected.size) toggleSelPop('box', 'tray'); };
$('#sel-more').onclick = () => toggleSelPop('box', 'more');
function exitSelect() { selPop.box = ''; selMode = false; placing = false; selected.clear(); boxCtx.anchor = null; boxCtx.range = false; $('#sel-toggle').setAttribute('aria-pressed', 'false'); }
function updateSelBar() {
  $('#selbar').hidden = !selMode;
  $('#sel-toggle').classList.toggle('on', selMode); $('#sel-toggle').setAttribute('aria-pressed', selMode);
  setSelLabel($('#sel-count'), placing ? `Tap where to put ${selected.size}` : boxCtx.range ? 'Tap the last one' : `${selected.size} selected`, selected.size > 0 && !placing && !boxCtx.range);
  $('#sel-place').textContent = placing ? 'Cancel' : 'Move…';
  ['#sel-place', '#sel-more', '#sel-tobox', '#sel-release'].forEach(s => $(s).disabled = !selected.size);
  if (!selected.size || !selMode) selPop.box = '';
  applySelPop('box');
  const box = homeBoxes()[boxIdx], ids = box ? boxOrder(box) : [], allOn = ids.length > 0 && ids.every(id => selected.has(id));
  $('#sel-all').textContent = allOn ? 'None' : 'All'; $('#sel-all').title = allOn ? 'Unselect this box' : 'Select every Pokémon in this box'; $('#sel-all').disabled = !ids.length;
  $('#sel-range').classList.toggle('on', boxCtx.range);
  if (selMode) pkTray($('#sel-tray'), [...selected].map(id => pkms.find(p => p.id === id)).filter(Boolean));
  document.body.classList.toggle('placing', placing);
}
$('#sel-toggle').onclick = () => { if (selMode) exitSelect(); else { selMode = true; setBoxView('box'); } renderBoxes(); };
$('#sel-done').onclick = () => { exitSelect(); renderBoxes(); };
$('#sel-place').onclick = () => { placing = !placing; renderBoxes(); };
$('#sel-tobox').onclick = () => pickBox('Move to which box?', box => moveMany([...selected], box, 0, false));
$('#sel-release').onclick = () => releaseMany([...selected].map(id => pkms.find(p => p.id === id)).filter(Boolean));
$('#sel-all').onclick = () => { const box = homeBoxes()[boxIdx]; if (!box) return; const ids = boxOrder(box), allOn = ids.every(id => selected.has(id)); ids.forEach(id => allOn ? selected.delete(id) : selected.add(id)); renderBoxes(); };
$('#sel-range').onclick = () => { boxCtx.range = !boxCtx.range; updateSelBar(); };
$('#sel-tray').onclick = e => { const c = e.target.closest('.chip2'); if (!c) return; if (e.target.closest('.cx')) selected.delete(c.dataset.id); else lprevId = c.dataset.id; renderBoxes(); };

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
    <div class="fld">Wallpaper</div>
    <div class="walls">${Object.entries(WALLS).map(([k, [n, bg]]) => `<button data-wall="${k}" class="${k === cur ? 'on' : ''}" style="background:${bg}" title="${n}"><span>${n}</span></button>`).join('')}</div>
    <div id="bo-real"></div>
    <div class="row2"><button id="bo-left" ${boxIdx === 0 ? 'disabled' : ''}>◀ Move left</button><button id="bo-right" ${boxIdx === hb.length - 1 ? 'disabled' : ''}>Move right ▶</button></div>
    <div class="row2"><button id="bo-del" class="danger" ${count || hb.length < 2 ? 'disabled' : ''}>Delete box</button></div>
    <p class="muted${count ? ' warn' : ''}" id="bo-del-note">${esc(boxDeleteNote(count, hb.length))}</p>`);
  let wall = cur;
  // one delegated handler, so the real-wallpaper buttons added later work too
  // wallpaper autosaves as soon as it is picked (no Save button)
  $('#sheet-body').onclick = async e => {
    const b = e.target.closest('.walls button'); if (!b) return;
    wall = b.dataset.wall; $$('#sheet-body .walls button').forEach(x => x.classList.toggle('on', x === b)); $('#boxcard').style.background = wallCss(wall);
    if (wall === ((meta.boxes[box.id] || {}).wall || 'teal')) return;
    try { meta.boxes[box.id] = { ...(meta.boxes[box.id] || {}), wall }; await saveMeta(); toast('Wallpaper saved'); }
    catch (err) { toast('Wallpaper not saved: ' + err.message, 5000); }
  };
  loadRealWalls().then(list => { const h = $('#bo-real'); if (list && h && h.isConnected) h.innerHTML = realWallsHtml(list, wall); });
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
/* Box name pill: tap to rename in place (autosaves on Enter / leaving the field, Esc cancels). The ⋯ at the end of the pill,
   or a long-press / right-click on the name, opens Box options (wallpaper, move, delete). Nothing is saved with a button. */
let bnEditing = null, bnPress = null, bnLongFired = false;
function bnShowInput(on) {
  $('#boxname').hidden = on; $('#boxname-edit').hidden = !on; $('#box-more').hidden = on; $('#bn-list').hidden = on; $('.bnwrap').classList.toggle('editing', on);
}
function bnStart() {
  const box = homeBoxes()[boxIdx]; if (!box || bnEditing) return;
  bnEditing = String(box.id);
  const inp = $('#boxname-edit'); inp.value = box.name; bnShowInput(true);
  inp.focus(); inp.select();
}
async function bnEnd(save) {
  if (!bnEditing) return;
  const id = bnEditing; bnEditing = null;
  const inp = $('#boxname-edit'), name = inp.value.trim();
  bnShowInput(false);
  const box = homeBoxes().find(b => String(b.id) === id);
  $('#boxname .bn-name').textContent = box ? box.name : 'No boxes';
  if (!save || !box || !name || name === box.name) return;
  $('#boxname .bn-name').textContent = name.slice(0, 64); // show it straight away, then save
  try { await updateBox(box, { boxName: name.slice(0, 64) }); await load(); }
  catch (e) { $('#boxname .bn-name').textContent = box.name; toast('Rename failed: ' + e.message, 5000); }
}
$('#boxname').onclick = () => { if (bnLongFired) { bnLongFired = false; return; } bnStart(); };
$('#boxname').addEventListener('keydown', e => { if (e.key === 'F2') { e.preventDefault(); bnStart(); } });
$('#boxname').addEventListener('contextmenu', e => { e.preventDefault(); boxOptions(); });
$('#boxname').addEventListener('pointerdown', e => {
  if (e.pointerType === 'mouse') return;
  bnLongFired = false; clearTimeout(bnPress); bnPress = setTimeout(() => { bnPress = null; bnLongFired = true; boxOptions(); if (navigator.vibrate) try { navigator.vibrate(12); } catch {} }, 500);
}, { passive: true });
['pointerup', 'pointercancel', 'pointerleave'].forEach(t => $('#boxname').addEventListener(t, () => { clearTimeout(bnPress); bnPress = null; }, { passive: true }));
$('#box-more').onclick = boxOptions;
$('#boxname-edit').addEventListener('keydown', e => {
  if (e.key === 'Enter') { e.preventDefault(); bnEnd(true); $('#boxname').focus(); }
  else if (e.key === 'Escape') { e.preventDefault(); bnEnd(false); $('#boxname').focus(); }
});
$('#boxname-edit').addEventListener('blur', () => bnEnd(true));

/* ＋ menu in the top row: Add box, Import .pk (popover, so nothing moves) */
function bxPlus(open) {
  const m = $('#box-plus-menu'); m.hidden = !open; $('#box-plus').setAttribute('aria-expanded', open);
  $('#box-plus').classList.toggle('on', open);
}
$('#box-plus').onclick = e => { e.stopPropagation(); bxPlus($('#box-plus-menu').hidden); };
$('#box-plus-menu').addEventListener('click', () => bxPlus(false));
document.addEventListener('pointerdown', e => { if (!e.target.closest('#box-plus, #box-plus-menu')) bxPlus(false); }, true);
document.addEventListener('keydown', e => { if (e.key === 'Escape' && !$('#box-plus-menu').hidden) { bxPlus(false); $('#box-plus').focus(); } });


/* Slim box picker on the Box page (HOME's label list): a list button on the left of the name pill opens a popover under the
   pill with a search field and one pill row per box (wallpaper chip · name · count). The current box has a check. It is an
   overlay, so nothing moves. Closes with ✕, Esc, a click outside, or after jumping. Read-only: it only changes which box is shown. */
function bpRender() {
  const hb = homeBoxes(), q = $('#bp-search').value.trim().toLowerCase();
  const rows = hb.map((b, i) => ({ b, i })).filter(({ b }) => !q || b.name.toLowerCase().includes(q));
  $('#bp-list').innerHTML = rows.map(({ b, i }) => `<button class="bp-row${i === boxIdx ? ' cur' : ''}" role="option" aria-selected="${i === boxIdx}" data-i="${i}" data-id="${esc(b.id)}"><span class="bp-chip" style="background:${wallOf(b)}">${i === boxIdx ? '<i class="bp-check">✓</i>' : ''}</span><span class="bp-name">${esc(b.name)}</span><span class="bp-count">${inBox(pkms, b.id).length}</span></button>`).join('')
    || `<p class="bp-empty muted">No box called “${esc($('#bp-search').value.trim())}”</p>`;
  $$('#bp-list .bp-row').forEach(btn => btn.onclick = () => {
    const i = homeBoxes().findIndex(b => String(b.id) === btn.dataset.id); // by id: a new box may have been added meanwhile
    if (i >= 0) boxIdx = i;
    bpOpen(false); setBoxView('box'); renderBoxes();
  });
}
function bpPlace() { // line the popover up with the name pill (the arrows sit on either side)
  const pop = $('#bpick'), head = $('#view-box .boxhead'), w = $('.bnwrap').getBoundingClientRect(), h = head.getBoundingClientRect();
  pop.style.left = (w.left - h.left) + 'px'; pop.style.width = w.width + 'px';
}
window.addEventListener('resize', () => { if (!$('#bpick').hidden) bpPlace(); });
function bpOpen(open) {
  const pop = $('#bpick');
  if (open && bnEditing) return;
  pop.hidden = !open;
  if (open) bpPlace();
  $('#bn-list').setAttribute('aria-expanded', open);
  $('#bn-list').classList.toggle('on', open);
  if (!open) return;
  $('#bp-search').value = '';
  bpRender();
  const cur = $('#bp-list .bp-row.cur'); if (cur) cur.scrollIntoView({ block: 'nearest' });
  if (window.matchMedia('(hover: hover) and (pointer: fine)').matches) $('#bp-search').focus({ preventScroll: true });
}
$('#bn-list').onclick = e => { e.stopPropagation(); bpOpen($('#bpick').hidden); };
$('#bp-close').onclick = () => { bpOpen(false); $('#bn-list').focus(); };
$('#bp-search').oninput = bpRender;
$('#bp-search').addEventListener('keydown', e => {
  if (e.key === 'Enter') { e.preventDefault(); const first = $('#bp-list .bp-row'); if (first) first.click(); }
  else if (e.key === 'ArrowDown') { e.preventDefault(); const first = $('#bp-list .bp-row'); if (first) first.focus(); }
});
$('#bp-list').addEventListener('keydown', e => {
  if (e.key !== 'ArrowDown' && e.key !== 'ArrowUp') return;
  e.preventDefault();
  const rows = $$('#bp-list .bp-row'), i = rows.indexOf(document.activeElement);
  const n = e.key === 'ArrowDown' ? Math.min(rows.length - 1, i + 1) : i - 1;
  if (n < 0) $('#bp-search').focus(); else if (rows[n]) rows[n].focus();
});
document.addEventListener('pointerdown', e => { if (!$('#bpick').hidden && !e.target.closest('#bpick, #bn-list')) bpOpen(false); }, true);
document.addEventListener('keydown', e => { if (e.key === 'Escape' && !$('#bpick').hidden) { e.preventDefault(); bpOpen(false); $('#bn-list').focus(); } });

/* ---------- filter & sort ---------- */
function opts(list, cur, all = 'Any') { return `<option value="">${all}</option>` + list.map(([v, t]) => `<option value="${esc(v)}" ${String(cur) === String(v) ? 'selected' : ''}>${esc(t)}</option>`).join(''); }
$('#filter-btn').onclick = () => {
  const hp = homePkms();
  const games = [...new Set(hp.map(originKey))].map(k => [k, originLabel(k)]);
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
  const cmp = SORTS[k] || (k === 'ball' ? (a, b) => a.ball - b.ball : k === 'game' ? (a, b) => originName(a).localeCompare(originName(b)) : k === 'types' ? (a, b) => (ptypes(a)[0] ?? 0) - (ptypes(b)[0] ?? 0) : SORTS.box);
  rows.sort((a, b) => cmp(a, b) * tableSort.d);
  const th = ([c, t]) => `<th data-k="${c}" class="c-${c} ${k === c ? 'on' : ''}">${t}${k === c ? (tableSort.d > 0 ? ' ▲' : ' ▼') : ''}</th>`;
  const narrow = (window.innerWidth || 999) <= 480 || (document.documentElement.clientWidth || 999) <= 480;
  // Narrow (phone / dashboard tile): one compact row per Pokémon, details on two lines, so nothing runs off the edge.
  if (narrow) {
    $('#ptable').className = 'ptable compact';
    $('#ptable').innerHTML = `<thead><tr><th></th>` + [['name', 'Pokémon · No. · ball · game'], ['level', 'Lv']].map(th).join('') + `</tr></thead><tbody>` +
      (rows.map(p => `<tr data-id="${esc(p.id)}"><td class="c-spr">${spriteImgTag(p, ' loading="lazy"')}</td><td class="c-main">
        <div class="l1"><span class="no">#${String(p.species).padStart(4, '0')}</span> <b>${esc(spName(p))}</b>${p.isShiny ? ' <span class="star">★</span>' : ''} ${genderSym(p.gender)} <span class="tys">${ptypes(p).map(typeChip).join('')}</span></div>
        <div class="l2">${ballImg(p)}<span>${esc(BALLS[p.ball] || '')}</span><span class="dot">·</span><span>${esc(originName(p))}</span><span class="dot">·</span><span>${esc((boxOf(p) || {}).name || '')}</span></div></td>
        <td class="c-lv">${p.level}</td></tr>`).join('') || `<tr><td colspan="3" class="muted">Nothing matches</td></tr>`) + '</tbody>';
  } else {
    $('#ptable').className = 'ptable';
    $('#ptable').innerHTML = `<thead><tr><th></th>${TCOLS.map(th).join('')}</tr></thead><tbody>` +
      (rows.map(p => `<tr data-id="${esc(p.id)}"><td>${spriteImgTag(p, ' loading="lazy"')}</td><td>${p.species}</td><td class="nmcell">${esc(spName(p))}${p.isShiny ? ' <span class="star">★</span>' : ''} ${genderSym(p.gender)}</td><td>${p.level}</td><td>${ptypes(p).map(typeChip).join('')}</td><td>${ballImg(p) || esc(BALLS[p.ball] || '')}</td><td>${esc(originName(p))}</td><td>${esc((boxOf(p) || {}).name || '')}</td></tr>`).join('') || `<tr><td colspan="8" class="muted">Nothing matches</td></tr>`) + '</tbody>';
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
  const p = lprevId && pkms.find(x => x.id === lprevId);
  pkPanel($('#lprev'), p, { actions: p ? [{ id: 'sum', label: 'Open full card', fn: () => openSummary(p) }] : [],
    empty: 'Click a Pokémon to see it here.<br><small>Long-press or drag to move it.</small>' });
}
panelMQ.addEventListener && panelMQ.addEventListener('change', () => renderBoxes());
landMQ.addEventListener && landMQ.addEventListener('change', () => renderBoxes());

/* ---------- all boxes overview (drag a whole box to reorder) ----------
   Boxes are patched in place by id (a box whose contents did not change keeps its element and sprites), so a
   reorder only moves elements. PKVault keeps a per-bank `order` on each box (renumbered 0,10,20… after every
   change); a drop sends ONE update for the dragged box with an order value between its new neighbours. */
const bd = { id: null, active: false, pend: null, timer: null, ghost: null, drop: null, suppress: false, raf: 0, y: 0 };
function miniSig(b, here) { return [b.name, here.length, b.slotCount, wallOf(b), here.map(p => p.boxSlot + ':' + sprite(p)).join(',')].join('|'); }
function miniHtml(b, i, here) {
  let g = '';
  for (let s = 0; s < Math.max(30, b.slotCount); s++) { const p = here.find(x => x.boxSlot === s); g += `<div>${p ? `${spriteImgTag(p, ' loading="lazy"')}` : ''}</div>`; }
  return `<div class="mini" data-box="${i}" data-id="${esc(b.id)}" draggable="${!window.matchMedia('(hover: none)').matches}" style="background:${wallOf(b)}"><h4><span>${esc(b.name)}</span><span>${here.length}/${b.slotCount}</span></h4><div class="g">${g}</div></div>`;
}
function renderAll() {
  const hb = homeBoxes(), host = $('#allboxes');
  const have = new Map([...host.querySelectorAll('.mini[data-id]')].map(e => [e.dataset.id, e]));
  let add = $('#all-add');
  if (!add) { add = document.createElement('button'); add.className = 'mini add'; add.id = 'all-add'; add.innerHTML = '<span>＋</span>Add box'; add.onclick = addBox; host.appendChild(add); }
  let prev = null;
  hb.forEach((b, i) => {
    const here = inBox(pkms, b.id), sig = miniSig(b, here);
    let el = have.get(String(b.id));
    if (!el || el.dataset.sig !== sig) {
      const t = document.createElement('template'); t.innerHTML = miniHtml(b, i, here);
      const n = t.content.firstElementChild; n.dataset.sig = sig;
      if (el) el.replaceWith(n); el = n;
    }
    el.dataset.box = i;
    if ((prev ? prev.nextElementSibling : host.firstElementChild) !== el) host.insertBefore(el, prev ? prev.nextSibling : host.firstChild);
    prev = el;
  });
  const ids = new Set(hb.map(b => String(b.id)));
  have.forEach((e, id) => { if (!ids.has(id)) e.remove(); });
  host.appendChild(add);
}
$('#allboxes').onclick = e => {
  const el = e.target.closest('.mini[data-id]'); if (!el || bd.suppress) return;
  boxIdx = +el.dataset.box; setBoxView('box'); renderBoxes();
};
function boxDropAt(x, y) { // which box (and which side of it) is under the pointer
  const el = document.elementFromPoint(x, y), m = el && el.closest && el.closest('#allboxes .mini[data-id]');
  if (!m || m.dataset.id === bd.id) return null;
  const r = m.getBoundingClientRect();
  return { id: m.dataset.id, el: m, before: x < r.left + r.width / 2 };
}
function boxDropMark(t) {
  $$('#allboxes .drop-before,#allboxes .drop-after').forEach(e => { if (!t || e !== t.el) e.classList.remove('drop-before', 'drop-after'); });
  if (t) { t.el.classList.toggle('drop-before', t.before); t.el.classList.toggle('drop-after', !t.before); }
  bd.drop = t;
}
function boxDragEnd() {
  clearTimeout(bd.timer); bd.timer = null; bd.pend = null; cancelAnimationFrame(bd.raf);
  if (bd.ghost) bd.ghost.remove(); bd.ghost = null;
  $$('#allboxes .dragging,#allboxes .drop-before,#allboxes .drop-after,#allboxes .pressing').forEach(e => e.classList.remove('dragging', 'drop-before', 'drop-after', 'pressing'));
  document.body.classList.remove('bdrag');
  bd.active = false; bd.id = null; bd.drop = null;
}
function boxDragDrop() {
  const id = bd.id, t = bd.drop;
  boxDragEnd();
  if (id && t) reorderBox(id, t.id, t.before);
}
/* move box `id` next to `targetId`: show it at once, then save */
function reorderBox(id, targetId, before) {
  const hb = homeBoxes(), moving = hb.find(b => String(b.id) === String(id));
  if (!moving) return;
  const rest = hb.filter(b => b !== moving), ti = rest.findIndex(b => String(b.id) === String(targetId));
  if (ti < 0) return;
  const at = before ? ti : ti + 1, list = rest.slice(); list.splice(at, 0, moving);
  if (list.every((b, i) => b === hb[i])) return;
  const prev = list[at - 1], next = list[at + 1];
  const order = prev && next ? Math.floor((prev.order + next.order) / 2) : prev ? prev.order + 10 : next.order - 10;
  const curId = (hb[boxIdx] || {}).id;
  list.forEach((b, i) => { b.order = i * 10; }); // what PKVault renumbers to
  boxIdx = Math.max(0, homeBoxes().findIndex(b => String(b.id) === String(curId)));
  renderBoxes();
  syncBoxOrder(moving, order);
}
function syncBoxOrder(box, order) {
  pendingMoves++;
  moveQueue = moveQueue.then(() => updateBox(box, { order })).catch(e => {
    moveSyncFailed = true; toast('Box order failed to save: ' + e.message, 5000);
  }).then(async () => {
    pendingMoves--;
    if (pendingMoves === 0 && moveSyncFailed) { moveSyncFailed = false; await load(); toast('Reloaded the boxes from the server', 3000); }
  });
}
/* desktop: normal drag and drop */
(() => {
  const host = $('#allboxes');
  host.addEventListener('dragstart', e => {
    const m = e.target.closest('.mini[data-id]'); if (!m) return;
    bd.id = m.dataset.id; e.dataTransfer.effectAllowed = 'move'; e.dataTransfer.setData('text/plain', 'box:' + bd.id);
    setTimeout(() => m.classList.add('dragging'), 0);
  });
  host.addEventListener('dragover', e => { if (!bd.id) return; e.preventDefault(); e.dataTransfer.dropEffect = 'move'; boxDropMark(boxDropAt(e.clientX, e.clientY)); });
  host.addEventListener('drop', e => { if (!bd.id) return; e.preventDefault(); bd.drop = boxDropAt(e.clientX, e.clientY); boxDragDrop(); });
  host.addEventListener('dragend', () => { bd.suppress = true; setTimeout(() => bd.suppress = false, 300); boxDragEnd(); });
  /* phone: press and hold a box, then drag it */
  host.addEventListener('pointerdown', e => {
    if (e.pointerType === 'mouse' || bd.active) return;
    const m = e.target.closest('.mini[data-id]'); if (!m) return;
    bd.pend = { x: e.clientX, y: e.clientY, el: m }; m.classList.add('pressing'); clearTimeout(bd.timer);
    bd.timer = setTimeout(() => {
      const q = bd.pend; if (!q) return; bd.pend = null; q.el.classList.remove('pressing');
      bd.active = true; bd.id = q.el.dataset.id; q.el.classList.add('dragging'); document.body.classList.add('bdrag');
      const g = document.createElement('div'); g.className = 'box-ghost'; g.textContent = (q.el.querySelector('h4 span') || {}).textContent || 'Box'; document.body.appendChild(g); bd.ghost = g;
      boxDragMove(q.x, q.y);
      if (navigator.vibrate) try { navigator.vibrate(15); } catch {}
    }, 350);
  }, { passive: true });
  host.addEventListener('contextmenu', e => { if (e.target.closest('.mini[data-id]')) e.preventDefault(); });
})();
function boxDragMove(x, y) {
  if (!bd.ghost) return;
  bd.ghost.style.transform = `translate(${x}px, ${y}px)`; bd.y = y;
  boxDropMark(boxDropAt(x, y));
  cancelAnimationFrame(bd.raf);
  const scroll = () => { if (!bd.active) return; const h = window.innerHeight; if (bd.y < 80) window.scrollBy(0, -14); else if (bd.y > h - 80) window.scrollBy(0, 14); bd.raf = requestAnimationFrame(scroll); };
  bd.raf = requestAnimationFrame(scroll);
}
document.addEventListener('pointermove', e => {
  if (bd.pend && Math.hypot(e.clientX - bd.pend.x, e.clientY - bd.pend.y) > 10) { clearTimeout(bd.timer); bd.pend.el.classList.remove('pressing'); bd.pend = null; }
  if (bd.active) boxDragMove(e.clientX, e.clientY);
}, { passive: true });
document.addEventListener('pointerup', e => {
  clearTimeout(bd.timer); if (bd.pend) { bd.pend.el.classList.remove('pressing'); bd.pend = null; }
  if (bd.active) { bd.drop = boxDropAt(e.clientX, e.clientY) || bd.drop; bd.suppress = true; setTimeout(() => bd.suppress = false, 400); boxDragDrop(); }
}, { passive: true });
document.addEventListener('pointercancel', () => { if (bd.active || bd.pend) boxDragEnd(); }, { passive: true });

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
/* Legality: PKVault's own PKHeX check (GET storage/pkm/legality), cached per Pokémon and patched into #sum-legal when it
   arrives. A bank copy that PKHeX rejects gets a "Make legal" button (pkmaker /legalize: previewed, then applied to the
   PokéBank copy only; a game save is never written). */
const legalCache = {};
function legalHtml(p) {
  const d = legalCache[p.id], m = makerInfo[base(p.filepath)], t = srcTagOf(p), hack = t && t.hack;
  if (!d) return m ? `<span class="legal ${m.legal ? 'y' : 'n'}">${m.legal ? 'Legal (PKHeX)' : 'Not legal'}</span> <span class="sum-sub">checking…</span>` : `<span class="legal nc">Checking legality…</span>`;
  if (d.err) return `<span class="legal nc">Legality check unavailable</span>`;
  if (d.isValid) return `<span class="legal y">Legal (PKHeX)</span>`;
  const n = d.illegalitiesCount || 1, canFix = !p.saveId && !!makerInfo[base(p.filepath)];
  return `<div class="legal-row"><span class="legal n">Not legal · ${n} problem${n === 1 ? '' : 's'}</span>${canFix ? ' <button class="fixbtn" id="sum-fix">Make legal</button>' : ''}</div>
    <details class="legal-why"><summary>What PKHeX found</summary><pre>${esc(d.validityReport || '')}</pre></details>
    ${hack ? `<p class="legal-note">Pokémon from ${esc(t.game)} often get flagged here: PKHeX only knows the official games, so moves, abilities and places that exist only in the hack look wrong to it. That does not mean the copy is broken.</p>` : ''}
    ${canFix ? '<p class="legal-note">Make legal changes only this PokéBank copy, never a game save, and shows you the changes first.</p>' : ''}`;
}
async function loadLegality(p) {
  if (legalCache[p.id] && !legalCache[p.id].err) return;
  try {
    const r = await api(`api/vault/storage/pkm/legality?pkmIds=${encodeURIComponent(p.id)}${p.saveId ? '&saveId=' + p.saveId : ''}`);
    legalCache[p.id] = r && r[p.id] ? r[p.id] : { err: true };
  } catch { legalCache[p.id] = { err: true }; }
  const el = $('#sum-legal');
  if (el && el.dataset.id === p.id) { el.innerHTML = legalHtml(p); const b = $('#sum-fix'); if (b) b.onclick = () => makeLegal(p); }
}
async function makeLegal(p) {
  const file = base(p.filepath), btn = $('#sum-fix');
  if (btn) { btn.disabled = true; btn.textContent = 'Checking…'; }
  try {
    const r = await api(`api/maker/legalize/${encodeURIComponent(file)}`, { method: 'POST' });
    if (r.already) { delete legalCache[p.id]; return loadLegality(p); }
    if (!r.changes.length) { toast("PKHeX can't fix this one automatically: " + (r.remaining || 'no safe fix found').split('\n')[0], 6000); return; }
    const msg = `Make ${spName(p)} legal?\n\nOnly the PokéBank copy changes (never a game save):\n\n• ${r.changes.join('\n• ')}\n\n`
      + (r.legal ? 'PKHeX will then accept it.' : 'PKHeX will still flag:\n' + r.remaining) + '\n\nApply these changes?';
    if (!confirm(msg)) return;
    const a = await api(`api/maker/legalize/${encodeURIComponent(file)}?apply=true`, { method: 'POST' });
    if (!a.applied) { toast('Nothing was changed', 5000); return; }
    delete legalCache[p.id];
    await load();
    const q = pkms.find(x => base(x.filepath) === file);
    toast(a.legal ? 'Fixed: PKHeX now calls it legal' : 'Fixed what PKHeX could; some problems remain', 5000);
    if (q) openSummary(q);
  } catch (e) { toast('Could not make it legal: ' + e.message, 6000); }
  finally { const b = $('#sum-fix'); if (b) { b.disabled = false; b.textContent = 'Make legal'; } }
}
/* ---------- summary card (HOME-style) ----------
   One card, no tabs: type-themed header with a big sprite on a spotlight, a compact legality strip, then sections
   (stats hexagon coloured by nature, moves coloured by type, info, trainer memo, games it can travel to, markings, ribbons).
   Desktop: wide centred card over a scrim, two columns. Phone: full-height sheet, one column with jump chips.
   It only fills #sheet; the Box page behind it is never redrawn. */
let MOVEDATA = null; // id -> [type, category(0 phys,1 spec,2 status), power, accuracy], from movedata.json (public game data)
fetch(DIR + 'movedata.json').then(r => r.ok ? r.json() : null).then(j => { MOVEDATA = j; sumRefreshMoves(); }).catch(() => {});
/* Move PP: current PP and PP Ups are read from the Pokémon's own file (bytes from the existing export endpoint, so no server
   change is needed); the base PP of each move comes from movepp.json (PKHeX's tables per generation). Layout per file size:
   [moves, PP, PP Ups] offsets for PK6/PK7 (232), PB7 (260), PK8/PB8/PK9 (328), PA8 (360). Anything else shows no PP. */
let MOVEPP = null;
fetch(DIR + 'movepp.json').then(r => r.ok ? r.json() : null).then(j => { MOVEPP = j; sumRefreshMoves(); }).catch(() => {});
const PP_LAYOUT = { 232: [0x5A, 0x62, 0x66], 260: [0x5A, 0x62, 0x66], 328: [0x72, 0x7A, 0x7E], 360: [0x54, 0x5C, 0x86] };
const ppCache = new Map(); // key -> { raw|null, p: Promise }
const ppKey = p => p.id + '|' + (p.dynamicChecksum || '');
function pkFileUrl(p) {
  if (!p || p.hack) return null;
  if (p.saveId) { const sv = saves[p.saveId] || saves[String(p.saveId)]; return sv && sv.path ? `${DIR}api/maker/export-save?save=${encodeURIComponent(sv.path)}&box=${p.boxId}&slot=${p.boxSlot}` : null; }
  return p.filepath && /\.(pk\w*|pb\d|pa\d)$/i.test(base(p.filepath)) ? `${DIR}api/maker/export?path=${encodeURIComponent(p.filepath)}` : null;
}
function ppParse(buf, p) {
  const u8 = new Uint8Array(buf), L = PP_LAYOUT[u8.length]; if (!L) return null;
  const dv = new DataView(u8.buffer), moves = [], cur = [], ups = [];
  for (let i = 0; i < 4; i++) { moves.push(dv.getUint16(L[0] + 2 * i, true)); cur.push(u8[L[1] + i]); ups.push(u8[L[2] + i]); }
  const want = (p.moves || []).slice(0, 4); // the file must agree with what PKVault shows, else show nothing
  return want.length === 4 && moves.every((m, i) => m === (want[i] || 0)) ? { moves, cur, ups } : null;
}
function loadPP(p) {
  const url = pkFileUrl(p); if (!url) return Promise.resolve(null);
  const k = ppKey(p); let e = ppCache.get(k);
  if (!e) {
    e = { raw: null, p: null };
    e.p = fetch(url).then(r => r.ok ? r.arrayBuffer() : null).then(b => { e.raw = b ? ppParse(b, p) : null; return e.raw; }).catch(() => null);
    ppCache.set(k, e);
  }
  return e.p;
}
const ppRaw = p => { const e = p && ppCache.get(ppKey(p)); return e && e.raw; };
function ppText(p, i) { // "25/30", or '' when unknown
  const r = ppRaw(p), m = r && r.moves[i]; if (!m || !MOVEPP) return '';
  const b = (MOVEPP[p.context] && MOVEPP[p.context][m]) || MOVEPP.base[m]; if (!b) return '';
  return `${r.cur[i]}/${b + Math.floor(b / 5) * r.ups[i]}`;
}
/* ---- Sprites (Round 7) ----
   One pixel style: Pokémon Showdown's animated pixel GIFs (server-only cache html/sprites-ani/). The big views (pop-up card, side card, home
   featured Pokémon) animate. The grids (Box, All view, Transfer, List, drag ghost, recent-box preview) show the same sprite frozen: its first
   frame as a PNG (html/sprites-ani-still/, server only). Settings > Box sprites can switch the grids to the still 3D HOME renders instead
   (html/sprites-home/). Calm mode / reduced motion: the frozen first frame everywhere. Fallback: animated GIF / first frame, then the old sprite.
   Everything is drawn crisp (image-rendering: pixelated) at a whole-number scale (1x/2x/3x…) chosen so the visible Pokémon is close to one
   target size; a sprite whose own canvas is bigger than its frame stays at 1x and is shrunk to fit (object-fit: contain). */
let ANI = null, HOMER = null, STILL = null; // STILL.b[key] = [canvas w, canvas h, visible x, y, w, h] of the first frame
fetch(DIR + 'sprites-ani/manifest.json').then(r => r.ok ? r.json() : null).then(j => { ANI = j; if (ANI) syncAni(); }).catch(() => {});
fetch(DIR + 'sprites-ani-still/manifest.json').then(r => r.ok ? r.json() : null).then(j => { if (j && j.b) { STILL = j; syncAni(); } }).catch(() => {});
fetch(DIR + 'sprites-home/manifest.json').then(r => r.ok ? r.json() : null).then(j => {
  if (j && j.m) { HOMER = { m: j.m, s: new Set(j.s), f: new Set(j.f), sf: new Set(j.sf) }; syncAni(); }
}).catch(() => {});
try { localStorage.removeItem('pokebank.sprites'); } catch {} // round 6 "Sprite style" choice is gone: Box sprites starts at Pixel
const boxSprites3d = () => PREF.get('boxSprites', 'pixel') === '3d';
const motionOk = () => !matchMedia('(prefers-reduced-motion: reduce)').matches && !document.documentElement.classList.contains('calm');
const spKey = p => p.species + (p.form ? 'f' + p.form : '');
function homeUrlK(k, sh, fem) { // the still HOME render for species/form key, or ''
  if (!HOMER) return '';
  const st = HOMER.m[k]; if (!st) return '';
  if (sh && !HOMER.s.has(st)) return '';
  let d = sh ? 'shiny/' : '';
  if (fem && (sh ? HOMER.sf : HOMER.f).has(st)) d += 'female/';
  return `${DIR}sprites-home/${d}${st}.png`;
}
const aniKey = (k, sh) => k + (sh ? 's' : '');
/* a form with no animated sprite of its own (e.g. White-Striped Basculin, 550f2) uses its species' base sprite instead of the old one */
const hasAni = key => !!(ANI && ANI[key]) || !!(STILL && STILL.b[key]);
function baseKey(k, sh) {
  if (!/f\d/.test(k)) return k;
  const base = k.replace(/f\d+$/, '');
  return hasAni(aniKey(k, sh)) || !hasAni(aniKey(base, sh)) ? k : base;
}
function aniUrlK(k0, sh) { const key = aniKey(baseKey(k0, sh), sh); return ANI && ANI[key] ? `${DIR}sprites-ani/${key}.gif` : ''; }
function stillUrlK(k0, sh) { const key = aniKey(baseKey(k0, sh), sh); return STILL && STILL.b[key] ? `${DIR}sprites-ani-still/${key}.png` : ''; }
/* what an <img> should show right now. role 'hero' = big view, 'still' = grids and lists. kind: 'pxa' animated pixel GIF, 'pxs' frozen first frame, 'hr' HOME render, '' old sprite */
function pickSrc(role, k, sh, fem, spr, f) {
  f = f || {};
  const hero = role === 'hero';
  if (!hero && boxSprites3d() && !f.nohr) { const h = homeUrlK(k, sh, fem); if (h) return { src: h, kind: 'hr' }; }
  if (hero && motionOk() && !f.noani) { const a = aniUrlK(k, sh); if (a) return { src: a, kind: 'pxa' }; }
  if (!f.nostill) { const s = stillUrlK(k, sh); if (s) return { src: s, kind: 'pxs' }; }
  return { src: spr, kind: '' };
}
/* One image tag for a Pokémon anywhere. data-spr = old static sprite (last-resort fallback); data-k/sh/fem/role let syncAni() re-pick the image
   in place once the manifests have loaded, Calm mode changes or Box sprites is switched, so nothing has to be redrawn. */
function spriteImgTag(p, attrs = '', role = 'still') {
  const spr = sprite(p);
  if (!p || !p.species || p.isEgg || p.hack) return `<img src="${spr}" data-spr="${spr}" alt=""${attrs}>`;
  const k = spKey(p), sh = p.isShiny ? 1 : 0, fem = p.gender === 1 ? 1 : 0, pk = pickSrc(role, k, sh, fem, spr);
  return `<img${pk.kind ? ` class="${pk.kind}"` : ''} src="${pk.src}" data-spr="${spr}" data-k="${k}" data-sh="${sh}" data-fem="${fem}" data-role="${role}" alt=""${attrs}>`;
}
function syncImg(i) {
  const d = i.dataset, pk = pickSrc(d.role || 'still', d.k, +d.sh, +d.fem, d.spr, { noani: !!d.noani, nostill: !!d.nostill, nohr: !!d.nohr });
  if (i.getAttribute('src') === pk.src && (pk.kind === '' || i.classList.contains(pk.kind))) { if (pk.kind.startsWith('px')) pxFit(i); return; }
  i.classList.remove('ani', 'hr', 'pxa', 'pxs', 'sprfit', 'pxfit');
  if (pk.kind) i.classList.add(pk.kind);
  i.setAttribute('src', pk.src);
  if (pk.kind.startsWith('px')) { if (i.complete) pxFit(i); } else if (!pk.kind) fitSpriteImg(i);
}
function syncAni() { document.querySelectorAll('img[data-k]').forEach(syncImg); }
matchMedia('(prefers-reduced-motion: reduce)').addEventListener?.('change', syncAni);
/* Round 9: natural relative sizes. Every pixel sprite in a view uses the same scale (its own canvas pixels), so small Pokémon stay
   small next to big ones. The scale is a whole number when it fits (crisp), otherwise the largest that fits; it never goes above a gentle cap,
   and the whole canvas always stays inside its frame, so nothing is blown up or clipped. */
function pxFit(i) {
  if (!i.naturalWidth || !i.dataset.k) return;
  const b = STILL && STILL.b[aniKey(baseKey(i.dataset.k, +i.dataset.sh), +i.dataset.sh)];
  const cw = b ? b[0] : i.naturalWidth, ch = b ? b[1] : i.naturalHeight;
  const par = i.parentElement; if (!par) return;
  const fw = par.clientWidth, fh = par.clientHeight; if (!fw || !fh) return;
  const big = (i.dataset.role || 'still') === 'hero';
  const narrow = (window.innerWidth || 999) <= 700;
  const inList = !!i.closest('.ptable');
  let cap = big ? 2 : 1; // grids, lists and mini views never upscale past the sprite's own pixels; big views may use 2x
  const fit = Math.min(fw / cw, fh / ch); // whole canvas must fit inside the frame
  let s = Math.min(cap, fit);
  if (s >= 1) { const w = Math.floor(s + 1e-6); if (w >= 1) s = w; } // whole-number upscale (1x, 2x) for crisp pixels
  i.style.setProperty('--cw', cw); i.style.setProperty('--ch', ch);
  i.style.setProperty('--ps', +Math.max(s, 0.1).toFixed(3)); i.classList.remove('pxfit');
}
/* images already in the browser cache can finish before their load event is seen, so size any finished pixel sprite as soon as it is added */
new MutationObserver(ms => { for (const m of ms) for (const n of m.addedNodes) { if (n.nodeType !== 1) continue;
  const L = n.matches && n.matches('img.pxa, img.pxs') ? [n] : (n.querySelectorAll ? n.querySelectorAll('img.pxa, img.pxs') : []);
  L.forEach(i => { if (i.complete) pxFit(i); }); } }).observe(document.documentElement, { childList: true, subtree: true });
/* a frame can still have no size when its image finishes (hidden screen, table not laid out yet); re-check shortly after */
const pxFitSoon = () => { document.querySelectorAll('img.pxa, img.pxs').forEach(i => { if (i.complete && !i.style.getPropertyValue('--ps')) pxFit(i); }); };
[150, 600, 1500].forEach(t => setTimeout(pxFitSoon, t));
document.addEventListener('load', e => { const i = e.target; if (i && i.tagName === 'IMG' && (i.classList.contains('pxa') || i.classList.contains('pxs'))) [150, 600].forEach(t => setTimeout(() => { if (!i.style.getPropertyValue('--ps')) pxFit(i); }, t)); }, true);
if (window.ResizeObserver) { const pxRO = new ResizeObserver(es => es.forEach(en => en.target.querySelectorAll('img.pxa, img.pxs').forEach(i => { if (i.complete) pxFit(i); })));
  const pxWatch = () => document.querySelectorAll('#grid .slot, .mini .g div, .ptable td.c-spr, .ptable tbody td:first-child, .sum-hero2 .sum-spr, .pkc-art, .hm-feat-art, .hm-rb-grid span').forEach(el => { if (!el.dataset.pxw) { el.dataset.pxw = '1'; pxRO.observe(el); } });
  new MutationObserver(pxWatch).observe(document.documentElement, { childList: true, subtree: true }); pxWatch(); }
document.addEventListener('load', e => { const i = e.target; if (i && i.tagName === 'IMG' && (i.classList.contains('pxa') || i.classList.contains('pxs'))) pxFit(i); }, true);
let pxRz = 0;
addEventListener('resize', () => { clearTimeout(pxRz); pxRz = setTimeout(() => document.querySelectorAll('img.pxa, img.pxs').forEach(pxFit), 120); });
const heroImg = p => spriteImgTag(p, '', 'hero');
document.addEventListener('error', e => {
  const i = e.target; if (!i || i.tagName !== 'IMG' || !i.dataset.spr || i.getAttribute('src') === i.dataset.spr) return;
  if (i.classList.contains('pxa')) i.dataset.noani = '1'; else if (i.classList.contains('pxs')) i.dataset.nostill = '1'; else if (i.classList.contains('hr')) i.dataset.nohr = '1';
  if (i.dataset.k) syncImg(i); else { i.src = i.dataset.spr; fitSpriteImg(i); }
}, true);
function sumRefreshMoves() { const el = $('#sum-moves'); if (el && sumCur) el.innerHTML = sumMovesHtml(sumCur); $$('.pkc-mvs[data-pid]').forEach(h => { const q = pkms.find(x => x.id === h.dataset.pid); if (q) h.innerHTML = pkMovesHtml(q); }); }
let sumCur = null;
const NAT_STATS = [1, 2, 5, 3, 4]; // nature order Atk, Def, Spe, SpA, SpD -> index in [HP, Atk, Def, SpA, SpD, Spe]
const natEffect = n => { n = +n; const inc = NAT_STATS[Math.floor(n / 5) % 5], dec = NAT_STATS[n % 5]; return inc === dec ? null : { up: inc, down: dec }; };
const STAT_HUE = ['#e5484d', '#f08a24', '#e8b92a', '#3b9be8', '#4cbf6a', '#e0569f']; // HP Atk Def SpA SpD Spe
const STAT_FULL = ['HP', 'Attack', 'Defense', 'Sp. Atk', 'Sp. Def', 'Speed'];
const CHARS = [['Loves to eat', 'Takes plenty of siestas', 'Nods off a lot', 'Scatters things often', 'Likes to relax'],
  ['Proud of its power', 'Likes to thrash about', 'A little quick tempered', 'Likes to fight', 'Quick tempered'],
  ['Sturdy body', 'Capable of taking hits', 'Highly persistent', 'Good endurance', 'Good perseverance'],
  ['Highly curious', 'Mischievous', 'Thoroughly cunning', 'Often lost in thought', 'Very finicky'],
  ['Strong willed', 'Somewhat vain', 'Strongly defiant', 'Hates to lose', 'Somewhat stubborn'],
  ['Likes to run', 'Alert to sounds', 'Impetuous and silly', 'Somewhat of a clown', 'Quick to flee']];
function characteristic(p) { // highest IV decides it; a tie needs the encryption constant, which only equals the PID up to Gen 5
  const iv = p.iVs || []; if (iv.length < 6) return null;
  const mx = Math.max(...iv), ties = [0, 1, 2, 5, 3, 4].filter(i => iv[i] === mx); // game order HP Atk Def Spe SpA SpD
  let s;
  if (ties.length === 1) s = ties[0];
  else if ((+p.generation || 9) <= 5 && p.pid != null) { const order = [0, 1, 2, 5, 3, 4]; for (let k = 0; k < 6; k++) { const i = order[((p.pid >>> 0) % 6 + k) % 6]; if (iv[i] === mx) { s = i; break; } } }
  else return null;
  return CHARS[s][mx % 5];
}
function hexNat(stats, p, mini) {
  const cx = 130, cy = 118, R = 70, ef = natEffect(p.nature), col = ef ? STAT_HUE[ef.up] : '#1cc0b1';
  const max = Math.max(...stats, 20) * 1.18;
  const pt = (i, r) => { const a = -Math.PI / 2 + i * Math.PI / 3; return [cx + r * Math.cos(a), cy + r * Math.sin(a)]; };
  const ring = f => [0, 1, 2, 3, 4, 5].map(i => pt(i, R * f).map(n => n.toFixed(1)).join(',')).join(' ');
  let s = [.33, .66].map(f => `<polygon points="${ring(f)}" fill="none" stroke="#c4e3de"/>`).join('') + `<polygon points="${ring(1)}" fill="#ffffffaa" stroke="#b3d9d3"/>`;
  s += [0, 1, 2, 3, 4, 5].map(i => { const [x, y] = pt(i, R); return `<line x1="${cx}" y1="${cy}" x2="${x.toFixed(1)}" y2="${y.toFixed(1)}" stroke="#d3ebe7"/>`; }).join('');
  const pts = stats.map((v, i) => pt(i, R * Math.min(1, (v || 0) / max)));
  s += `<polygon points="${pts.map(q => q.map(n => n.toFixed(1)).join(',')).join(' ')}" fill="${col}" fill-opacity=".42" stroke="${col}" stroke-width="3" stroke-linejoin="round"/>`;
  s += pts.map((q, i) => `<circle cx="${q[0].toFixed(1)}" cy="${q[1].toFixed(1)}" r="${ef && i === ef.up ? 5 : 3.5}" fill="${ef && i === ef.up ? '#d6453d' : ef && i === ef.down ? '#3b7de0' : col}" stroke="#fff" stroke-width="1.5"/>`).join('');
  s += STAT.map((n, i) => { const [x, y] = pt(i, R + 24), c = ef && i === ef.up ? '#d6453d' : ef && i === ef.down ? '#3b7de0' : '#4d6b6f';
    return `<text x="${x.toFixed(1)}" y="${y.toFixed(1)}" text-anchor="middle" fill="${c}" font-weight="700"><tspan x="${x.toFixed(1)}" dy="-3" font-size="${mini ? 13 : 11}">${n}${ef && i === ef.up ? ' ▲' : ef && i === ef.down ? ' ▼' : ''}</tspan><tspan x="${x.toFixed(1)}" dy="${mini ? 17 : 15}" font-size="${mini ? 18 : 15}" font-weight="800">${stats[i] ?? ''}</tspan></text>`; }).join('');
  return `<svg class="hexn" viewBox="0 0 260 236" role="img" aria-label="Stats">${s}</svg>`;
}
const CAT_NAME = ['Physical', 'Special', 'Status'];
function mvPill(p, id, i, big) {
  const d = MOVEDATA && MOVEDATA[id], t = d ? d[0] : null, pp = ppText(p, i);
  const tip = (d ? `${nm('types', t)} · ${CAT_NAME[d[1]] || ''}${d[2] ? ' · Power ' + d[2] : ''}${d[3] ? ' · Acc ' + d[3] : ''}` : '') + (pp ? ` · PP ${pp}` : '');
  const right = pp ? `PP ${pp}` : d && d[2] ? d[2] : d && CAT_NAME[d[1]] === 'Status' ? 'Status' : '';
  return `<div class="mvp${big ? '' : ' sm'}" ${t != null ? `style="--mc:${TYPE_COLORS[t] || '#888'}"` : ''} title="${esc(tip)}"><i>${t != null && TYPE_FILES[t] ? `<img src="${TYPE_ICON}${TYPE_FILES[t]}.svg" alt="">` : ''}</i><b>${esc(nm('moves', id))}</b>${right ? `<small>${right}</small>` : ''}</div>`;
}
function sumMovesHtml(p) {
  const mv = (p.moves || []).map((id, i) => [id, i]).filter(x => x[0]);
  return mv.length ? mv.map(([id, i]) => mvPill(p, id, i, true)).join('') : '<p class="muted">No moves</p>';
}
function sumSiblings(p) {
  if (p.saveId || p.boxId == null) return [];
  return pkms.filter(x => !x.saveId && String(x.boxId) === String(p.boxId)).sort((a, b) => a.boxSlot - b.boxSlot);
}
function sumDate(s) { const d = s && new Date(s + (/T/.test(s) ? '' : 'T12:00:00')); return d && !isNaN(d) ? d.toLocaleDateString(undefined, { year: 'numeric', month: 'short', day: 'numeric' }) : (s || ''); }
function openSummary(p) {
  if (!p) return;
  sumCur = p;
  const file = base(p.filepath), m = makerInfo[file];
  const types = ptypes(p);
  const stats = p.stats || [], ivs = p.iVs || [], evs = p.eVs || [];
  const ball = BALLS[p.ball] || ('Ball #' + p.ball);
  const ballImg = BALL_SPR[p.ball] ? `<img src="${ITEM_SPR}${BALL_SPR[p.ball]}.png" alt="" class="ballimg"> ` : '';
  const ribbons = Object.entries(p.ribbons || {}).filter(([, v]) => v).map(([k]) => k);
  const marks = ribbons.filter(r => /Mark/.test(r)), rib = ribbons.filter(r => !/Mark/.test(r));
  const origin = ORIGIN(+p.version);
  const ivTotal = ivs.reduce((a, b) => a + (b || 0), 0), evTotal = evs.reduce((a, b) => a + (b || 0), 0);
  const ivBest = ivs.length ? Math.max(...ivs) : 0, bestStats = STAT.filter((s, i) => ivs[i] === ivBest).join(', ');
  const canRelease = !p.saveId && (p.isExternal ? !!m : p.canDelete !== false);
  const ef = natEffect(p.nature), natName = nm('natures', p.nature);
  const t0 = types[0] ?? 0, c0 = TYPE_COLORS[t0] || '#6aa', c1 = TYPE_COLORS[types[1] ?? t0] || c0;
  const sib = sumSiblings(p), si = sib.findIndex(x => x.id === p.id);
  const chr = characteristic(p);
  const loc = p.originMetLocation || (m && m.metLocation) || '', mdate = p.originMetDate || (m && m.metDate) || '';
  const memo = loc || mdate
    ? `${p.fatefulEncounter ? 'Had a fateful encounter in' : 'Met in'} <b>${esc(loc || 'an unknown place')}</b>${mdate ? ` on ${esc(sumDate(mdate))}` : ''}${p.originMetLevel ? ` at Lv. ${p.originMetLevel}` : ''}.`
    : 'The place where it was first met is unknown.';
  const trav = [...new Set((p.compatibleWithVersions || []).filter(v => GAMES[v] && v !== 34))].map(v => ({ v, n: GAMES[v] }));
  const src = srcTagOf(p);
  openSheet(`
   <div class="sum-in" style="--ty:${c0};--ty2:${c1}">
   <header class="sum-hero2">
    ${sib.length > 1 ? `<button class="sum-nav prev" id="sum-prev" aria-label="Previous Pokémon in this box" title="Previous (←)">‹</button><button class="sum-nav next" id="sum-next" aria-label="Next Pokémon in this box" title="Next (→)">›</button>` : ''}
    <div class="sum-stage"><span class="sum-spot"></span><span class="sum-spr">${heroImg(p)}</span>${p.isShiny && motionOk() ? '<i class="spk1" aria-hidden="true">✦</i>' : ''}</div>
    <div class="sh-main">
     <div class="sum-name">${esc(spName(p))} ${p.isShiny ? '<span class="star" title="Shiny">★</span>' : ''} ${p.isAlpha ? '<span class="badge">Alpha</span>' : ''}${p.canGigantamax ? '<span class="badge gx">G-Max</span>' : ''}</div>
     <div class="sum-sub">No. ${String(p.species).padStart(4, '0')} · Lv. ${p.level} ${genderSym(p.gender)}</div>
     <div class="sh-row">${types.map(typeChip).join('')}</div>
     <div class="sh-row"><span class="chipo">${ballImg}${esc(ball)}</span><span class="chipo">${originTile(p, 22)}${esc(originName(p))} ${origin && +p.version !== 34 ? `<span class="origin" title="Origin mark: ${esc(origin[1])}">${esc(origin[0])}</span>` : ''}</span></div>
     ${src ? `<div class="sh-src"><span class="srctag" title="Source game">${gameTile(src.game, 16)} ${esc(src.game)}</span> <span>${srcVerb(src)}${srcWhen(src) ? ' ' + esc(srcWhen(src)) : ''}</span></div>` : ''}
    </div>
   </header>
   <div class="sum-legalbar" id="sum-legal" data-id="${esc(p.id)}">${legalHtml(p)}</div>
   <nav class="sum-jump" aria-label="Sections"><button data-j="s-stats">Stats</button><button data-j="s-moves">Moves</button><button data-j="s-info">Info</button><button data-j="s-memo">Notes</button>${rib.length || marks.length ? '<button data-j="s-rib">Ribbons</button>' : ''}</nav>
   <div class="sum-grid">
    <div class="sc-r">
     <section id="s-stats"><h4>Stats</h4><div class="sum-card2">
       <div class="natline"><span class="np" style="--nc:${ef ? STAT_HUE[ef.up] : '#1cc0b1'}">${esc(natName)}</span>${ef ? `<span><b class="up">▲</b> ${STAT_FULL[ef.up]} &nbsp;<b class="dn">▼</b> ${STAT_FULL[ef.down]}</span>` : '<span class="muted">No stat change</span>'}</div>
       ${hexNat(stats, p)}
       <details class="sum-iv"><summary>IVs, EVs and judge</summary>
        <table class="ivtab"><tr><th></th>${STAT.map(s => `<th>${s}</th>`).join('')}<th>Total</th></tr>
         <tr><td>Base</td>${STAT.map((s, i) => `<td>${(p.baseStats || [])[i] ?? ''}</td>`).join('')}<td>${(p.baseStats || []).reduce((a, b) => a + b, 0)}</td></tr>
         <tr><td>IV</td>${STAT.map((s, i) => `<td class="${ivs[i] === 31 ? 'best' : ''}">${ivs[i] ?? ''}</td>`).join('')}<td>${ivTotal}</td></tr>
         <tr><td>EV</td>${STAT.map((s, i) => `<td>${evs[i] ?? ''}</td>`).join('')}<td>${evTotal}/510</td></tr></table>
        <p class="judge-total">${judgeTotal(ivTotal)}</p>
        <div class="judge">${STAT.map((s, i) => `<div><b>${s}</b><span class="jv j${ivs[i] >= 31 ? 5 : ivs[i] >= 30 ? 4 : ivs[i] >= 21 ? 3 : ivs[i] >= 11 ? 2 : ivs[i] >= 1 ? 1 : 0}">${judgeIv(ivs[i] ?? 0)}</span></div>`).join('')}</div>
        <p class="muted">Best stat: ${esc(bestStats)}. Judge wording follows Home / Sword &amp; Shield.</p></details>
     </div></section>
     <section id="s-moves"><h4>Moves</h4><div class="mvs" id="sum-moves">${sumMovesHtml(p)}</div></section>
    </div>
    <div class="sc-l">
     <section id="s-info"><h4>Info</h4><dl>
      <dt>Ability</dt><dd>${esc(nm('abilities', p.ability))}${p.isAbilityHidden ? ' <span class="muted">(Hidden)</span>' : ''}</dd>
      <dt>Held item</dt><dd>${p.heldItem ? esc(nm('items', p.heldItem)) : 'None'}</dd>
      <dt>OT / ID</dt><dd>${esc(p.originTrainerName)} / ${p.tid ?? ''}</dd>
      ${src ? `<dt>Source game</dt><dd>${esc(src.game)} · ${srcVerb(src)}${srcWhen(src) ? ' ' + esc(srcWhen(src)) : ''}${src.from ? ' from ' + esc(src.from) : ''}</dd>` : ''}
      ${src && (src.notes || []).length ? `<dt>Conversion notes</dt><dd>${src.notes.map(esc).join('<br>')}</dd>` : ''}
      <dt>Origin game</dt><dd>${originTile(p, 26)}${esc(originName(p))} ${src && src.hack ? `<span class="muted" title="PKHeX stores it as ${esc(gameName(p.version))}, which is what keeps it convertible">(ROM hack)</span>` : `<span class="muted">(Gen ${p.generation})</span>`}</dd>
      ${origin ? `<dt>Origin mark</dt><dd>${+p.version === 34 ? `${gameTile('Pokémon GO', 22)} ${esc(origin[1])}` : `<span class="origin">${esc(origin[0])}</span> ${esc(origin[1])}`}</dd>` : ''}
      <dt>Met</dt><dd>${esc(loc || '—')}${p.originMetLevel ? ' at Lv. ' + p.originMetLevel : ''}</dd>
      <dt>Met date</dt><dd>${esc(mdate || '—')}</dd>
      ${p.teraType ? `<dt>Tera type</dt><dd>${esc(nm('types', p.teraType - 1))}</dd>` : ''}
      <dt>Friendship</dt><dd>${p.friendship ?? '—'}</dd>
      <dt>Stored in</dt><dd>${p.saveId ? 'Game save' : p.isExternal ? 'Made / imported file' : 'PokéBank'}${boxOf(p) ? ' · ' + esc(boxOf(p).name) : ''}</dd>
     </dl></section>
     <section id="s-memo"><h4>Trainer memo</h4><div class="memo"><span>Nature: <b>${esc(natName)}</b></span><span>${memo}</span>${chr ? `<span class="chr">Characteristic: ${esc(chr)}</span>` : ''}</div></section>
     ${trav.length ? `<section id="s-trav"><h4>Games it can travel to</h4><div class="travel">${trav.map(t => `<span title="${esc(t.n)}">${gameTile(t.n, 34)}</span>`).join('')}</div></section>` : ''}
     ${markingCount(p) ? `<section id="s-mark">${markingsHtml(p)}</section>` : ''}
     ${rib.length || marks.length ? `<section id="s-rib"><h4>Ribbons &amp; marks</h4><div class="chips">${marks.concat(rib).map(r => `<span class="chip">${esc(prettyRibbon(r))}</span>`).join('')}</div></section>` : ''}
    </div>
   </div>
   <div class="sum-actions">
     ${exportLink(p)}
     ${canRelease ? `<button class="danger" id="sum-release">Release</button>` : ''}
   </div></div>`);
  $('#sheet').classList.add('sum-card');
  const body = $('#sheet-body');
  if ($('#sum-release')) $('#sum-release').onclick = () => releaseMany([p]);
  if ($('#sum-fix')) $('#sum-fix').onclick = () => makeLegal(p);
  body.querySelectorAll('.sum-jump button').forEach(b => b.onclick = () => { const t = body.querySelector('#' + b.dataset.j); if (t) t.scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth', block: 'start' }); });
  const go = d => { if (sib.length > 1) openSummary(sib[(si + d + sib.length) % sib.length]); };
  if ($('#sum-prev')) { $('#sum-prev').onclick = () => go(-1); $('#sum-next').onclick = () => go(1); }
  loadLegality(p);
  loadPP(p).then(() => { if (sumCur === p) sumRefreshMoves(); });
  const mbox = body.querySelector('#markings');
  if (mbox && mbox.dataset.edit === '1') {
    const colored = (+p.generation || 0) >= 7;
    mbox.querySelectorAll('.mark').forEach(btn => btn.onclick = async () => {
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
document.addEventListener('keydown', e => {
  const sh = $('#sheet');
  if (sh.hidden || !sh.classList.contains('sum-card') || e.target.closest('input,textarea,select')) return;
  if (e.key === 'Escape') { closeSheet(); return; }
  if ((e.key === 'ArrowLeft' || e.key === 'ArrowRight') && $('#sum-prev')) $(e.key === 'ArrowLeft' ? '#sum-prev' : '#sum-next').click();
});
function openSheet(html) { $('#sheet').classList.remove('sum-card'); $('#sheet-body').innerHTML = html; $('#sheet').hidden = false; $('#sheet').classList.add('open'); $('#sheet').setAttribute('aria-hidden', 'false'); $('#sheet-bg').hidden = false; $('#sheet').scrollTop = 0; }
function closeSheet() { sumCur = null; $('#sheet').hidden = true; $('#sheet').classList.remove('open', 'sum-card'); $('#sheet').setAttribute('aria-hidden', 'true'); $('#sheet-bg').hidden = true; }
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
    boxes: sv.boxes.map(b => ({ id: String(b.id), name: b.name, slotCount: b.slotCount })).sort((a, b) => (Number(a.id) === -1 ? -1 : 0) - (Number(b.id) === -1 ? -1 : 0)), list, flagCount: sv.mons.filter(m => m.flags.length).length };
  return { id, count: list.length, blocked: list.filter(p => p.blocked).length };
}
async function importSaves(files) {
  const official = [];
  for (const f of files) {
    const bytes = new Uint8Array(await f.arrayBuffer());
    if (Unbound.isUnbound(bytes)) {
      try {
        const r = await openHackSave(f, bytes);
        trSave = r.id; trMode = 'copy'; trGameFor = null; trReset(); svIdx = 0; touchRecent(r.id); rememberHack(r.id, f.name, bytes);
        show('transfer');
        toast(`Opened ${hackSaves[r.id].trainerName}'s ${hackSaves[r.id].gameLabel} save. Remembered on this device only; it is never uploaded.`, 5000);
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
    trMode = 'copy'; trGameFor = null; trReset(); svIdx = 0; if (trSave) touchRecent(trSave);
    show('transfer');
    toast(nid ? 'Save loaded. Select the Pokémon you want, then tap Copy.' : 'That save is already loaded in PokéBank (same trainer and game), so I opened the loaded one.', 5000);
  } catch (err) { toast('Could not load that save: ' + err.message, 7000); }
}
$('#import-file').onchange = async e => {
  const files = [...e.target.files]; e.target.value = '';
  if (!files.length) return;
  const saveFiles = files.filter(isSaveFile), pkFiles = files.filter(f => !isSaveFile(f));
  if (saveFiles.length) { toast('Saves open on the Transfer tab. Opening there…', 3000); await importSaves(saveFiles); }
  if (!pkFiles.length) return;
  await importPkFiles(pkFiles, homeBoxes()[boxIdx]);
};
async function importPkFiles(pkFiles, box) {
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
}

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
    <div class="card"><h4>By game of origin</h4>${bars(count(hp, originKey), k => esc(originLabel(k)))}</div>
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
/* ---------- game icons ----------
   Real box art / hack logos live on the server only (gameicons/, listed in gameicons/manifest.json, never in git). Until a
   file loads, or if the folder is missing, a generated tile is drawn instead (colour + initials), so nothing is ever blank. */
const gkey = n => String(n || '').toLowerCase().replace(/\(vc\)|pok[eé]mon|version|^src:/g, '').replace(/[^a-z0-9]/g, '');
const GCOL = { red: '#d9402f', green: '#3fa75a', blue: '#2f6fd9', yellow: '#f0c02e', gold: '#d8a630', silver: '#aab4c2', crystal: '#62c4e4', ruby: '#c42a3a', sapphire: '#2a62c4', emerald: '#2fa65a', firered: '#e4572e', leafgreen: '#4cae4f', diamond: '#8fb4ec', pearl: '#e6a9c7', platinum: '#8a8f99', heartgold: '#e0b030', soulsilver: '#aab4c2', black: '#333a42', white: '#c9d3d8', black2: '#2c3a52', white2: '#cfd8e0', x: '#2f6fd9', y: '#d9402f', omegaruby: '#c42a3a', alphasapphire: '#2a62c4', sun: '#f08a24', moon: '#5a54b8', ultrasun: '#e8742a', ultramoon: '#4a4fa8', sword: '#2f8fd9', shield: '#d9344f', unbound: '#5b3fa8', go: '#2f8fd9' };
let gameIcons = null; // gkey -> file
function gameTile(name, h = 28) {
  const k = gkey(name), f = gameIcons && (gameIcons[k] || gameIcons[gkey(String(name).split('/')[0])]);
  const col = GCOL[k] || `hsl(${[...k].reduce((a, c) => (a * 31 + c.charCodeAt(0)) % 360, 7)} 55% 48%)`;
  const ini = String(name).replace(/^Pok[eé]mon\s+/i, '').replace(/^src:/, '').split(/[\s:/,]+/).filter(Boolean).map(w => w[0]).join('').slice(0, 3).toUpperCase();
  return `<span class="gtile" data-g="${esc(name)}" style="--gh:${h}px">${f ? `<img src="gameicons/${esc(f)}" alt="" loading="lazy">` : `<span class="gen" style="background:${col}">${esc(ini)}</span>`}</span>`;
}
async function loadGameIcons() {
  try {
    const r = await fetch('gameicons/manifest.json', { cache: 'no-cache' });
    if (!r.ok || !/json/.test(r.headers.get('content-type') || '')) return;
    const m = await r.json(), map = {};
    (m.icons || []).filter(i => i.kind !== 'logo').forEach(i => { map[gkey(i.name)] = i.file; });
    if (!Object.keys(map).length) return;
    gameIcons = map;
    document.querySelectorAll('.gtile[data-g]').forEach(t => { t.outerHTML = gameTile(t.dataset.g, parseFloat(t.style.getPropertyValue('--gh')) || 28); });
    ['#tr-gicon'].forEach(q => { const g = $(q); if (g) g._k = null; });
  } catch {}
}
loadGameIcons();

/* Where a Pokémon is "from". ROM hack imports are stored as a real game's data (Unbound mons look like FireRed to PKHeX), so the
   hack's own name is what people see; p.version itself is never changed. */
const fullGame = g => /^Pok[eé]mon/.test(g) ? g : 'Pokémon ' + g;
const originName = p => { const t = srcTagOf(p); return t && t.hack ? fullGame(t.game) : gameName(p.version); };
const originKey = p => { const t = srcTagOf(p); return t && t.hack ? 'src:' + t.game : String(p.version); };
const originTile = (p, h) => { const t = srcTagOf(p); return gameTile(t && t.hack ? t.game : gameName(p.version), h) + ' '; };
const originLabel = k => String(k).startsWith('src:') ? fullGame(String(k).slice(4)) : gameName(+k);
const srcWhen = t => t.at ? new Date(t.at).toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' }) : '';
const srcVerb = t => t.mode === 'transfer' ? 'Transferred' : 'Copied';

/* ---------- transfer ---------- */
function saveBoxes(list) {
  const ids = [...new Set(list.map(p => p.boxId))].sort((a, b) => (a === -1 ? -1 : 0) - (b === -1 ? -1 : 0) || (a < 0) - (b < 0) || a - b);
  return ids.map(id => ({ id: String(id), name: id === -1 ? 'Party' : id < 0 ? 'Special ' + id : 'Box ' + (id + 1), slotCount: id === -1 ? 6 : 30 }));
}
function srcGameName() { return trGame === OTHER_GAME ? trGameOther.trim() : trGame; }
const trSaveObj = () => saves[trSave] || hackSaves[trSave] || null;
const trList = () => hackSaves[trSave] ? hackSaves[trSave].list : (savePkms[trSave] || []);
const trBoxList = () => hackSaves[trSave] ? hackSaves[trSave].boxes : saveBoxes(trList());
const saveLabel = s => s.hack ? s.gameLabel : gameName(s.displayedVersion ?? s.version);
// PKVault ships a bundled Emerald save ("RoC"). It is labelled as a sample so it isn't mistaken for the user's own.
const isSampleSave = s => !!s && /pokemon-emerald-sample\.sav$/i.test(s.path || '');

/* ---- remembered saves ----
   Official saves already live in PKVault, so they are listed again after a reload. ROM-hack saves must never go to
   PKVault, so their bytes are kept in this browser only (IndexedDB) and read again on the next visit. */
const RECENT_KEY = 'pb.recentSaves';
const recentMap = () => { try { return JSON.parse(localStorage.getItem(RECENT_KEY) || '{}'); } catch { return {}; } };
const touchRecent = id => { try { const m = recentMap(); m[id] = Date.now(); localStorage.setItem(RECENT_KEY, JSON.stringify(m)); } catch {} };
const forgetRecent = id => { try { const m = recentMap(); delete m[id]; localStorage.setItem(RECENT_KEY, JSON.stringify(m)); } catch {} };
function idbRun(mode, fn) {
  return new Promise((res, rej) => {
    const o = indexedDB.open('pokebank', 1);
    o.onupgradeneeded = () => o.result.createObjectStore('hacksaves');
    o.onerror = () => rej(o.error);
    o.onsuccess = () => {
      const tx = o.result.transaction('hacksaves', mode); let rq;
      try { rq = fn(tx.objectStore('hacksaves')); } catch (e) { return rej(e); }
      tx.oncomplete = () => { o.result.close(); res(rq && rq.result); };
      tx.onerror = tx.onabort = () => rej(tx.error);
    };
  });
}
const rememberHack = (id, name, bytes) => idbRun('readwrite', s => s.put({ id, name, bytes: bytes.slice().buffer, at: Date.now() }, id))
  .catch(() => toast("This browser can't remember saves, so you'll need to open this one again next time", 6000));
const forgetHack = id => idbRun('readwrite', s => s.delete(id)).catch(() => {});
async function restoreHackSaves() {
  let rows = [];
  try { rows = (await idbRun('readonly', s => s.getAll())) || []; } catch { return; }
  if (!rows.length) return;
  await loadNames();
  for (const r of rows) { try { await openHackSave({ name: r.name }, new Uint8Array(r.bytes)); } catch (e) { console.warn('could not restore a remembered save', e); } }
  const m = recentMap(), ids = [...Object.keys(saves), ...Object.keys(hackSaves)].sort((a, b) => (m[b] || 0) - (m[a] || 0));
  if (ids.length && (m[ids[0]] || 0) > (m[trSave] || 0)) trSave = ids[0];
  if (!$('#scr-transfer').hidden) renderTransfer();
}

/* ---- selection / what can be brought over ---- */
let trSel = new Set(), trFocus = null, trCtx = { anchor: null, range: false }, trChange = false, trBusy = '';
function trReset() { trSel.clear(); trFocus = null; trCtx.anchor = null; trCtx.range = false; trChange = false; }
function trWhyNot(p) { // why this Pokémon in the game save can't be brought over right now ('' = it can)
  if (!p) return 'Not found';
  if (p.blocked) return p.blocked;
  const copy = trMode === 'copy';
  if (p.hack) return copy ? '' : 'ROM hack saves are Copy only';
  if (copy ? p.canMoveAttachedToMain === false : p.canMoveToMain === false) return `${spName(p)} can't be ${copy ? 'copied' : 'moved'} out of this save (egg or shadow Pokémon)`;
  return '';
}
const trBoxId = () => { const sb = trBoxList(); return sb[svIdx] ? sb[svIdx].id : null; };
const trOrder = () => inBox(trList(), trBoxId()).sort((a, b) => a.boxSlot - b.boxSlot).map(p => p.id);
const trSelList = () => { const l = trList(); return [...trSel].map(id => l.find(p => p.id === id)).filter(Boolean).sort((a, b) => a.boxId - b.boxId || a.boxSlot - b.boxSlot); };
function trPrune() { const l = trList(); [...trSel].forEach(id => { const p = l.find(q => q.id === id); if (!p || trWhyNot(p)) trSel.delete(id); }); if (trFocus && trFocus.src === 'save' && !l.find(q => q.id === trFocus.id)) trFocus = null; }
/* where the next n Pokémon will land: free slots from the chosen PokéBank box onward, spilling into the following boxes */
function trPlan(n) {
  const hb = homeBoxes(), slots = [];
  for (let bi = bkIdx; bi < hb.length && slots.length < n; bi++) {
    const b = hb[bi], used = new Set(inBox(pkms, b.id).map(p => p.boxSlot));
    for (let s = 0; s < (b.slotCount || 30) && slots.length < n; s++) if (!used.has(s)) slots.push({ box: b, bi, slot: s });
  }
  return { slots, short: n - slots.length };
}
const trFocusP = () => trFocus ? (trFocus.src === 'save' ? trList() : pkms).find(p => p.id === trFocus.id) || null : null;

/* ---- detection banner, Copy/Move, source tag ---- */
function trDetect() {
  const s = trSaveObj(); if (!s) return null;
  const game = s.hack ? s.tagName : gameName(s.displayedVersion ?? s.version);
  const label = s.hack ? s.gameLabel : game;
  return { s, hack: !!s.hack, game, label: /^Pok[eé]mon/.test(label) ? label : 'Pokémon ' + label, known: SOURCE_GAMES.includes(game) || HACK_GAMES.includes(game), sample: isSampleSave(s) };
}
/* The slim Transfer row: chip (open save), ⓘ details, 📂 open, 📄 import. The recent-saves list and the details are popovers that
   overlay the page, so opening them never moves the box panels. */
let selPop2 = '', trInfoFor = null;
function setTrChip(det, html) {
  const c = $('#tr-chiptxt'); if (c._h !== html) { c.innerHTML = html; c._h = html; }
  const g = $('#tr-gicon'), key = det ? (det.hack ? 'src:' + det.game : det.game) : '';
  if (g._k !== key) { g._k = key; g.innerHTML = det ? gameTile(det.hack ? det.game : det.game, 30) : ''; }
  $('#tr-info').disabled = !det;
  $('#tr-chip').classList.toggle('warn', !!det && !det.known);
}
function applyTrPop() {
  $('#tr-recent').hidden = selPop2 !== 'recent'; $('#tr-infopop').hidden = selPop2 !== 'info';
  $('#tr-chip').setAttribute('aria-expanded', selPop2 === 'recent'); $('#tr-info').setAttribute('aria-expanded', selPop2 === 'info');
}
function renderTrOptions(det) {
  const s = det && det.s;
  if (s && s.hack) trMode = 'copy'; // hack saves are read-only: Copy only
  if (trGameFor !== trSave) { // a new save: take its game from detection
    trGameFor = trSave;
    const g = det ? det.game : '';
    trGame = det && det.known ? g : OTHER_GAME; trGameOther = det && det.known ? '' : (g && !/^Game \d+$/.test(g) ? g : '');
  }
  const gs = $('#tr-game');
  if (!gs.options.length) gs.innerHTML = SOURCE_GAMES.map(g => `<option value="${esc(g)}">${esc(g)}</option>`).join('')
    + `<optgroup label="ROM hacks">${HACK_GAMES.map(g => `<option value="${esc(g)}">${esc(g)}</option>`).join('')}</optgroup>`
    + `<option value="${esc(OTHER_GAME)}">Other (type a name)…</option>`;
  gs.value = trGame;
  const oi = $('#tr-game-other'); oi.hidden = trGame !== OTHER_GAME; if (oi.value !== trGameOther) oi.value = trGameOther;
  $('#tr-src').hidden = !(det && (trChange || !det.known || (trGame === OTHER_GAME && !srcGameName())));
  $$('#tr-mode button').forEach(b => { b.classList.toggle('on', b.dataset.mode === trMode); b.disabled = !!(s && s.hack) && b.dataset.mode === 'transfer'; });
  $('#tr-mode').title = s && s.hack ? "Copy only: your save won't be touched" : trMode === 'copy' ? "Copy: the original stays in the save, which isn't touched" : "Move: takes it out of the save and puts it in PokéBank";
  $('#tr-explain').innerHTML = s && s.hack ? "<b>Copy only</b>, your save won't be touched."
    : trMode === 'copy' ? "<b>Copy</b> leaves the original where it is. Your save isn't touched."
    : "<b>Move</b> takes it out of the save and puts it in PokéBank. Only PokéBank's copy of the save changes.";
  const d = $('#tr-detect');
  if (!det) { d.className = 'tr-detect empty'; d.innerHTML = 'No game save open yet. Use 📂 to open one, or ▾ for a recent save.'; setTrChip(null, 'No game save open'); return; }
  const list = trList(), blocked = list.filter(p => p.blocked).length;
  d.className = 'tr-detect' + (det.known ? '' : ' unsure');
  const tag = srcGameName();
  const main = det.known
    ? `<span class="td-ok">✓</span><span><b>${esc(det.label)}</b> detected · ${esc(det.sample ? 'Sample save' : det.s.trainerName)} · ${list.length} Pokémon</span>`
    : `<span class="td-ok warn">?</span><span><b>Couldn't tell which game this is</b> · ${esc(det.s.trainerName)} · ${list.length} Pokémon. Pick it below.</span>`;
  const extra = det.hack ? [blocked ? `${blocked} can't be copied yet (eggs).` : '', det.s.flagCount ? `${det.s.flagCount} have details with no standard equivalent. See Conversion notes on their card.` : ''].filter(Boolean).join(' ') : '';
  setTrChip(det, det.known ? `<b>${esc(det.label.replace(/^Pok[eé]mon /, ''))}</b> · ${esc(det.sample ? 'Sample' : det.s.trainerName)} · ${list.length}` : `<b>Which game?</b> · ${esc(det.s.trainerName)} · ${list.length}`);
  if (trInfoFor !== trSave) { trInfoFor = trSave; selPop2 = !det.known ? 'info' : ''; applyTrPop(); } // an unrecognised save opens the details so the game can be picked
  d.innerHTML = `<div class="td-main">${main}</div>${extra ? `<div class="td-extra">${esc(extra)}</div>` : ''}
    <div class="td-tag">Copies are tagged ${tag ? `<span class="srctag">★ ${esc(tag)}</span>` : '<b>(pick a game)</b>'} <button class="linkbtn" id="tr-change">${$('#tr-src').hidden ? 'Change' : 'Done'}</button></div>`;
}
$$('#tr-mode button').forEach(b => b.onclick = () => { if (b.disabled) return; trMode = b.dataset.mode; trPrune(); renderTransfer(); });
$('#tr-game').onchange = e => { trGame = e.target.value; renderTransfer(); if (trGame === OTHER_GAME) $('#tr-game-other').focus(); };
$('#tr-game-other').oninput = e => { trGameOther = e.target.value; renderTrSel(); };
$('#tr-chip').onclick = () => { selPop2 = selPop2 === 'recent' ? '' : 'recent'; applyTrPop(); };
$('#tr-info').onclick = () => { selPop2 = selPop2 === 'info' ? '' : 'info'; applyTrPop(); };
document.addEventListener('click', e => { if (selPop2 && !e.target.closest('.tr-barwrap')) { selPop2 = ''; applyTrPop(); } });
$('#tr-detect').onclick = e => { if (e.target.closest('#tr-change')) { trChange = $('#tr-src').hidden; renderTransfer(); } };

/* ---- recent saves ---- */
function renderRecent() {
  const m = recentMap(), all = [...Object.values(saves), ...Object.values(hackSaves)].sort((a, b) => (m[b.id] || 0) - (m[a.id] || 0));
  const html = all.map(s => `<span class="rchip${s.id === trSave ? ' on' : ''}" data-id="${esc(s.id)}"><button class="rc-b">${gameTile(s.hack ? s.tagName : gameName(s.displayedVersion ?? s.version), 30)}<span class="rc-t"><b>${isSampleSave(s) ? 'Sample save' : esc(s.trainerName || 'Save')}</b><small>${esc(saveLabel(s))}${s.hack ? ' · ROM hack' : ''}</small></span></button>${s.hack ? '<span class="rc-x" role="button" title="Forget this save on this device" aria-label="Forget this save">×</span>' : ''}</span>`).join('');
  const l = $('#tr-recent-list'); if (l._html !== html) { l.innerHTML = html; l._html = html; }
}
$('#tr-recent-list').onclick = e => {
  const chip = e.target.closest('.rchip'); if (!chip) return;
  const id = chip.dataset.id;
  if (e.target.closest('.rc-x')) {
    if (!confirm("Forget this save on this device? Your original file isn't touched.")) return;
    delete hackSaves[id]; forgetHack(id); forgetRecent(id);
    if (trSave === id) { trSave = Object.keys(saves)[0] || Object.keys(hackSaves)[0] || null; svIdx = 0; trReset(); }
    return renderTransfer();
  }
  trSave = id; svIdx = 0; trReset(); touchRecent(id); selPop2 = ''; applyTrPop(); renderTransfer();
};

/* ---- drawing ---- */
function renderTransfer() {
  const det = trDetect();
  renderTrOptions(det);
  renderRecent();
  trPrune();
  const list = trList(), sb = trBoxList();
  if (svIdx >= sb.length) svIdx = 0;
  const svBox = sb[svIdx];
  // the game's party is shown first and labelled "Your team" with a badge, so it isn't mistaken for a PC box named Party
  const isTeam = !!svBox && Number(svBox.id) === -1, svEl = $('#sv-boxname');
  const svTxt = svBox ? `${isTeam ? '<span class="team-badge" aria-hidden="true">★</span>Your team' : esc(svBox.name)} · ${inBox(list, svBox.id).length}` : '—';
  if (svEl._h !== svTxt) { svEl.innerHTML = svTxt; svEl._h = svTxt; }
  svEl.classList.toggle('team', isTeam); svEl.title = isTeam ? 'Your team: the Pokémon you carry with you in the game (not a PC box)' : '';
  // patch only the slots that changed (a tap only moves the highlight / check), so sprites never flash
  const fid = src => trFocus && trFocus.src === src ? trFocus.id : null;
  const svHtml = gridHtml(list, svBox, { src: 'save', selSet: trSel, focusId: fid('save'), info: true, dimFn: p => !!trWhyNot(p) });
  if (!patchSlots($('#sv-grid'), svHtml)) $('#sv-grid').innerHTML = svHtml;
  const hb = homeBoxes();
  if (bkIdx >= hb.length) bkIdx = 0;
  const bkBox = hb[bkIdx];
  $('#bk-boxname').textContent = bkBox ? `${bkBox.name} · ${inBox(pkms, bkBox.id).length}` : '—';
  const bkHtml = gridHtml(pkms, bkBox, { src: 'bank', focusId: fid('bank'), info: true });
  if (!patchSlots($('#bk-grid'), bkHtml)) $('#bk-grid').innerHTML = bkHtml;
  const wall = wallOf(bkBox); if ($('#bk-grid').parentElement.style.background !== wall) $('#bk-grid').parentElement.style.background = wall;
  renderTrSel();
}
const trSelBtnLabel = id => trSel.has(id) ? '✓ Selected · tap to remove' : 'Select';
function trActions(p, src) {
  const acts = [];
  if (src === 'save') {
    if (!trWhyNot(p)) acts.push({ id: 'sel', cls: trSel.has(p.id) ? 'on' : '', label: trSelBtnLabel(p.id), fn: b => { pkSelTap(trSel, trCtx, p.id, [], null); renderTransfer(); if (b && b.isConnected) { b.textContent = trSelBtnLabel(p.id); b.classList.toggle('on', trSel.has(p.id)); } } });
  } else if (trMode === 'transfer' && !hackSaves[trSave]) {
    const sb = trBoxList(), box = sb[svIdx];
    if (box && Number(box.id) >= 0) acts.push({ id: 'back', label: `◀ Put back in the game's ${box.name}`, fn: () => { closeSheet(); trPutBack(p); } });
  }
  return acts;
}
function renderTrSel() {
  const list = trList(), sel = trSelList(), n = sel.length, copy = trMode === 'copy';
  const hb = homeBoxes(), bkBox = hb[bkIdx];
  setSelLabel($('#tr-count'), trCtx.range ? 'Tap the last one' : n ? `${n} selected` : 'Nothing selected yet', n > 0 && !trCtx.range);
  const pickable = trOrder().filter(id => !trWhyNot(list.find(p => p.id === id)));
  const allOn = pickable.length > 0 && pickable.every(id => trSel.has(id));
  const all = $('#tr-all'); all.textContent = allOn ? 'None' : 'All'; all.title = allOn ? 'Unselect this box' : 'Select every Pokémon in this box'; all.disabled = !pickable.length;
  $('#tr-range').classList.toggle('on', trCtx.range);
  const fp = trFocusP(); $('#tr-details').disabled = !fp;
  pkTray($('#tr-tray'), sel);
  if (!n) selPop.tr = '';
  applySelPop('tr');
  const plan = trPlan(n), warn = $('#tr-warn');
  let w = '', cls = '';
  if (!bkBox) { w = 'No PokéBank box to put them in.'; cls = 'bad'; }
  else if (plan.short > 0) { w = `Not enough room: ${n} need slots, but only ${plan.slots.length} are free from ${bkBox.name} onward. Pick fewer, or free up some space.`; cls = 'bad'; }
  else if (n && plan.slots.some(s => s.bi !== bkIdx)) {
    const per = []; plan.slots.forEach(s => { const e = per.find(x => x.b === s.box); e ? e.n++ : per.push({ b: s.box, n: 1 }); });
    w = `${bkBox.name} doesn't have room for all ${n}: ` + per.map(x => `${x.n} in ${x.b.name}`).join(', ') + '.'; cls = 'note';
  }
  if (n && !srcGameName()) { w = 'Pick the source game first (tap Change above).'; cls = 'bad'; }
  warn.hidden = !w; warn.className = 'tr-warn ' + cls; if (warn.textContent !== w) warn.textContent = w;
  const go = $('#tr-go');
  go.classList.toggle('move', !copy);
  go.disabled = !!trBusy || !n || plan.short > 0 || !srcGameName() || !bkBox;
  go.textContent = trBusy || (n ? `${copy ? 'Copy' : 'Move'} ${n} to ${bkBox ? bkBox.name : 'PokéBank'}` : `Pick Pokémon to ${copy ? 'copy' : 'move'}`);
  const p = fp;
  pkPanel($('#tr-panel'), p, { actions: p ? trActions(p, trFocus.src) : [], empty: 'Click a Pokémon to see it here.<br><small>Hover for a bigger picture.</small>' });
  if (p && $('#pk-sheet') && !$('#sheet').hidden) pkPanel($('#pk-sheet'), p, { actions: trActions(p, trFocus.src) });
}
function trOpenSheet() { const p = trFocusP(); if (p) pkSheet(p, trActions(p, trFocus.src)); }

/* ---- taps: tap selects (game side) / previews (PokéBank side); ⓘ and long-press open the details sheet ---- */
const trLong = { t: null, x: 0, y: 0, suppress: false };
function trTap(e, src) {
  if (trLong.suppress) return;
  const el = e.target.closest('.slot[data-id]'); if (!el) return;
  const p = (src === 'save' ? trList() : pkms).find(q => q.id === el.dataset.id); if (!p) return;
  const wasFocus = trFocus && trFocus.id === p.id && trFocus.src === src;
  if (e.target.closest('.ib') && wasFocus) { trOpenSheet(); return; }
  trFocus = { id: p.id, src };
  if (src === 'save') {
    const why = trWhyNot(p);
    if (why) toast(why, 4500);
    else pkSelTap(trSel, trCtx, p.id, trOrder(), e, id => !trWhyNot(trList().find(q => q.id === id)));
  }
  renderTransfer();
}
$('#sv-grid').onclick = e => trTap(e, 'save');
$('#bk-grid').onclick = e => trTap(e, 'bank');
[['#sv-grid', 'save'], ['#bk-grid', 'bank']].forEach(([sel, src]) => {
  const g = $(sel), stop = () => { clearTimeout(trLong.t); trLong.t = null; };
  g.addEventListener('pointerdown', e => {
    if (e.pointerType === 'mouse') return;
    const el = e.target.closest('.slot[data-id]'); if (!el) return;
    trLong.x = e.clientX; trLong.y = e.clientY; clearTimeout(trLong.t);
    trLong.t = setTimeout(() => {
      trLong.t = null; trLong.suppress = true;
      const p = (src === 'save' ? trList() : pkms).find(q => q.id === el.dataset.id); if (!p) return;
      trFocus = { id: p.id, src }; renderTransfer(); trOpenSheet();
      if (navigator.vibrate) try { navigator.vibrate(12); } catch {}
    }, 450);
  }, { passive: true });
  g.addEventListener('pointermove', e => { if (trLong.t && Math.hypot(e.clientX - trLong.x, e.clientY - trLong.y) > 10) stop(); }, { passive: true });
  g.addEventListener('pointerup', () => { stop(); if (trLong.suppress) setTimeout(() => trLong.suppress = false, 350); }, { passive: true });
  g.addEventListener('pointercancel', stop, { passive: true });
  g.addEventListener('contextmenu', e => e.preventDefault());
});
$('#tr-all').onclick = () => {
  const list = trList(), ids = trOrder().filter(id => !trWhyNot(list.find(p => p.id === id)));
  const allOn = ids.every(id => trSel.has(id));
  ids.forEach(id => allOn ? trSel.delete(id) : trSel.add(id));
  renderTransfer();
};
$('#tr-range').onclick = () => { trCtx.range = !trCtx.range; renderTrSel(); };
$('#tr-details').onclick = () => trOpenSheet();
$('#tr-count').onclick = () => { if (trSelList().length) toggleSelPop('tr', 'tray'); };
$('#tr-tray').onclick = e => {
  const c = e.target.closest('.chip2'); if (!c) return;
  if (e.target.closest('.cx')) trSel.delete(c.dataset.id); else trFocus = { id: c.dataset.id, src: 'save' };
  renderTransfer();
};
const step = (i, n, d) => n ? (i + d + n) % n : 0;
$('#sv-prev').onclick = () => { svIdx = step(svIdx, trBoxList().length, -1); renderTransfer(); };
$('#sv-next').onclick = () => { svIdx = step(svIdx, trBoxList().length, 1); renderTransfer(); };
$('#bk-prev').onclick = () => { bkIdx = step(bkIdx, homeBoxes().length, -1); renderTransfer(); };
$('#bk-next').onclick = () => { bkIdx = step(bkIdx, homeBoxes().length, 1); renderTransfer(); };
$('#bk-boxname').onclick = () => pickBox('Put them in which PokéBank box?', box => { bkIdx = Math.max(0, homeBoxes().findIndex(b => b.id === box.id)); renderTransfer(); });
$('#tr-refresh').onclick = async () => { await load(); renderTransfer(); };
// open a game save (official, or a ROM hack like Pokémon Unbound), or import a single Pokémon file
$('#tr-open').onclick = () => $('#tr-open-file').click();
$('#tr-open-file').onchange = async e => { const files = [...e.target.files]; e.target.value = ''; if (files.length) await importSaves(files); };
$('#tr-open-pk').onclick = () => $('#tr-pk-file').click();
$('#tr-pk-file').onchange = async e => {
  const files = [...e.target.files]; e.target.value = ''; if (!files.length) return;
  const saveFiles = files.filter(isSaveFile), pkFiles = files.filter(f => !isSaveFile(f));
  if (saveFiles.length) await importSaves(saveFiles);
  if (pkFiles.length) { await importPkFiles(pkFiles, homeBoxes()[bkIdx]); renderTransfer(); }
};

function freeSlot(list, boxId, count) { const used = new Set(inBox(list, boxId).map(p => p.boxSlot)); for (let i = 0; i < count; i++) if (!used.has(i)) return i; return -1; }
async function movePkm(p, sourceSaveId, targetSaveId, targetBoxId, slot) {
  await api('api/vault/storage/move/pkm', J('PUT', { pkmIds: [p.id], sourceSaveId, targetSaveId, targetBoxId: String(targetBoxId), targetBoxSlots: [slot], attached: false }));
  await commit();
}
/* Bring Pokémon from a game save into PokéBank, filling the next empty slots from the chosen box and spilling into the
   following boxes. Copy = clone each one, then detach the clone from the save (nothing is ever written to or synced with
   the save). Move = the normal PKVault move. Either way every new PokéBank Pokémon is tagged with the source game. */
// same Pokémon: PKVault's idBase (PID + IVs, so an evolved one still counts), else species + PID + trainer IDs
const samePkm = (q, p) => !q.isExternal && (q.idBase && p.idBase ? q.idBase === p.idBase : q.species === p.species && q.pid === p.pid && q.tid === p.tid && q.sid === p.sid);
async function bringToBank(list, copy) {
  const game = srcGameName();
  if (!game) return toast('Pick or type the source game first');
  if (!list.length) return;
  const plan = trPlan(list.length);
  if (plan.short > 0) return toast(`Not enough free slots from ${plan.slots.length ? plan.slots[0].box.name : 'that box'} onward`, 5000);
  const why = list.map(trWhyNot).find(Boolean);
  if (why) return toast(why, 5000);
  const dups = list.filter(p => pkms.some(q => samePkm(q, p)));
  if (dups.length) {
    const first = dups[0], t = srcTagOf(pkms.find(q => samePkm(q, first)));
    const who = dups.length === 1 ? spName(first) + ' looks like one' : `${dups.length} of these look like ones`;
    if (!confirm(`${who} you already have in PokéBank (same Pokémon, same trainer ID${t ? ', from ' + t.game : ''}). ${copy ? 'Copy' : 'Move'} ${dups.length === 1 && list.length === 1 ? 'it' : 'them'} again anyway?`)) return;
  }
  await moveQueue; // let any box moves finish saving first
  const before = new Set(pkms.map(q => q.id)), from = (trSaveObj() || {}).trainerName || '';
  const made = [];
  if (list[0].hack) {
    for (let i = 0; i < list.length; i++) {
      trBusy = `Copying ${i + 1} of ${list.length}…`; renderTrSel();
      try {
        const r = await importHackToBank(list[i], plan.slots[i].box, game, from, before);
        r.made.forEach(q => { before.add(q.id); made.push(q); });
      } catch (e) { if (made.length) { await load().catch(() => {}); throw new Error(`copied ${made.length} of ${list.length}, then: ${e.message}`); } throw e; }
    }
    return { made, first: plan.slots[0] };
  }
  // PKVault treats Pokémon with the same idBase (same PID + IVs, e.g. one evolution line in a test save) as one Pokémon, and
  // folds them together inside a single move call. So each call only carries one of each idBase; the rest go in later calls.
  const groups = new Map();
  list.forEach((p, i) => {
    const s = plan.slots[i], base = p.idBase || p.id;
    let round = 0; while (groups.has(round + '|' + s.box.id) && groups.get(round + '|' + s.box.id).bases.has(base)) round++;
    const k = round + '|' + s.box.id, g = groups.get(k) || { box: s.box, ids: [], slots: [], bases: new Set(), round };
    g.ids.push(p.id); g.slots.push(s.slot); g.bases.add(base); groups.set(k, g);
  });
  const calls = [...groups.values()], rounds = Math.max(...calls.map(g => g.round)) + 1, news = [];
  for (let r = 0; r < rounds; r++) { // each round is moved, then its copies detached, before the next round's twins go in
    for (const g of calls.filter(g => g.round === r)) await api('api/vault/storage/move/pkm', J('PUT', { pkmIds: g.ids, sourceSaveId: Number(trSave), targetSaveId: null, targetBoxId: String(g.box.id), targetBoxSlots: g.slots, attached: copy }));
    const fresh = await api('api/vault/storage/main/pkm-version');
    const made = fresh.filter(q => !before.has(q.id)); made.forEach(q => before.add(q.id)); news.push(...made);
    if (copy && made.length) {
      try { await api('api/vault/storage/main/pkm/detach-save', J('PUT', { pkmVariantIds: made.map(q => q.id) })); }
      catch (e) { // never leave a clone linked to the save: undo the unsaved session
        await api('api/vault/storage/action', { method: 'DELETE' }).catch(() => {});
        throw new Error('Could not detach the copies from the save, so nothing was copied (' + e.message + ')');
      }
    }
  }
  await commit();
  const tags = srcTags(), at = new Date().toISOString();
  news.forEach(q => { tags[q.id] = { game, mode: copy ? 'copy' : 'transfer', at, from, pid: q.pid, tid: q.tid, sid: q.sid, species: q.species }; });
  await saveMeta();
  return { made: news, first: plan.slots[0] };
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
  made.forEach(q => { tags[q.id] = { game, mode: 'copy', at, from, pid: q.pid, tid: q.tid, sid: q.sid, species: q.species, hack: p.hackGame, notes: p.hack.flags.slice(), file: r && r.pokemon ? r.pokemon.id : undefined }; });
  await saveMeta();
  return { box, made };
}
async function trGo() {
  const list = trSelList(), copy = trMode === 'copy';
  if (!list.length || trBusy) return;
  trBusy = copy ? 'Copying…' : 'Moving…'; renderTrSel();
  try {
    const r = await bringToBank(list, copy);
    if (r) {
      const n = r.made.length, hb = homeBoxes();
      trSel.clear(); trCtx.anchor = null; if (r.first) bkIdx = r.first.bi;
      trBusy = ''; await load(); renderTransfer();
      toast(copy ? `${n === 1 ? spName(list[0]) : n + ' Pokémon'} copied to ${(hb[bkIdx] || {}).name || 'PokéBank'} · tagged ${srcGameName()} · game save untouched`
                 : `${n === 1 ? spName(list[0]) : n + ' Pokémon'} moved to ${(hb[bkIdx] || {}).name || 'PokéBank'} · tagged ${srcGameName()}`, 5000);
    }
  } catch (e) { toast((copy ? 'Copy failed: ' : 'Move failed: ') + e.message, 6000); await load().catch(() => {}); }
  trBusy = ''; renderTransfer();
}
async function trPutBack(p) {
  if (trMode !== 'transfer') return toast('Switch to Move to put a Pokémon back into the game save');
  if (hackSaves[trSave]) return toast('ROM hack saves are Copy only');
  try {
    const sb = saveBoxes(savePkms[trSave] || []), box = sb[svIdx];
    if (!box || Number(box.id) < 0) return toast('Pick a normal game box on the left');
    const slot = freeSlot(savePkms[trSave] || [], box.id, box.slotCount);
    if (slot < 0) return toast('That game box is full');
    await movePkm(p, null, Number(trSave), box.id, slot);
    toast(`${spName(p)} moved to the game's ${box.name} (in PKVault's session; use PKVault to write the save file)`, 5000);
    trFocus = null; await load(); renderTransfer();
  } catch (e) { toast('Move failed: ' + e.message, 5000); await load().catch(() => {}); renderTransfer(); }
}
$('#tr-go').onclick = trGo;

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
    openSheet(`<div class="sum-hero"><span class="sum-spr"><img src="${SPR}${shiny ? 'shiny/' : ''}${s}.png" alt=""></span>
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

load().then(restoreHackSaves).then(() => {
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
  if (img.classList.contains('ani') || img.classList.contains('hr') || img.classList.contains('pxa') || img.classList.contains('pxs')) return;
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
const SPRITE_FIT_SEL = '#grid .slot img, .mini .g img, .sum-spr img';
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
