import urllib.request, os, json, io, sys
from concurrent.futures import ThreadPoolExecutor
from PIL import Image
OUT=os.environ.get('OUT','sprites-home'); os.makedirs(OUT+'/shiny/female',exist_ok=True); os.makedirs(OUT+'/female',exist_ok=True)
man=json.load(open('manifest.json'))
stems=sorted(set(man['m'].values()))
jobs=[(st,'') for st in stems]+[(st,'shiny/') for st in man['s']]+[(st,'female/') for st in man['f']]+[(st,'shiny/female/') for st in man['sf']]
BASE='https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/other/home/'
UA={'User-Agent':'personal PokeBank sprite cache'}
def work(j):
    st,d=j; dest=f'{OUT}/{d}{st}.png'
    if os.path.exists(dest) and os.path.getsize(dest)>500: return j,'have',None
    for _ in range(3):
        try:
            b=urllib.request.urlopen(urllib.request.Request(BASE+d+st+'.png',headers=UA),timeout=40).read()
            im=Image.open(io.BytesIO(b)).convert('RGBA')
            bb=im.getchbbox() if hasattr(im,'getchbbox') else im.split()[-1].getbbox()
            im=im.resize((256,256),Image.LANCZOS); im.save(dest,optimize=True)
            return j,'ok',bb
        except Exception as e: err=str(e)
    return j,'fail',err
res=[]
with ThreadPoolExecutor(12) as ex:
    for n,r in enumerate(ex.map(work,jobs)):
        res.append(r)
        if n%300==0: print(n,len(jobs),flush=True)
json.dump([[a[0],a[1],b,c] for (a,b,c) in res],open('/tmp/fetch-home-result.json','w'))
print('ok',sum(1 for r in res if r[1]=='ok'),'have',sum(1 for r in res if r[1]=='have'),'fail',[r for r in res if r[1]=='fail'][:5])
