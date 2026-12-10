import json,re,unicodedata
F=json.load(open('forms.json')); V=json.load(open('varieties.json')); T=json.load(open('home-tree.json'))
have={int(n[:-4]) for n in T['home'] if re.fullmatch(r'\d+\.png',n)}
def norm(s): return re.sub(r'[^a-z0-9 ]','',unicodedata.normalize('NFKD',s.lower().replace('é','e')).encode('ascii','ignore').decode().replace('-',' ').replace("'",''))
STOP={'form','forme','mode','cloak','size','rotation','style','breed','face','pattern','mask','trim','flower','type','normal','plumage'}
ALIAS={'galar':'galar','alola':'alola','hisui':'hisui','paldea':'paldea','mega x':'mega x','mega y':'mega y'}
dash={n[:-4] for n in T['home'] if '-' in n and n.endswith('.png')}
def slug(fn):
    t=fn.replace('!','exclamation').replace('?','question')
    t=norm(t); t=re.sub(r'\s+','-',t.strip()); return t
m={}; unm=[]; cosm=[]
for s in range(1,1026):
    v=V[str(s)]['v']; dflt=[x for x in v if x[2]][0]
    m[str(s)]=dflt[1] if str(s) not in m else m[str(s)]
    forms=F.get(str(s))
    if not forms: continue
    sname=dflt[0]
    sfx=[]
    for name,pid,d in v:
        if d: continue
        suf=name[len(sname.split('-')[0]):] if name.startswith(sname.split('-')[0]) else name
        sfx.append((norm(suf.replace('-',' ')).strip(),pid,name))
    for i,fn in enumerate(forms):
        sl=slug(fn)
        hit=[f'{s}-{x}' for x in (sl,sl.replace('-drive',''),sl.replace('-forme',''),sl.replace('-form','')) if f'{s}-{x}' in dash]
        if hit: m[f'{s}f{i}' if i else f'{s}']=hit[0]; continue
        if i==0: continue
        n=norm(fn); toks=[t for t in n.split() if t not in STOP]
        cand=None
        # exact
        for sf,pid,nm in sfx:
            if sf==n or sf==' '.join(toks): cand=pid; break
        if cand is None and toks:
            hits=[(len(set(sf.split())-set(toks)),pid) for sf,pid,nm in sfx if all(t in sf.split() for t in toks)]
            if hits: cand=sorted(hits)[0][1]
        if cand is None and toks:
            hits=[(len(sf.split()),pid) for sf,pid,nm in sfx if any(t in sf.split() for t in toks) and 'mega' not in sf and 'gmax' not in sf]
            if len(hits)==1: cand=hits[0][1]
        if cand is not None: m[f'{s}f{i}']=cand
        else: unm.append((s,i,fn,[x[2] for x in sfx]))
json.dump(m,open('map.json','w'))
print(len(m),'unmatched',len(unm))
for u in unm: print(u)
