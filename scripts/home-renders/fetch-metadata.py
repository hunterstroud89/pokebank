# Step 1: list PokeAPI's Pokémon HOME render files (home-tree.json) and each species' varieties (varieties.json).
import json, urllib.request
from concurrent.futures import ThreadPoolExecutor
def get(u):
    for _ in range(4):
        try: return json.loads(urllib.request.urlopen(urllib.request.Request(u, headers={'User-Agent': 'pokebank-sprite-cache'}), timeout=60).read())
        except Exception as e: err = e
    raise err
def tree(sha): return get(f'https://api.github.com/repos/PokeAPI/sprites/git/trees/{sha}')
def sub(t, n): return tree([e for e in t['tree'] if e['path'] == n][0]['sha'])
x = tree('master')
for n in ['sprites', 'pokemon', 'other', 'home']: x = sub(x, n)
names = lambda t: [e['path'] for e in t['tree']]
sh = sub(x, 'shiny')
json.dump({'home': names(x), 'shiny': names(sh), 'female': names(sub(x, 'female')), 'shinyfemale': names(sub(sh, 'female'))}, open('home-tree.json', 'w'))
def sp(n):
    d = get(f'https://pokeapi.co/api/v2/pokemon-species/{n}')
    return n, [(v['pokemon']['name'], int(v['pokemon']['url'].rstrip('/').split('/')[-1]), v['is_default']) for v in d['varieties']], d['has_gender_differences']
with ThreadPoolExecutor(16) as ex: r = list(ex.map(sp, range(1, 1026)))
json.dump({str(n): {'v': v, 'g': g} for n, v, g in r}, open('varieties.json', 'w'))
