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

object Describe(PKM pk, string? id = null)
{
    var la = new LegalityAnalysis(pk);
    return new
    {
        id,
        file = id,
        species = pk.Species,
        speciesName = S.specieslist[pk.Species],
        form = pk.Form,
        nickname = pk.Nickname,
        level = pk.CurrentLevel,
        shiny = pk.IsShiny,
        gender = pk.Gender,
        nature = S.natures[(int)pk.Nature],
        ability = S.abilitylist[pk.Ability],
        heldItem = pk.HeldItem == 0 ? null : S.itemlist[pk.HeldItem],
        moves = new[] { pk.Move1, pk.Move2, pk.Move3, pk.Move4 }.Where(m => m != 0).Select(m => S.movelist[m]).ToArray(),
        ivs = new[] { pk.IV_HP, pk.IV_ATK, pk.IV_DEF, pk.IV_SPA, pk.IV_SPD, pk.IV_SPE },
        evs = new[] { pk.EV_HP, pk.EV_ATK, pk.EV_DEF, pk.EV_SPA, pk.EV_SPD, pk.EV_SPE },
        stats = new[] { pk.Stat_HPMax, pk.Stat_ATK, pk.Stat_DEF, pk.Stat_SPA, pk.Stat_SPD, pk.Stat_SPE },
        types = new[] { pk.PersonalInfo.Type1, pk.PersonalInfo.Type2 }.Distinct().Select(t => S.types[t]).ToArray(),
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
        var ids = moves.Take(4).Select(m => FindIndex(S.movelist, m, "move")).ToList();
        while (ids.Count < 4) ids.Add(0);
        pk.SetMoves(ids.ToArray());
    }
    pk.HealPP();
}

void ApplyEdits(PKM pk, EditRequest r)
{
    if (r.Level is int lv) pk.CurrentLevel = (byte)Math.Clamp(lv, 1, 100);
    if (!string.IsNullOrWhiteSpace(r.Nickname)) { pk.SetNickname(r.Nickname); }
    if (!string.IsNullOrWhiteSpace(r.Nature)) { var n = (Nature)FindIndex(S.natures, r.Nature, "nature"); pk.Nature = n; }
    if (!string.IsNullOrWhiteSpace(r.HeldItem)) pk.HeldItem = FindIndex(S.itemlist, r.HeldItem, "item");
    if (r.Shiny == true && !pk.IsShiny) pk.SetShiny();
    if (r.Shiny == false && pk.IsShiny) pk.SetPIDGender(pk.Gender);
    if (r.Moves is { Length: > 0 }) ApplyMoves(pk, r.Moves);
    if (r.Ivs is { Length: 6 }) pk.SetIVs(r.Ivs);
    pk.ResetPartyStats();
    pk.RefreshChecksum();
}

(PKM pk, string method) Generate(CreateRequest r)
{
    var ver = ParseVersion(r.Version);
    var species = FindIndex(S.specieslist, r.Species, "species");
    if (species == 0) throw new ArgumentException("species is required");
    var level = (byte)Math.Clamp(r.Level ?? 5, 1, 100);
    var sav = BlankSaveFile.Get(ver);
    var tr = new SimpleTrainerInfo(ver) { OT = r.Ot ?? "Hunter", TID16 = 12345, SID16 = 54321, Language = (int)LanguageID.English };

    Nature nature = string.IsNullOrWhiteSpace(r.Nature) ? Nature.Random : (Nature)FindIndex(S.natures, r.Nature, "nature");
    var criteria = EncounterCriteria.Unrestricted with
    {
        Nature = nature,
        Shiny = r.Shiny == true ? Shiny.Always : Shiny.Random,
    };

    var template = EntityBlank.GetBlank(sav);
    template.Species = species;
    template.Form = (byte)(r.Form ?? 0);
    var encs = EncounterMovesetGenerator.GenerateEncounters(template, tr, ReadOnlyMemory<ushort>.Empty, ver).ToList();
    int Rank(IEncounterInfo e) => e is MysteryGift ? 3 : e.GetType().Name.Contains("Trade") ? 2 : e.LevelMin <= level ? 0 : 1;
    var ordered = encs.Where(e => !e.IsEgg && e.Species == species).OrderBy(Rank).ThenBy(e => e.LevelMin).Take(40);
    (PKM pk, string m, bool valid, bool lvlOk)? best = null;
    foreach (var enc in ordered)
    {
        try
        {
            var pk = enc.ConvertToPKM(tr, criteria);
            if (pk.IsEgg) continue;
            if (pk.MetLevel <= level) pk.CurrentLevel = level;
            if (r.Shiny == true && !pk.IsShiny) pk.SetShiny();
            if (r.Moves is { Length: > 0 }) ApplyMoves(pk, r.Moves);
            if (!string.IsNullOrWhiteSpace(r.Nickname)) pk.SetNickname(r.Nickname);
            if (!string.IsNullOrWhiteSpace(r.HeldItem)) pk.HeldItem = FindIndex(S.itemlist, r.HeldItem, "item");
            pk.ResetPartyStats();
            pk.RefreshChecksum();
            var valid = new LegalityAnalysis(pk).Valid;
            var lvlOk = pk.CurrentLevel == level;
            var m = $"encounter:{enc.GetType().Name} (lv {enc.LevelMin}-{enc.LevelMax})";
            if (valid && lvlOk) return (pk, m);
            if (best == null || (valid && !best.Value.valid)) best = (pk, m, valid, lvlOk);
        }
        catch { /* try next encounter */ }
    }
    if (best is { } b && (b.valid || r.AllowIllegal != false)) return (b.pk, b.m + (b.lvlOk ? "" : " [requested level below lowest legal encounter]"));
    // Fallback: simple blank-entity generator (may not be legal)
    var fb = EntityBlank.GetBlank(sav);
    fb.Species = species; fb.Form = (byte)(r.Form ?? 0);
    fb.Version = ver; fb.Language = (int)LanguageID.English;
    fb.OriginalTrainerName = tr.OT; fb.TID16 = tr.TID16; fb.SID16 = tr.SID16;
    fb.ClearNickname();
    fb.PID = Util.Rand32(); fb.EncryptionConstant = Util.Rand32();
    fb.Nature = nature == Nature.Random ? (Nature)Util.Rand.Next(25) : nature;
    fb.RefreshAbility(0);
    fb.MetLevel = level; fb.CurrentLevel = level;
    fb.SetRandomIVs();
    if (r.Shiny == true) fb.SetShiny();
    ApplyMoves(fb, r.Moves);
    fb.ResetPartyStats(); fb.RefreshChecksum();
    return (fb, "fallback:blank");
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
    endpoints = new[] { "GET /health", "GET /species", "GET /pkm", "GET /pkm/{id}", "GET /pkm/{id}/file", "POST /create", "PATCH /pkm/{id}", "DELETE /pkm/{id}", "POST /push", "GET/PUT /meta", "POST /import?name=&box=", "PUT /pkm/{id}/markings", "GET /export?path=", "GET /export-save?save=&box=&slot=" } });
app.MapGet("/health", () => Results.Ok(new { ok = true }));
app.MapGet("/species", () => S.specieslist.Select((n, i) => new { id = i, name = n }).Skip(1).Where(x => x.id <= 1025));
app.MapGet("/names", () => new { species = S.specieslist, moves = S.movelist, natures = S.natures.Take(25), types = S.types, items = S.itemlist, abilities = S.abilitylist });
app.MapGet("/natures", () => S.natures.Take(25));

app.MapGet("/pkm", () => Directory.GetFiles(outDir).Select(p => { try { var pk = Load(Path.GetFileName(p)); return pk == null ? null : Describe(pk, Path.GetFileName(p)); } catch { return null; } }).Where(x => x != null));
app.MapGet("/pkm/{id}", (string id) => Load(id) is { } pk ? Results.Ok(Describe(pk, SafeId(id))) : Results.NotFound());
app.MapGet("/pkm/{id}/file", (string id) => { var p = Path.Combine(outDir, SafeId(id)); return File.Exists(p) ? Results.File(File.ReadAllBytes(p), "application/octet-stream", SafeId(id)) : Results.NotFound(); });

app.MapPost("/create", async (CreateRequest r, IHttpClientFactory f) =>
{
    try
    {
        var (pk, method) = Generate(r);
        var id = $"{S.specieslist[pk.Species].ToLowerInvariant().Replace(' ', '-')}-{Guid.NewGuid().ToString("N")[..8]}.{pk.Extension}";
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
    var name = $"{S.specieslist[pk.Species].ToLowerInvariant().Replace(' ', '-')}-{pk.PID:x8}.{pk.Extension}";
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
    var id = $"{S.specieslist[pk.Species].ToLowerInvariant().Replace(' ', '-')}-{Guid.NewGuid().ToString("N")[..8]}.{ext}";
    await File.WriteAllBytesAsync(Path.Combine(outDir, id), Stored(pk));
    var push = await PushToVault(f, id, string.IsNullOrWhiteSpace(box) ? null : box);
    return Results.Ok(new { pokemon = Describe(pk, id), push });
}).DisableAntiforgery();

app.Run();

record CreateRequest(string Species, int? Level, string? Version, bool? Shiny, string? Nature, string[]? Moves,
    string? Nickname, string? HeldItem, int? Form, string? Ot, bool? Push, bool? AllowIllegal);
record EditRequest(int? Level, string? Nickname, string? Nature, bool? Shiny, string[]? Moves, string? HeldItem, int[]? Ivs);
