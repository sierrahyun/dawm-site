"""새 제품 배치를 data/*.json 에 더한다: python3 add_products.py products_src3 ing_src3 2026-12-25"""
import json, re, sys
sys.path.insert(0, '.')
src, ingsrc, checked = sys.argv[1], sys.argv[2], sys.argv[3]
P = __import__(src).__dict__[[k for k in __import__(src).__dict__ if re.fullmatch(r'P\d*', k)][0]]
m = __import__(ingsrc); ALIAS = getattr(m, [k for k in dir(m) if k.startswith('ALIAS')][0]); K = getattr(m, [k for k in dir(m) if re.fullmatch(r'K\d*', k)][0])
slug = lambda s: re.sub(r'[^a-z0-9]+', '-', s.lower()).strip('-')
I = json.load(open('../data/ingredients.json')); PR = json.load(open('../data/products.json'))
byid = {i['id']: i for i in I}; idx = {x.lower(): i['id'] for i in I for x in i['inci']}
for inci, iid in ALIAS.items():
    if inci.lower() in idx: continue
    byid[iid]['inci'].append(inci); idx[inci.lower()] = iid
added = 0
for inci, (ko, g, role, tags) in K.items():
    if inci.lower() in idx: continue
    d = dict(id='x-' + slug(inci), ko=ko, inci=[inci], group=g, role=role, desc='', good='', caution='', tags=tags, tier='B', concepts=[])
    assert d['id'] not in byid, d['id']
    I.append(d); byid[d['id']] = d; idx[inci.lower()] = d['id']; added += 1
have = {p['id'] for p in PR}; tags = {p['tag'] for p in PR}
norm = lambda s: re.sub(r'[\s()·\-]', '', s).lower(); names = {norm(p['brand'] + p['name']) for p in PR}
for p in P:
    assert p['id'] not in have and p['tag'] not in tags, p['id']
    assert norm(p['brand'] + p['name']) not in names, ('같은 제품이 이미 있음', p['id'])
    lst = [x.strip() for x in p['inci'].split(', ')]
    miss = [x for x in lst if x.lower() not in idx]
    assert not miss, (p['id'], miss)
    q = {k: v for k, v in p.items() if k != 'inci'}
    q.update(checked=checked, inci=lst, ing=[idx[x.lower()] for x in lst])
    PR.append(q)
for n, o in [('ingredients', I), ('products', PR)]:
    json.dump(o, open(f'../data/{n}.json', 'w'), ensure_ascii=False, separators=(',', ':'))
print('ingredients +%d -> %d, products +%d -> %d' % (added, len(I), len(P), len(PR)))
