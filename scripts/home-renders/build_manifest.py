import json,re
exec(open('mapforms.py').read().split("json.dump(m,open('map.json'")[0])
by={ (v[0]):v[1] for s in V.values() for v in s['v'] }   # pokemon name -> id
over={}
def O(s,i,name):
    if name in by: over[f'{s}f{i}']=by[name]
for i,n in enumerate(['douse','shock','burn','chill'],1): over[f'649f{i}']='649-'+n if f'649-{n}' in dash else None
O(718,2,'zygarde-10-power-construct'); O(744,1,'rockruff-own-tempo'); O(710,3,'pumpkaboo-super'); O(711,3,'gourgeist-super')
for i,c in enumerate(['orange','yellow','green','blue','indigo','violet'],1):
    O(774,i,f'minior-{c}-meteor'); O(774,i+7,f'minior-{c}')
for s,n in [(678,'meowstic-female'),(876,'indeedee-female'),(902,'basculegion-female'),(916,'oinkologne-female')]: O(s,1,n)
for k,v in over.items():
    if v: m[k]=v
exact=dict(m)
# anything still unmapped but a non-default form of a species with a form list: fall back to the species' base render (cosmetic)
approx=[]
for s,forms in F.items():
    for i in range(1,len(forms)):
        k=f'{s}f{i}'
        if k not in m: m[k]=m[s]; approx.append(k)
def stem(x): return str(x)
mm={k:stem(v) for k,v in m.items()}
files=set(mm.values())
ok=[st for st in files if f'{st}.png' in set(T['home'])]
miss=[st for st in files if f'{st}.png' not in set(T['home'])]
sh={n[:-4] for n in T['shiny'] if n.endswith('.png')}; fe={n[:-4] for n in T['female'] if n.endswith('.png')}
sf={n[:-4] for n in T['shinyfemale'] if n.endswith('.png')}
man={'m':{k:v for k,v in mm.items() if v in ok},'s':sorted(x for x in ok if x in sh),'f':sorted(x for x in ok if x in fe),'sf':sorted(x for x in ok if x in sf),'a':sorted(k for k in approx if k in mm and mm[k] in ok)}
json.dump(man,open('manifest.json','w'),separators=(',',':'))
print('keys',len(man['m']),'files',len(ok),'missing files',len(miss),miss[:10],'approx(base fallback)',len(man['a']),'shiny',len(man['s']),'female',len(man['f']),'sf',len(man['sf']))
print('species without render:',[s for s in range(1,1026) if str(s) not in man['m']])
