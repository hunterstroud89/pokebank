using System.Text.Json;
using PKHeX.Core;

var builder = WebApplication.CreateBuilder(args);
builder.Services.AddHttpClient();
var app = builder.Build();

var outDir = Environment.GetEnvironmentVariable("PKM_OUT_DIR") ?? "/data/external-pkms";
var vaultUrl = (Environment.GetEnvironmentVariable("PKVAULT_URL") ?? "http://pkvault:3000").TrimEnd('/');
Directory.CreateDirectory(outDir);
GameInfo.Strings = GameInfo.GetStrings("en");
var S = GameInfo.Strings;

ushort FindIndex(IReadOnlyList<string> list, string? q, string what)
{
    if (string.IsNullOrWhiteSpace(q)) return 0;
    if (ushort.TryParse(q, out var n)) return n;
    string norm(string s) => new string(s.ToLowerInvariant().Where(char.IsLetterOrDigit).ToArray());
    var nq = norm(q);
    for (int i = 0; i < list.Count; i++) if (norm(list[i]) == nq) return (ushort)i;
    throw new ArgumentException($"Unknown {what}: {q}");
}

GameVersion ParseVersion(string? v)
{
    var s = (v ?? "SL").Trim().ToUpperInvariant();
    s = s switch { "SV" or "SCARLET" => "SL", "VIOLET" => "VL", "SWSH" or "SWORD" => "SW", "SHIELD" => "SH",
        "BDSP" => "BD", "PLA" or "LEGENDSARCEUS" => "PLA", "ZA" or "LEGENDSZA" => "ZA", _ => s };
    if (Enum.TryParse<GameVersion>(s, true, out var g)) return g;
    throw new ArgumentException($"Unknown version: {v}");
}

string[] BallNames = { "None", "Master Ball", "Ultra Ball", "Great Ball", "Poké Ball", "Safari Ball", "Net Ball", "Dive Ball", "Nest Ball", "Repeat Ball", "Timer Ball", "Luxury Ball", "Premier Ball", "Dusk Ball", "Heal Ball", "Quick Ball", "Cherish Ball", "Fast Ball", "Level Ball", "Lure Ball", "Heavy Ball", "Love Ball", "Friend Ball", "Moon Ball", "Sport Ball", "Dream Ball", "Beast Ball", "Strange Ball", "Poké Ball (Hisui)", "Great Ball (Hisui)", "Ultra Ball (Hisui)", "Feather Ball", "Wing Ball", "Jet Ball", "Heavy Ball (Hisui)", "Leaden Ball", "Gigaton Ball", "Origin Ball" };

static string At(IReadOnlyList<string> list, int i) => i >= 0 && i < list.Count ? list[i] : "";

object Describe(PKM pk, string? id = null)
{
    var la = new LegalityAnalysis(pk);
    return new
    {
        id,
        file = id,
        species = pk.Species,
        speciesName = At(S.Species, pk.Species),
        form = pk.Form,
        nickname = pk.Nickname,
        level = pk.CurrentLevel,
        shiny = pk.IsShiny,
        gender = pk.Gender,
        nature = At(S.Natures, (int)pk.Nature),
        ability = pk.Ability > 0 ? At(S.Ability, pk.Ability) : null,
        heldItem = pk.HeldItem == 0 ? null : At(S.Item, pk.HeldItem),
        moves = new[] { pk.Move1, pk.Move2, pk.Move3, pk.Move4 }.Where(m => m != 0).Select(m => At(S.Move, m)).ToArray(),
        ivs = new[] { pk.IV_HP, pk.IV_ATK, pk.IV_DEF, pk.IV_SPA, pk.IV_SPD, pk.IV_SPE },
        evs = new[] { pk.EV_HP, pk.EV_ATK, pk.EV_DEF, pk.EV_SPA, pk.EV_SPD, pk.EV_SPE },
        stats = new[] { pk.Stat_HPMax, pk.Stat_ATK, pk.Stat_DEF, pk.Stat_SPA, pk.Stat_SPD, pk.Stat_SPE },
        types = new[] { pk.PersonalInfo.Type1, pk.PersonalInfo.Type2 }.Distinct().Select(t => At(S.Types, t)).ToArray(),
        ot = pk.OriginalTrainerName,
        tid = pk.DisplayTID,
        version = pk.Version.ToString(),
        format = pk.Format,
        extension = pk.Extension,
        legal = la.Valid,
        legality = la.Valid ? "Legal" : la.Report(),
        ribbons = SafeRibbons(pk),
        alpha = pk is IAlpha a && a.IsAlpha,
        gmax = pk is IGigantamax g && g.CanGigantamax,
        ball = pk.Ball,
        ballName = pk.MaxBallID > 0 && pk.Ball > 0 ? At(BallNames, pk.Ball) : null,
        metLocation = SafeMet(pk),
        metLevel = pk.MetLevel,
        metDate = pk.MetDate?.ToString("yyyy-MM-dd"),
        hyperTrained = pk is IHyperTrain h ? new[] { h.HT_HP, h.HT_ATK, h.HT_DEF, h.HT_SPA, h.HT_SPD, h.HT_SPE } : null,
    };
}

string[] SafeRibbons(PKM pk)
{
    try { return RibbonInfo.GetRibbonInfo(pk).Where(r => r.HasRibbon).Select(r => r.Name).ToArray(); }
    catch { return Array.Empty<string>(); }
}
string? SafeMet(PKM pk)
{
    try { return GameInfo.GetLocationName(false, pk.MetLocation, pk.Format, pk.Generation, pk.Version); }
    catch { return null; }
}

void ApplyMoves(PKM pk, string[]? moves)
{
    if (moves is { Length: > 0 })
    {
        var ids = moves.Take(4).Select(m => FindIndex(S.Move, m, "move")).ToList();
        while (ids.Count < 4) ids.Add(0);
        pk.SetMoves(ids.ToArray());
    }
    pk.HealPP();
}

void ApplyEdits(PKM pk, EditRequest r)
{
    if (r.Level is int lv) pk.CurrentLevel = (byte)Math.Clamp(lv, 1, 100);
    if (!string.IsNullOrWhiteSpace(r.Nickname)) { pk.SetNickname(r.Nickname); }
    if (!string.IsNullOrWhiteSpace(r.Nature)) { var n = (Nature)FindIndex(S.Natures, r.Nature, "nature"); pk.Nature = n; }
    if (!string.IsNullOrWhiteSpace(r.HeldItem)) pk.HeldItem = FindIndex(S.Item, r.HeldItem, "item");
    if (r.Shiny == true && !pk.IsShiny) pk.SetShiny();
    if (r.Shiny == false && pk.IsShiny) pk.SetPIDGender(pk.Gender);
    if (r.Moves is { Length: > 0 }) ApplyMoves(pk, r.Moves);
    if (r.Ivs is { Length: 6 }) pk.SetIVs(r.Ivs);
    pk.ResetPartyStats();
    pk.RefreshChecksum();
}

// ---------- Games PKHeX can create Pokémon for (one entry per game version with its own PKM format) ----------

GameDef[] Games =
[
    new("RD", GameVersion.RD, 1, "Red"), new("GN", GameVersion.GN, 1, "Green (JP) / Blue (international)"),
    new("BU", GameVersion.BU, 1, "Blue (JP)"), new("YW", GameVersion.YW, 1, "Yellow"),
    new("GD", GameVersion.GD, 2, "Gold"), new("SI", GameVersion.SI, 2, "Silver"), new("C", GameVersion.C, 2, "Crystal"),
    new("R", GameVersion.R, 3, "Ruby"), new("S", GameVersion.S, 3, "Sapphire"), new("E", GameVersion.E, 3, "Emerald"),
    new("FR", GameVersion.FR, 3, "FireRed"), new("LG", GameVersion.LG, 3, "LeafGreen"),
    new("FRX", GameVersion.FRX, 3, "FireRed (Switch)"), new("LGX", GameVersion.LGX, 3, "LeafGreen (Switch)"),
    new("CXD", GameVersion.CXD, 3, "Colosseum / XD"),
    new("D", GameVersion.D, 4, "Diamond"), new("P", GameVersion.P, 4, "Pearl"), new("Pt", GameVersion.Pt, 4, "Platinum"),
    new("HG", GameVersion.HG, 4, "HeartGold"), new("SS", GameVersion.SS, 4, "SoulSilver"),
    new("B", GameVersion.B, 5, "Black"), new("W", GameVersion.W, 5, "White"), new("B2", GameVersion.B2, 5, "Black 2"), new("W2", GameVersion.W2, 5, "White 2"),
    new("X", GameVersion.X, 6, "X"), new("Y", GameVersion.Y, 6, "Y"), new("OR", GameVersion.OR, 6, "Omega Ruby"), new("AS", GameVersion.AS, 6, "Alpha Sapphire"),
    new("SN", GameVersion.SN, 7, "Sun"), new("MN", GameVersion.MN, 7, "Moon"), new("US", GameVersion.US, 7, "Ultra Sun"), new("UM", GameVersion.UM, 7, "Ultra Moon"),
    new("GP", GameVersion.GP, 7, "Let's Go, Pikachu!"), new("GE", GameVersion.GE, 7, "Let's Go, Eevee!"),
    new("SW", GameVersion.SW, 8, "Sword"), new("SH", GameVersion.SH, 8, "Shield"),
    new("BD", GameVersion.BD, 8, "Brilliant Diamond"), new("SP", GameVersion.SP, 8, "Shining Pearl"), new("PLA", GameVersion.PLA, 8, "Legends: Arceus"),
    new("SL", GameVersion.SL, 9, "Scarlet"), new("VL", GameVersion.VL, 9, "Violet"), new("ZA", GameVersion.ZA, 9, "Legends: Z-A"),
];
string GenLabel(int g) => "Generation " + g;

GameDef GameFor(GameVersion v) => Games.FirstOrDefault(g => g.Version == v) ?? new GameDef(v.ToString(), v, 0, GameInfo.GetVersionName(v));

SaveFile SaveFor(GameVersion v)
{
    try { return BlankSaveFile.Get(v); }
    catch { throw new ArgumentException($"{GameInfo.GetVersionName(v)} is not a game PKHeX can create Pokémon for"); }
}

// Wild/catchable ball sets per game, from PKHeX's own ball-legality tables (internal type, so read via reflection).
var ballLegalityType = typeof(PKM).Assembly.GetType("PKHeX.Core.BallUseLegality");
var getWildBalls = ballLegalityType?.GetMethod("GetWildBalls", System.Reflection.BindingFlags.Static | System.Reflection.BindingFlags.Public | System.Reflection.BindingFlags.NonPublic);
var isBallPermitted = ballLegalityType?.GetMethod("IsBallPermitted", System.Reflection.BindingFlags.Static | System.Reflection.BindingFlags.Public | System.Reflection.BindingFlags.NonPublic);
List<byte> GameBalls(GameVersion v, SaveFile sav)
{
    var blank = EntityBlank.GetBlank(sav);
    if (blank.MaxBallID <= 0) return new List<byte>(); // Gen 1/2: the ball is not stored
    var res = new List<byte>();
    try
    {
        var mask = (ulong)getWildBalls!.Invoke(null, new object[] { (byte)sav.Generation, v })!;
        for (byte b = 1; b <= blank.MaxBallID && b < BallNames.Length; b++)
            if ((bool)isBallPermitted!.Invoke(null, new object[] { mask, b })!) res.Add(b);
    }
    catch { for (byte b = 1; b <= blank.MaxBallID && b < BallNames.Length; b++) res.Add(b); }
    return res;
}

List<ushort> PreEvolutions(EvolutionTree tree, ushort species)
{
    var res = new List<ushort>();
    var stack = new Stack<ushort>();
    stack.Push(species);
    while (stack.Count > 0)
    {
        var cur = stack.Pop();
        var node = tree.Reverse.GetReverse(cur, 0);
        foreach (var p in new[] { node.First.Species, node.Second.Species })
            if (p != 0 && p != species && !res.Contains(p)) { res.Add(p); stack.Push(p); }
    }
    return res;
}

// Can pk (whose species is a pre-evolution) become `target` by evolving? Returns the evolution steps' destination forms.
bool CanEvolveTo(EvolutionTree tree, ushort from, byte fromForm, ushort target, out List<(ushort Species, byte Form)> path)
{
    path = new();
    // breadth-first search forward through the evolution tree
    var queue = new Queue<(ushort sp, byte form, List<(ushort, byte)> path)>();
    queue.Enqueue((from, fromForm, new()));
    var seen = new HashSet<(ushort, byte)> { (from, fromForm) };
    while (queue.Count > 0)
    {
        var (sp, form, p) = queue.Dequeue();
        foreach (var link in tree.Forward.GetForward(sp, form).ToArray())
        {
            if (link.Species == 0) continue;
            byte lf = link.Form == 255 ? form : link.Form;
            if (!seen.Add((link.Species, lf))) continue;
            var np = new List<(ushort, byte)>(p) { (link.Species, lf) };
            if (link.Species == target) { path = np; return true; }
            if (np.Count < 3) queue.Enqueue((link.Species, lf, np));
        }
    }
    return false;
}

void FixDerivedValues(PKM pk)
{
    if (pk is PB7 pb) { pb.ResetCalculatedValues(); pb.ResetPartyStats(); pb.ResetCP(); }
    if (pk is IAwakened aw) AwakeningUtil.AwakeningMinimum(aw);
    if (pk is IScaledSize) pk.ResetPartyStats();
}

void SetLevelUpMoves(PKM pk, GameVersion v)
{
    try
    {
        var ls = GameData.GetLearnSource(v).GetLearnset(pk.Species, pk.Form);
        var mv = ls.GetMoveRange(pk.CurrentLevel, 0).ToArray().Where(m => m != 0).Distinct().TakeLast(4).Select(m => (ushort)m).ToList();
        if (mv.Count == 0) return;
        while (mv.Count < 4) mv.Add(0);
        pk.SetMoves(mv.ToArray());
        pk.HealPP();
    }
    catch { }
}

bool IsLegal(PKM pk) { try { return new LegalityAnalysis(pk).Valid; } catch { return false; } }

bool VersionMatches(PKM pk, GameVersion v) => pk.Version == v || GameUtil.Contains(pk.Version, v);

(PKM pk, string method) Generate(CreateRequest r)
{
    var ver = ParseVersion(r.Version);
    var species = FindIndex(S.Species, r.Species, "species");
    if (species == 0) throw new ArgumentException("species is required");
    var level = (byte)Math.Clamp(r.Level ?? 5, 1, 100);
    var sav = SaveFor(ver);
    var pt = GameData.GetPersonal(ver);
    var game = GameFor(ver);
    if (species > pt.MaxSpeciesID || !pt.IsSpeciesInGame(species))
        throw new ArgumentException($"{At(S.Species, species)} is not in {game.Name}");
    var tr = new SimpleTrainerInfo(ver) { OT = r.Ot ?? "Hunter", TID16 = 12345, SID16 = 54321, Language = (int)LanguageID.English };

    Nature nature = string.IsNullOrWhiteSpace(r.Nature) ? Nature.Random : (Nature)FindIndex(S.Natures, r.Nature, "nature");
    var criteria = EncounterCriteria.Unrestricted with
    {
        Nature = nature,
        Shiny = r.Shiny == true ? Shiny.Always : Shiny.Random,
    };

    // Form: requested, else 0 if present, else the first form that exists in this game (e.g. Hisuian forms in Legends: Arceus).
    var pi0 = pt.GetFormEntry(species, 0);
    byte form = 0;
    if (r.Form != null) form = (byte)Math.Max(0, r.Form.Value);
    else
    {
        if (!pt.IsPresentInGame(species, 0))
            for (byte f = 1; f < pi0.FormCount; f++) if (pt.IsPresentInGame(species, f)) { form = f; break; }
    }
    int? wantAbility = string.IsNullOrWhiteSpace(r.Ability) ? null : FindIndex(S.Ability, r.Ability, "ability");
    int? wantBall = string.IsNullOrWhiteSpace(r.Ball) ? null : FindIndex(BallNames, r.Ball, "ball");

    var tree = EvolutionTree.GetEvolutionTree(sav.Context);
    var sources = new List<ushort> { species };
    sources.AddRange(PreEvolutions(tree, species));

    var candidates = new List<(PKM pk, string m, int score)>();
    (PKM pk, string m)? anyLegal = null, anyResult = null;
    foreach (var src in sources)
    {
        var template = EntityBlank.GetBlank(sav);
        template.Species = src;
        if (src == species) template.Form = form;
        List<IEncounterable> encs;
        try { encs = EncounterMovesetGenerator.GenerateEncounters(template, tr, ReadOnlyMemory<ushort>.Empty, ver).ToList(); }
        catch { continue; }
        int Rank(IEncounterable e) => e is MysteryGift ? 3 : e.GetType().Name.Contains("Trade") ? 2 : e.IsEgg ? 1 : 0;
        foreach (var enc in encs.OrderBy(Rank).Take(60))
        {
            PKM pk;
            try { pk = enc.ConvertToPKM(tr, criteria); } catch { continue; }
            if (pk.IsEgg) continue;
            string evoNote = "";
            if (pk.Species != species)
            {
                if (!CanEvolveTo(tree, pk.Species, pk.Form, species, out var path)) continue;
                var dest = path[^1];
                pk.Species = species;
                pk.Form = r.Form != null ? form : (dest.Form != 0 || path.Count > 0 ? dest.Form : pk.Form);
                if (r.Form != null) pk.Form = form;
                pk.ClearNickname();
                pk.RefreshAbility(pk.AbilityNumber >> 1);
                FixDerivedValues(pk);
                evoNote = " evolved";
            }
            else if (r.Form != null && pk.Form != form)
            {
                pk.Form = form;
                pk.RefreshAbility(pk.AbilityNumber >> 1);
                FixDerivedValues(pk);
            }

            // Level choices: requested level first, then the encounter's own level, then common evolution levels.
            var levels = new List<byte> { level };
            foreach (var l in new[] { pk.CurrentLevel, (byte)Math.Max(pk.MetLevel, (byte)1), (byte)20, (byte)30, (byte)36, (byte)40, (byte)50, (byte)55, (byte)60, (byte)100 })
                if (!levels.Contains(l)) levels.Add(l);
            foreach (var lv in levels)
            {
                var c = pk.Clone();
                if (c.MetLevel > lv && !enc.IsEgg) continue;
                c.CurrentLevel = lv;
                FixDerivedValues(c);
                bool legal = IsLegal(c);
                if (!legal && r.Moves is not { Length: > 0 }) { SetLevelUpMoves(c, ver); FixDerivedValues(c); legal = IsLegal(c); }
                if (legal)
                {
                    int score = 0;
                    if (lv == level) score += 100;
                    else if (lv > level) score += 40 - Math.Min(30, lv - level); // slightly above is better than far above
                    else score += 20 - Math.Min(15, level - lv);
                    if (VersionMatches(c, ver)) score += 50;
                    if (Rank(enc) == 0) score += 10; else if (Rank(enc) == 1) score += 6;
                    if (c.Form == form) score += 5;
                    candidates.Add((c, $"encounter:{enc.GetType().Name}{(enc.IsEgg ? " (egg)" : "")} (lv {enc.LevelMin}-{enc.LevelMax}){evoNote}", score));
                    break;
                }
            }
            if (anyResult == null) anyResult = (pk, $"encounter:{enc.GetType().Name}");
        }
    }

    PKM chosen;
    string method;
    if (candidates.Count > 0)
    {
        var best = candidates.OrderByDescending(c => c.score).First();
        chosen = best.pk; method = best.m;
    }
    else
    {
        // Fallback: simple blank-entity generator (not legal)
        var fb = EntityBlank.GetBlank(sav);
        fb.Species = species; fb.Form = form;
        fb.Version = ver; fb.Language = (int)LanguageID.English;
        fb.OriginalTrainerName = tr.OT; fb.TID16 = tr.TID16; fb.SID16 = tr.SID16;
        fb.ClearNickname();
        fb.PID = Util.Rand32(); fb.EncryptionConstant = Util.Rand32();
        fb.Nature = nature == Nature.Random ? (Nature)Util.Rand.Next(25) : nature;
        fb.RefreshAbility(0);
        fb.MetLevel = level; fb.CurrentLevel = level;
        fb.SetRandomIVs();
        FixDerivedValues(fb);
        chosen = fb; method = "fallback:blank";
    }

    // Optional details. Each is kept only if the result stays legal (or the base result was already not legal).
    bool baseLegal = IsLegal(chosen);
    void TryApply(Action<PKM> apply)
    {
        var c = chosen.Clone();
        try { apply(c); } catch { return; }
        c.ResetPartyStats(); c.RefreshChecksum();
        if (!baseLegal || IsLegal(c)) chosen = c;
    }
    if (r.Shiny == true && !chosen.IsShiny) TryApply(c => c.SetShiny());
    if (wantAbility is int ab && ab > 0 && chosen.Ability != ab && chosen.Ability > 0)
    {
        var pinfo = pt.GetFormEntry(chosen.Species, chosen.Form);
        int idx = pinfo.GetIndexOfAbility(ab);
        if (idx >= 0) TryApply(c => c.RefreshAbility(idx));
    }
    if (wantBall is int ball && ball > 0 && chosen.MaxBallID > 0) TryApply(c => c.Ball = (byte)ball);
    if (r.Moves is { Length: > 0 }) TryApply(c => ApplyMoves(c, r.Moves));
    if (!string.IsNullOrWhiteSpace(r.Nickname)) { chosen.SetNickname(r.Nickname); }
    if (!string.IsNullOrWhiteSpace(r.HeldItem) && chosen.Format >= 2) { try { chosen.HeldItem = FindIndex(S.Item, r.HeldItem, "item"); } catch { } }
    chosen.ResetPartyStats();
    chosen.RefreshChecksum();
    if (chosen.CurrentLevel != level) method += $" [level {chosen.CurrentLevel} instead of {level} to stay legal]";
    return (chosen, method);
}

var defaultBox = Environment.GetEnvironmentVariable("PKVAULT_TARGET_BOX") ?? "0";
// Push flow (PKVault has no "upload pkm" endpoint): the .pk file is already in PKVault's external-pkms folder.
// 1) commit any pending PKVault actions, 2) PUT /api/save-infos to rescan (imports external files),
// 3) commit, 4) PUT /api/storage/move/pkm into the first free slot of the target main box, 5) commit.
async Task<object> PushToVault(IHttpClientFactory f, string? fileName = null, string? toBox = null)
{
    var targetBox = toBox ?? defaultBox;
    var steps = new List<string>();
    try
    {
        var c = f.CreateClient();
        c.Timeout = TimeSpan.FromSeconds(60);
        async Task<bool> Commit() { var r = await c.PostAsync($"{vaultUrl}/api/storage/action/save", null); steps.Add($"commit:{(int)r.StatusCode}"); return r.IsSuccessStatusCode; }
        await Commit();
        var res = await c.PutAsync($"{vaultUrl}/api/save-infos", null);
        steps.Add($"rescan:{(int)res.StatusCode}");
        await Commit();
        object? moved = null;
        if (fileName != null && targetBox != "none")
        {
            var json = await c.GetStringAsync($"{vaultUrl}/api/storage/main/pkm-version");
            var list = JsonDocument.Parse(json).RootElement.EnumerateArray().ToList();
            var mine = list.FirstOrDefault(e => Path.GetFileName(e.GetProperty("filepath").GetString() ?? "") == fileName);
            if (mine.ValueKind == JsonValueKind.Object && mine.GetProperty("boxId").ToString() != targetBox)
            {
                var used = list.Where(e => e.GetProperty("boxId").ToString() == targetBox).Select(e => e.GetProperty("boxSlot").GetInt32()).ToHashSet();
                var slot = Enumerable.Range(0, 30).FirstOrDefault(i => !used.Contains(i), -1);
                if (slot >= 0)
                {
                    var body = JsonSerializer.Serialize(new { pkmIds = new[] { mine.GetProperty("id").GetString() }, sourceSaveId = (uint?)null, targetSaveId = (uint?)null, targetBoxId = targetBox, targetBoxSlots = new[] { slot }, attached = false });
                    var mv = await c.PutAsync($"{vaultUrl}/api/storage/move/pkm", new StringContent(body, System.Text.Encoding.UTF8, "application/json"));
                    steps.Add($"move:{(int)mv.StatusCode}");
                    await Commit();
                    moved = new { box = targetBox, slot, pkVaultId = mine.GetProperty("id").GetString() };
                }
                else steps.Add("move:box-full");
            }
            else if (mine.ValueKind == JsonValueKind.Object) moved = new { box = targetBox, slot = mine.GetProperty("boxSlot").GetInt32(), pkVaultId = mine.GetProperty("id").GetString() };
        }
        return new { rescanned = res.IsSuccessStatusCode, status = (int)res.StatusCode, moved, steps };
    }
    catch (Exception e) { return new { rescanned = false, error = e.Message, steps }; }
}

static byte[] Stored(PKM pk) { var b = new byte[pk.SIZE_STORED]; pk.WriteDecryptedDataStored(b); return b; }
string SafeId(string id) => Path.GetFileName(id);
PKM? Load(string id)
{
    var path = Path.Combine(outDir, SafeId(id));
    if (!File.Exists(path)) return null;
    var data = File.ReadAllBytes(path);
    return EntityFormat.GetFromBytes(data, EntityFileExtension.GetContextFromExtension(path));
}

app.MapGet("/", () => new { service = "pkmaker", pkhex = typeof(PKM).Assembly.GetName().Version?.ToString(), outDir, vaultUrl,
    endpoints = new[] { "GET /health", "GET /games", "GET /gamedata?version=&species=&form=", "GET /species", "GET /pkm", "GET /pkm/{id}", "GET /pkm/{id}/file", "POST /create", "PATCH /pkm/{id}", "DELETE /pkm/{id}", "POST /push", "GET/PUT /meta", "POST /import?name=&box=", "PUT /pkm/{id}/markings", "GET /export?path=", "GET /export-save?save=&box=&slot=" } });
app.MapGet("/health", () => Results.Ok(new { ok = true }));
// Games grouped by generation, with the PKM file format each one writes.
app.MapGet("/games", () => Games.GroupBy(g => g.Gen).OrderBy(g => g.Key).Select(g => new
{
    generation = g.Key,
    label = GenLabel(g.Key),
    games = g.Select(x =>
    {
        var sav = BlankSaveFile.Get(x.Version);
        var blank = EntityBlank.GetBlank(sav);
        return new { code = x.Code, id = (int)x.Version, name = x.Name, format = blank.Extension, context = sav.Context.ToString(),
            hasAbilities = blank.Ability >= 0, hasBalls = blank.MaxBallID > 0, hasNatures = sav.Generation >= 3 };
    }),
}));

// What a game allows: species list (only species present in that game), balls, and for one species its forms, abilities and learnable moves.
app.MapGet("/gamedata", (string? version, string? species, int? form) =>
{
    try
    {
        var ver = ParseVersion(version);
        var sav = SaveFor(ver);
        var pt = GameData.GetPersonal(ver);
        var blank = EntityBlank.GetBlank(sav);
        var game = GameFor(ver);
        var speciesList = new List<object>();
        for (ushort sp = 1; sp <= Math.Min(pt.MaxSpeciesID, (ushort)1025); sp++)
            if (pt.IsSpeciesInGame(sp)) speciesList.Add(new { id = sp, name = At(S.Species, sp) });
        var balls = GameBalls(ver, sav).Select(b => new { id = b, name = BallNames[b] });
        object? detail = null;
        if (!string.IsNullOrWhiteSpace(species))
        {
            var sp = FindIndex(S.Species, species, "species");
            var pi = pt.GetFormEntry(sp, 0);
            var forms = new List<object>();
            for (byte f = 0; f < Math.Max((byte)1, pi.FormCount); f++)
            {
                if (!pt.IsPresentInGame(sp, f)) continue;
                string fn = "";
                try { fn = FormConverter.GetStringFromForm(sp, f, S, sav.Context); } catch { }
                forms.Add(new { id = f, name = string.IsNullOrWhiteSpace(fn) ? (f == 0 ? "Normal" : $"Form {f}") : fn });
            }
            byte formId = (byte)(form ?? (forms.Count > 0 ? ((dynamic)forms[0]).id : 0));
            var pif = pt.GetFormEntry(sp, formId);
            var abilities = new List<object>();
            if (blank.Ability >= 0)
                for (int i = 0; i < pif.AbilityCount; i++)
                {
                    var a = pif.GetAbilityAtIndex(i);
                    if (a <= 0 || abilities.Any(x => ((dynamic)x).id == a)) continue;
                    abilities.Add(new { id = a, name = At(S.Ability, a), hidden = i == 2 });
                }
            var moves = new SortedSet<ushort>();
            try
            {
                var ls = GameData.GetLearnSource(ver);
                var tmp = EntityBlank.GetBlank(sav);
                tmp.Species = sp; tmp.Form = formId; tmp.CurrentLevel = 100;
                var buf = new bool[S.Move.Count];
                ls.GetAllMoves(buf, tmp, new EvoCriteria { Species = sp, Form = formId, LevelMax = 100 }, MoveSourceType.All);
                for (int i = 1; i < buf.Length; i++) if (buf[i]) moves.Add((ushort)i);
                foreach (var m in ls.GetEggMoves(sp, formId)) if (m != 0) moves.Add(m);
            }
            catch { }
            detail = new
            {
                id = sp,
                name = At(S.Species, sp),
                inGame = pt.IsSpeciesInGame(sp),
                forms,
                abilities,
                moves = moves.Select(m => new { id = m, name = At(S.Move, m) }).OrderBy(m => m.name),
            };
        }
        return Results.Ok(new
        {
            code = game.Code, version = (int)ver, name = game.Name, generation = sav.Generation, format = blank.Extension,
            hasAbilities = blank.Ability >= 0, hasBalls = blank.MaxBallID > 0, hasNatures = sav.Generation >= 3,
            balls, species = speciesList, detail,
        });
    }
    catch (ArgumentException e) { return Results.BadRequest(new { error = e.Message }); }
});

app.MapGet("/species", () => S.Species.Select((n, i) => new { id = i, name = n }).Skip(1).Where(x => x.id <= 1025));
app.MapGet("/names", () => new { species = S.Species, moves = S.Move, natures = S.Natures.Take(25), types = S.Types, items = S.Item, abilities = S.Ability });
app.MapGet("/natures", () => S.Natures.Take(25));

app.MapGet("/pkm", () => Directory.GetFiles(outDir).Select(p => { try { var pk = Load(Path.GetFileName(p)); return pk == null ? null : Describe(pk, Path.GetFileName(p)); } catch { return null; } }).Where(x => x != null));
app.MapGet("/pkm/{id}", (string id) => Load(id) is { } pk ? Results.Ok(Describe(pk, SafeId(id))) : Results.NotFound());
app.MapGet("/pkm/{id}/file", (string id) => { var p = Path.Combine(outDir, SafeId(id)); return File.Exists(p) ? Results.File(File.ReadAllBytes(p), "application/octet-stream", SafeId(id)) : Results.NotFound(); });

app.MapPost("/create", async (CreateRequest r, IHttpClientFactory f) =>
{
    try
    {
        var (pk, method) = Generate(r);
        var id = $"{S.Species[pk.Species].ToLowerInvariant().Replace(' ', '-')}-{Guid.NewGuid().ToString("N")[..8]}.{pk.Extension}";
        object? push = null;
        if (r.Push != false)
        {
            await File.WriteAllBytesAsync(Path.Combine(outDir, id), Stored(pk));
            push = await PushToVault(f, id);
        }
        return Results.Ok(new { pokemon = Describe(pk, r.Push != false ? id : null), method, push, pkBase64 = Convert.ToBase64String(Stored(pk)) });
    }
    catch (ArgumentException e) { return Results.BadRequest(new { error = e.Message }); }
    catch (Exception e) { return Results.Problem(e.ToString()); }
});

app.MapMethods("/pkm/{id}", new[] { "PATCH" }, async (string id, EditRequest r, IHttpClientFactory f) =>
{
    var pk = Load(id);
    if (pk == null) return Results.NotFound();
    try { ApplyEdits(pk, r); } catch (ArgumentException e) { return Results.BadRequest(new { error = e.Message }); }
    await File.WriteAllBytesAsync(Path.Combine(outDir, SafeId(id)), Stored(pk));
    return Results.Ok(new { pokemon = Describe(pk, SafeId(id)), push = await PushToVault(f) });
});
app.MapDelete("/pkm/{id}", async (string id, IHttpClientFactory f) =>
{
    var p = Path.Combine(outDir, SafeId(id));
    if (!File.Exists(p)) return Results.NotFound();
    File.Delete(p);
    return Results.Ok(new { deleted = SafeId(id), push = await PushToVault(f) });
});
app.MapPost("/push", async (IHttpClientFactory f) => await PushToVault(f));

// Real in-game markings (circle, triangle, square, heart, star, diamond). 0 = off, 1 = on / blue, 2 = pink (only gen 7+ has two colours).
app.MapPut("/pkm/{id}/markings", async (string id, int[] marks, IHttpClientFactory f) =>
{
    var pk = Load(id);
    if (pk == null) return Results.NotFound();
    if (marks == null || marks.Length != 6) return Results.BadRequest(new { error = "need 6 marking values" });
    if (pk is IAppliedMarkings<MarkingColor> mc)
    {
        for (int i = 0; i < Math.Min(6, mc.MarkingCount); i++) mc.SetMarking(i, marks[i] == 2 ? MarkingColor.Pink : marks[i] == 1 ? MarkingColor.Blue : MarkingColor.None);
    }
    else if (pk is IAppliedMarkings<bool> mb)
    {
        for (int i = 0; i < Math.Min(6, mb.MarkingCount); i++) mb.SetMarking(i, marks[i] != 0);
    }
    else return Results.BadRequest(new { error = "this Pokémon has no markings" });
    pk.RefreshChecksum();
    await File.WriteAllBytesAsync(Path.Combine(outDir, SafeId(id)), Stored(pk));
    return Results.Ok(new { saved = true, push = await PushToVault(f) });
});

// Read-only export of any Pokémon file PKVault knows (external, PKVault storage) or a Pokémon inside a loaded save.
var pkvaultDir = Environment.GetEnvironmentVariable("PKVAULT_DIR") ?? "/pkvault";
var savesDir = Environment.GetEnvironmentVariable("SAVES_DIR") ?? "/data/saves";
string? ResolveAllowed(string raw)
{
    if (string.IsNullOrWhiteSpace(raw)) return null;
    var p = raw.Replace('\\', '/');
    var full = Path.GetFullPath(p.StartsWith("./") || !Path.IsPathRooted(p) ? Path.Combine(pkvaultDir, p) : p);
    foreach (var root in new[] { outDir, pkvaultDir, savesDir })
    {
        var r = Path.GetFullPath(root).TrimEnd('/') + "/";
        if (full.StartsWith(r, StringComparison.Ordinal) && File.Exists(full)) return full;
    }
    return null;
}
app.MapGet("/export", (string path) =>
{
    var full = ResolveAllowed(path);
    if (full == null) return Results.NotFound(new { error = "file not found" });
    var ext = Path.GetExtension(full).ToLowerInvariant();
    if (!(ext.StartsWith(".pk") || ext.StartsWith(".ek") || ext.StartsWith(".pb") || ext.StartsWith(".pa") || ext.StartsWith(".ck") || ext.StartsWith(".xk") || ext.StartsWith(".bk") || ext.StartsWith(".rk")))
        return Results.BadRequest(new { error = "not a Pokémon file" });
    var data = File.ReadAllBytes(full);
    if (data.Length > 1024) return Results.BadRequest(new { error = "too large" });
    return Results.File(data, "application/octet-stream", Path.GetFileName(full));
});
app.MapGet("/export-save", (string save, int box, int slot) =>
{
    var full = ResolveAllowed(save);
    if (full == null) return Results.NotFound(new { error = "save not found" });
    var fi = new FileInfo(full);
    if (fi.Length > 4 * 1024 * 1024) return Results.BadRequest(new { error = "save too large" });
    var data = File.ReadAllBytes(full);
    if (!SaveUtil.TryGetSaveFile(data, out var sav, full) || sav == null) return Results.BadRequest(new { error = "PKHeX could not read the save" });
    PKM? pk = null;
    try
    {
        if (box >= 0) pk = sav.GetBoxSlotAtIndex(box, slot);
        else if (box == -1) pk = sav.GetPartySlotAtIndex(slot);
    }
    catch { }
    if (pk == null || pk.Species == 0) return Results.NotFound(new { error = "no Pokémon in that slot (daycare and special slots are not exportable)" });
    var name = $"{S.Species[pk.Species].ToLowerInvariant().Replace(' ', '-')}-{pk.PID:x8}.{pk.Extension}";
    return Results.File(Stored(pk), "application/octet-stream", name);
});

// Box metadata PokéBank keeps beside PKVault (wallpapers/colours). PKVault boxes only have name/order/slots.
var metaDir = Environment.GetEnvironmentVariable("META_DIR") ?? "/data/meta";
Directory.CreateDirectory(metaDir);
var metaFile = Path.Combine(metaDir, "pokebank-meta.json");
app.MapGet("/meta", () => Results.Content(File.Exists(metaFile) ? File.ReadAllText(metaFile) : "{}", "application/json"));
app.MapPut("/meta", async (HttpRequest req) =>
{
    using var sr = new StreamReader(req.Body);
    var text = await sr.ReadToEndAsync();
    if (text.Length > 256 * 1024) return Results.BadRequest(new { error = "meta too large" });
    try { JsonDocument.Parse(text); } catch { return Results.BadRequest(new { error = "invalid JSON" }); }
    var tmp = metaFile + ".tmp";
    await File.WriteAllTextAsync(tmp, text);
    File.Move(tmp, metaFile, true);
    return Results.Ok(new { saved = true });
});

// Import a .pk*/.ek* file: validate with PKHeX, store it in external-pkms, rescan PKVault and place it in a box.
app.MapPost("/import", async (HttpRequest req, IHttpClientFactory f) =>
{
    var name = Path.GetFileName(req.Query["name"].ToString());
    var box = req.Query["box"].ToString();
    if (string.IsNullOrWhiteSpace(name)) return Results.BadRequest(new { error = "name required" });
    using var ms = new MemoryStream();
    await req.Body.CopyToAsync(ms);
    var data = ms.ToArray();
    if (data.Length == 0 || data.Length > 1024) return Results.BadRequest(new { error = "not a Pokémon file (size)" });
    var ctx = EntityFileExtension.GetContextFromExtension(name);
    var pk = EntityFormat.GetFromBytes(data, ctx);
    if (pk == null || pk.Species == 0) return Results.BadRequest(new { error = "PKHeX could not read this file" });
    var ext = pk.Extension;
    var id = $"{S.Species[pk.Species].ToLowerInvariant().Replace(' ', '-')}-{Guid.NewGuid().ToString("N")[..8]}.{ext}";
    await File.WriteAllBytesAsync(Path.Combine(outDir, id), Stored(pk));
    var push = await PushToVault(f, id, string.IsNullOrWhiteSpace(box) ? null : box);
    return Results.Ok(new { pokemon = Describe(pk, id), push });
}).DisableAntiforgery();

// ---- Make legal -------------------------------------------------------------------------------------------------------
// Targeted fixes on the stored (bank) copy only: it never touches a save. Each step is kept only if PKHeX then finds fewer
// problems. apply=false previews (nothing is written); apply=true writes the file and has PKVault rescan.
int Problems(LegalityAnalysis la) => la.Results.Count(r => !r.Valid) + la.Info.Moves.Count(r => !r.Valid) + la.Info.Relearn.Count(r => !r.Valid);
string Moves(PKM p) => string.Join(", ", new[] { p.Move1, p.Move2, p.Move3, p.Move4 }.Where(m => m != 0).Select(m => At(S.Move, m)));
string Relearn(PKM p) => string.Join(", ", new[] { p.RelearnMove1, p.RelearnMove2, p.RelearnMove3, p.RelearnMove4 }.Where(m => m != 0).Select(m => At(S.Move, m)));
string Place(PKM p) => SafeMet(p) ?? "";
(PKM result, List<string> changes) Legalize(PKM start)
{
    var cur = start.Clone();
    var changes = new List<string>();
    void Step(string label, Action<PKM, LegalityAnalysis> fix, Func<PKM, string> show)
    {
        var la = new LegalityAnalysis(cur);
        if (la.Valid) return;
        var c = cur.Clone();
        try { fix(c, la); } catch { return; }
        var after = new LegalityAnalysis(c);
        if (Problems(after) >= Problems(la)) return;
        var a = show(cur); var b = show(c);
        if (a != b) changes.Add($"{label}: {(a == "" ? "(none)" : a)} → {(b == "" ? "(none)" : b)}");
        cur = c;
    }
    Step("Moves", (c, la) => { var mv = new ushort[4]; la.GetMoveSet(mv, false); c.SetMoves(mv); c.HealPP(); }, Moves);
    Step("Relearn moves", (c, la) => c.SetRelearnMoves(la), Relearn);
    Step("Where it was met", (c, la) => { var m = EncounterSuggestion.GetSuggestedMetInfo(c); if (m != null) { c.MetLocation = m.Location; c.MetLevel = m.GetSuggestedMetLevel(c); } }, Place);
    Step("Nickname", (c, la) => c.ClearNickname(), p => p.Nickname);
    Step("Ability", (c, la) => c.RefreshAbility(c.AbilityNumber >> 1), p => At(S.Ability, p.Ability));
    Step("Ball", (c, la) => c.Ball = 4, p => At(BallNames, p.Ball));
    Step("Memories", (c, la) => { if (c is PK9 k9) k9.FixMemories(); else if (c is PK8 k8) k8.FixMemories(); else if (c is PK7 k7) k7.FixMemories(); else if (c is PK6 k6) k6.FixMemories(); }, p => "");
    return (cur, changes);
}
app.MapPost("/legalize/{id}", async (string id, bool? apply, IHttpClientFactory f) =>
{
    var pk = Load(id);
    if (pk == null) return Results.NotFound();
    var before = new LegalityAnalysis(pk);
    if (before.Valid) return Results.Ok(new { already = true, legal = true, changes = Array.Empty<string>(), remaining = "", applied = false });
    var (fixedPk, changes) = Legalize(pk);
    var after = new LegalityAnalysis(fixedPk);
    var better = changes.Count > 0 && Problems(after) < Problems(before);
    object? push = null;
    if (apply == true && better)
    {
        await File.WriteAllBytesAsync(Path.Combine(outDir, SafeId(id)), Stored(fixedPk));
        push = await PushToVault(f);
    }
    return Results.Ok(new { already = false, legal = after.Valid, changes, problemsBefore = Problems(before), problemsAfter = Problems(after),
        remaining = after.Valid ? "" : after.Report(), applied = apply == true && better, push });
});

app.Run();


record CreateRequest(string Species, int? Level, string? Version, bool? Shiny, string? Nature, string[]? Moves,
    string? Nickname, string? HeldItem, int? Form, string? Ot, bool? Push, bool? AllowIllegal, string? Ability, string? Ball);
record EditRequest(int? Level, string? Nickname, string? Nature, bool? Shiny, string[]? Moves, string? HeldItem, int[]? Ivs);
record GameDef(string Code, GameVersion Version, int Gen, string Name);
