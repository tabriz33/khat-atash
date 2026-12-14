"""Draws the maps as grids and writes them (and the weapon zoom levels) into web/data.js.
'#' wall, '.' floor, 'c' low crate, 'C' tall stack. All layouts are original."""
import json, os, sys

def grid(w, h, rooms, walls=(), low=(), high=()):
    g = [['#'] * w for _ in range(h)]
    def fill(r, ch):
        x0, z0, x1, z1 = r
        for z in range(z0, z1 + 1):
            for x in range(x0, x1 + 1):
                g[z][x] = ch
    for r in rooms: fill(r, '.')
    for r in walls: fill(r, '#')
    for x, z in low: fill((x, z, x, z), 'c')
    for x, z in high: fill((x, z, x, z), 'C')
    return [''.join(r) for r in g]

def m(theme, w, h, sites, spawns, water=(), **kw):
    return {'w': w, 'h': h, 'g': grid(w, h, **kw), 'sites': sites, 'spawns': spawns, 'theme': theme, 'water': list(water)}

MAPS = {
    # desert town: long right lane, covered left tunnel, doors in the middle
    'kavir': m('desert', 34, 34,
        sites={'A': [25, 3, 30, 8], 'B': [3, 3, 8, 8]}, spawns={'T': [12, 28, 21, 31], 'C': [13, 2, 20, 5]},
        rooms=[(11, 27, 22, 32), (12, 1, 21, 6),                     # spawns
               (2, 2, 10, 10), (24, 2, 31, 10),                      # sites
               (10, 3, 12, 5), (21, 3, 24, 5),                       # spawn -> sites
               (27, 10, 31, 30), (22, 28, 31, 31),                   # long lane
               (2, 29, 11, 31), (2, 22, 5, 29), (2, 20, 9, 23), (3, 10, 6, 20),   # tunnel
               (15, 6, 18, 27), (13, 14, 20, 19),                    # middle
               (7, 15, 13, 17), (20, 11, 27, 13), (7, 8, 11, 9), (10, 9, 15, 11)],
        walls=[(15, 21, 15, 21), (18, 21, 18, 21), (27, 20, 28, 21), (4, 15, 4, 15)],
        low=[(4, 6), (8, 3), (26, 4), (29, 9), (16, 17), (29, 24), (30, 15), (14, 29), (6, 30), (19, 3)],
        high=[(5, 4), (6, 4), (27, 6), (28, 6), (13, 14), (20, 19), (31, 18), (27, 28)]),
    # old village: narrow lanes around a square with a well
    'dehkade': m('village', 32, 32,
        sites={'A': [23, 5, 28, 10], 'B': [3, 6, 8, 11]}, spawns={'T': [11, 26, 20, 29], 'C': [12, 2, 19, 4]},
        rooms=[(10, 25, 21, 30), (11, 1, 20, 5),
               (2, 5, 9, 12), (22, 4, 29, 11), (8, 2, 11, 4), (20, 2, 23, 5),
               (11, 12, 20, 19),                                     # square
               (14, 19, 17, 25), (15, 5, 16, 12),
               (3, 12, 5, 27), (3, 26, 10, 28), (26, 11, 28, 28), (21, 26, 28, 28),  # outer lanes
               (5, 15, 11, 16), (20, 15, 26, 16), (9, 8, 13, 9), (12, 9, 13, 12),
               (19, 7, 22, 8), (18, 8, 19, 12), (6, 21, 14, 22), (17, 22, 26, 23)],
        walls=[(15, 15, 16, 16)],
        low=[(4, 7), (7, 11), (24, 6), (28, 10), (12, 13), (19, 18), (3, 20), (28, 19), (13, 29), (18, 2)],
        high=[(3, 5), (29, 4), (11, 19), (20, 12), (5, 27), (26, 28)]),
    # jungle temple: a pool with two bridges and pillars
    'mabad': m('jungle', 32, 34,
        sites={'A': [23, 4, 28, 10], 'B': [3, 4, 8, 10]}, spawns={'T': [11, 29, 20, 31], 'C': [12, 2, 19, 4]},
        rooms=[(10, 28, 21, 32), (11, 1, 20, 6), (2, 3, 9, 11), (22, 3, 29, 11), (9, 4, 11, 6), (20, 4, 22, 6),
               (5, 13, 26, 24),                                      # courtyard
               (13, 24, 18, 28), (13, 6, 18, 13), (3, 11, 6, 30), (25, 11, 28, 30), (3, 28, 10, 30), (21, 28, 28, 30)],
        walls=[(9, 16, 10, 17), (21, 16, 22, 17), (9, 21, 10, 22), (21, 21, 22, 22), (3, 20, 3, 21), (28, 20, 28, 21)],
        low=[(4, 6), (7, 9), (24, 5), (27, 9), (15, 9), (7, 14), (24, 23), (14, 26), (26, 16), (4, 24)],
        high=[(2, 3), (29, 3), (16, 18), (15, 18), (12, 30), (19, 2)],
        water=[(11, 16, 13, 21), (18, 16, 20, 21)]),
    # small frozen arena for quick fights
    'yakh': m('snow', 24, 24,
        sites={'A': [17, 3, 20, 6], 'B': [3, 3, 6, 6]}, spawns={'T': [8, 19, 15, 21], 'C': [8, 2, 15, 4]},
        rooms=[(2, 2, 21, 21)],
        walls=[(6, 8, 7, 9), (16, 8, 17, 9), (6, 14, 7, 15), (16, 14, 17, 15), (11, 11, 12, 12)],
        low=[(10, 6), (13, 6), (10, 17), (13, 17), (4, 11), (19, 12), (9, 11), (14, 12)],
        high=[(3, 11), (20, 12), (11, 8), (12, 15), (2, 2), (21, 2), (2, 21), (21, 21)]),
}
ZOOM = {'pistol': 1.4, 'smg': 1.5, 'shotgun': 1.3, 'rifle': 1.7, 'heavy': 1.6}

def check(k, mp):
    g = mp['g']
    seen, todo = set(), [(mp['spawns']['T'][0], mp['spawns']['T'][1])]
    while todo:
        x, z = todo.pop()
        if (x, z) in seen or g[z][x] != '.':
            continue
        seen.add((x, z))
        todo += [(x + 1, z), (x - 1, z), (x, z + 1), (x, z - 1)]
    for name, r in [*mp['sites'].items(), *mp['spawns'].items()]:
        cells = [(x, z) for x in range(r[0], r[2] + 1) for z in range(r[1], r[3] + 1) if g[z][x] == '.']
        assert cells and all(c in seen for c in cells), (k, name, 'not reachable')
    cut = sum(r.count('.') for r in g) - len(seen)
    assert cut == 0, (k, cut, 'closed-off floor cells')

here = os.path.dirname(os.path.abspath(__file__))
path = os.path.join(here, '..', 'web', 'data.js')
src = open(path, encoding='utf-8').read()
head, body = src.split('const DATA=', 1)
data, end = json.JSONDecoder().raw_decode(body)
data['MAPS']['bazaar']['theme'] = 'desert'
data['MAPS']['anbar']['theme'] = 'steel'
for k, mp in MAPS.items():
    check(k, mp)
    data['MAPS'][k] = mp
for w in data['WEAPONS'].values():
    if w['cat'] in ZOOM and not w['zoom']:
        w['zoom'] = ZOOM[w['cat']]
open(path, 'w', encoding='utf-8').write(head + 'const DATA=' + json.dumps(data, ensure_ascii=False, separators=(',', ':')) + body[end:])
for k, mp in MAPS.items():
    print(k); print('\n'.join(mp['g']))
