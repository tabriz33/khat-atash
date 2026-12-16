"""Build web/models.js from CC0 assets (JedBorseth/shooter: MakeHuman soldier + arms, Stein Games / 3dmodelscc0 weapons, Quaternius animations).

usage: python3 -I build_v4.py <tools_dir> <assets_files_dir> <jed_repo_dir> <out.js>
"""
import base64, io, json, re, sys
import numpy as np
from PIL import Image
sys.path.insert(0, sys.argv[1])
from glb import GLB
from rig import Rig, axis_angle, basis_from_y_z, unit

FILES, JED, OUT = sys.argv[2], sys.argv[3], sys.argv[4]
b64 = lambda a: base64.b64encode(np.ascontiguousarray(a).tobytes()).decode()
TURN = np.diag([-1., 1., -1.])

# ---------------- textures ----------------
TEX, TEXIDX = [], {}
def texture(path, size, q=80):
    key = (path, size)
    if key not in TEXIDX:
        im = Image.open(path).convert('RGB').resize((size, size), Image.LANCZOS)
        buf = io.BytesIO(); im.save(buf, 'JPEG', quality=q, optimize=True)
        TEXIDX[key] = len(TEX); TEX.append(base64.b64encode(buf.getvalue()).decode())
    return TEXIDX[key]

# ---------------- static models ----------------
def read_nodes(g, names, mats_tex):
    """merge the named mesh nodes; one sub-mesh per texture. mats_tex: material -> texture index or None (skip)"""
    subs = {}
    for i, nd in enumerate(g.j['nodes']):
        if nd.get('name') not in names or 'mesh' not in nd:
            continue
        M = g.node_world(i)
        for pr in g.j['meshes'][nd['mesh']]['primitives']:
            tex = mats_tex.get(g.j['materials'][pr['material']]['name'])
            if tex is None:
                continue
            a = pr['attributes']
            p = g.acc(a['POSITION']).astype(float) @ M[:3, :3].T + M[:3, 3]
            n = g.acc(a['NORMAL']).astype(float) @ np.linalg.inv(M[:3, :3])
            n /= np.linalg.norm(n, axis=1, keepdims=True).clip(1e-9)
            u = g.acc(a['TEXCOORD_0']).astype(float)
            t = g.acc(pr['indices'])[:, 0].astype(int)
            s = subs.setdefault(tex, [[], [], [], [], 0])
            s[0].append(p); s[1].append(n); s[2].append(u); s[3].append(t + s[4]); s[4] += len(p)
    out = []
    for tex, (P, N, U, T, _) in subs.items():
        P, N, U, T = (np.concatenate(x) for x in (P, N, U, T))
        assert len(P) < 65536 and abs(P).max() < 1.9 and abs(U).max() < 7.9
        out.append({'t': tex, 'p': b64(np.round(P * 16384).astype('<i2')), 'n': b64(np.round(N * 127).astype(np.int8)),
                    'u': b64(np.round(U * 4096).astype('<i2')), 'i': b64(T.astype('<u2'))})
    return out

def tri_count(subs): return sum(len(base64.b64decode(s['i'])) // 6 for s in subs)

W_DIR = FILES + '/weapons/'
import os
def wtex(d, name, size=512):
    p = f'{W_DIR}{d}/{name}.png'
    if not os.path.exists(p): p = f'{W_DIR}{d}/{d}_albedo.png'
    return texture(p, size)

WEAPON_SRC = {  # id: (dir, extra texture files, parts to skip for the view model)
    'm1911': 'pistol', 'tec9': 'bp9', 'mac10': 'cq10', 'mp5': 'pdw9', 'm870': 'm870', 'sg12': 'sg12',
    'ak47': 'ak47', 'm4': 'm4', 'ak12': 'kr12', 'm14': 'br3', 'dm7': 'dm7', 'm40': 'm40', 'rpk': 'lsw6'}
SKIP = ('Rounds', 'Spare', 'World', 'SightGlow', 'OpticRail')

def weapon(wid, d):
    g = GLB(f'{W_DIR}{d}/{d}.glb')
    base = f'{W_DIR}{d}/{d}_albedo.png'
    if not os.path.exists(base): base = W_DIR + 'ak47/ak47_albedo.png'   # the RPK is built on the AK
    mats = {'Weapon': texture(base, 512)}
    for m in g.j['materials']:
        n = m['name']
        if n == 'Cover': mats[n] = wtex(d if os.path.exists(f'{W_DIR}{d}/{d}_cover_albedo.png') else 'ak47', ('ak47' if not os.path.exists(f'{W_DIR}{d}/{d}_cover_albedo.png') else d) + '_cover_albedo', 256)
        elif n == 'Scope': mats[n] = wtex(d, d + '_scope_albedo', 256)
        elif n == 'Drum': mats[n] = wtex(d, d + '_drum_albedo', 256)
        elif n == 'Optics': mats[n] = texture(W_DIR + 'shared/optics_albedo.png', 128)
    names = [nd['name'] for nd in g.j['nodes'] if 'mesh' in nd and not any(k in nd['name'] for k in SKIP)]
    view = read_nodes(g, set(names), mats)
    world = read_nodes(g, {'World'}, mats)
    mk = json.load(open(f'{W_DIR}{d}/{d}.json'))['markers']
    return {'view': view, 'world': world, 'mk': mk}

def attachment(name, nodes, size):
    g = GLB(f'{W_DIR}{"suppressor" if name == "supp" else "optics"}/{ {"supp": "suppressor"}.get(name, name)}.glb')
    t = texture(f'{W_DIR}{"suppressor" if name == "supp" else "optics"}/{ {"supp": "suppressor"}.get(name, name)}_albedo.png', size)
    return {'view': read_nodes(g, set(nodes), {'Weapon': t}), 'world': read_nodes(g, {'World'} if name != 'supp' else set(nodes), {'Weapon': t})}

def knife():
    g = GLB(W_DIR + 'knife/knife.glb'); t = wtex('knife', 'knife_albedo', 256)
    v = read_nodes(g, {'Blade', 'Grip', 'Guard', 'Pommel'}, {'Weapon': t})
    return {'view': v, 'world': v, 'mk': {'GripRight': [0, 0, 0], 'GripLeft': [0, 0, 0]}}

def nade(d):
    g = GLB(f'{FILES}/equipment/{d}/{d}.glb'); t = texture(f'{FILES}/equipment/{d}/{d}_albedo.png', 256)
    v = read_nodes(g, {'Body', 'Spoon', 'Fuse', 'Pin'}, {'Weapon': t})
    return {'view': v, 'world': v, 'mk': {'GripRight': [0.0, 0.0, 0.0], 'GripLeft': [0, 0, 0]}}

# ---------------- hand poses ----------------
def ron(wid):
    f = {'m1911': 'm1911', 'tec9': 'bp9', 'mac10': 'cq10', 'mp5': 'pdw9', 'm870': 'm870', 'sg12': 'sg12', 'ak47': 'ak47', 'm4': 'm4',
         'ak12': 'kr12', 'm14': 'br3', 'dm7': 'dm7', 'm40': 'm40', 'rpk': 'lsw6'}[wid]
    s = '\n'.join(l for l in open(f'{JED}/godot/data/weapons/{f}.ron') if not l.strip().startswith('//'))
    out = {'rake': float(re.search(r'rake:\s*([\d.]+)', s).group(1))}
    for side in ('right', 'left'):
        m = re.search(r'hands: Some\(\((?:.|\n)*?' + side + r': \(fingers: \(((?:.|\n)*?)\), spread: Some\(\(([^)]*)\)\), seat: \(([^)]*)\)\)', s)
        if not m: continue
        nums = lambda t: [float(x) for x in re.findall(r'-?[\d.]+', t)]
        out[side] = (np.array(nums(m.group(1))).reshape(5, 3), nums(m.group(2)), np.array(nums(m.group(3))))
    return out

PISTOL_R = (np.array([[10, 20, 15], [70, 80, 45], [75, 80, 45], [80, 80, 45], [20, 30, 25]], float), [-6, -1, 4, 9, 55], np.zeros(3))
PISTOL_L = (np.array([[62, 68, 40], [66, 70, 42], [68, 70, 42], [70, 70, 42], [20, 25, 10]], float), [2, 3, 5, 8, 45], np.zeros(3))
FIST = (np.array([[70, 80, 45], [75, 85, 45], [80, 85, 45], [85, 85, 45], [25, 40, 35]], float), [-2, 0, 2, 4, 40], np.zeros(3))
RP, LP = np.array([0, .085, .035]), np.array([0, .07, .05])

def hands(rig, G, gunM, mk, hold, data, shoulders=None, only_right=False, knife=False):
    """put the hands of the rig on a weapon. gunM: weapon space -> rig world (4x4)"""
    R3, t = gunM[:3, :3], gunM[:3, 3]
    gr, gl = np.array(mk['GripRight'], float), np.array(mk['GripLeft'], float)
    rake = data.get('rake', 16.0) if hold != 'knife' else 0
    Hr = axis_angle([1, 0, 0], -rake) @ basis_from_y_z([-.02, .19, -.98], [-1, .04, .03])
    if hold == 'pistol':
        Hl = basis_from_y_z([.31, .11, -.95], [.65, .7, .29])
    elif hold == 'pump':
        Hl = axis_angle([0, 0, 1], -30) @ basis_from_y_z([.75, .05, -.66], [.15, .99, 0])
    else:
        Hl = basis_from_y_z([.75, .05, -.66], [.15, .99, 0])
    if knife: Hr = axis_angle([1, 0, 0], -90) @ axis_angle([1, 0, 0], 22) @ Hr
    fr = data.get('right', PISTOL_R if hold == 'pistol' else FIST)
    fl = data.get('left', PISTOL_L if hold == 'pistol' else FIST)
    sides = (('R', Hr, gr + fr[2], RP, fr, np.array([.5, -1, .3])), ('L', Hl, gl + fl[2], LP, fl, np.array([-.4, -1, .2])))
    if only_right: sides = sides[:1]
    for side, H, grip, palm, f, pole in sides:
        Hw = R3 @ H
        wrist = t + R3 @ (grip - H @ palm)
        if shoulders is not None:
            s0 = rig.pos(G, f'DEF-upper_arm_{side}')
            for k in rig.below(rig.J[f'DEF-upper_arm_{side}']): G[k][:3, 3] += wrist + shoulders[side] - s0
        rig.ik(G, side, wrist, pole if shoulders is not None else (R3 @ pole * [-1, 1, -1] if False else np.array([-.6 if side == 'R' else .6, -1, -.3])))
        rig.place_hand(G, side, Hw)
        rig.curl(G, side, f[0], f[1])
    return G

def holdOf(wid):
    return {'m1911': 'pistol', 'tec9': 'pistol', 'm870': 'pump', 'sg12': 'rifle'}.get(wid, 'rifle')

# ---------------- characters ----------------
C_DIR = FILES + '/characters/'
sol_glb = GLB(C_DIR + 'soldier/soldier.glb'); arm_glb = GLB(C_DIR + 'arms/arms.glb')
srig, arig = Rig(sol_glb), Rig(arm_glb)
assert srig.names == arig.names

def skin_mesh(g, mesh_name, keep_joint=None, ntop=3):
    """vertices with joints, weights, role, group; triangles. keep_joint(name)->bool culls triangles by dominant joint"""
    nd = next(n for n in g.j['nodes'] if n.get('name') == mesh_name)
    pr = g.j['meshes'][nd['mesh']]['primitives'][0]; a = pr['attributes']
    P = g.acc(a['POSITION']).astype(float); N = g.acc(a['NORMAL']).astype(float)
    U = g.acc(a['TEXCOORD_0']).astype(float); U2 = g.acc(a['TEXCOORD_1']).astype(float)
    Jn = g.acc(a['JOINTS_0']).astype(int); Wt = g.acc(a['WEIGHTS_0']).astype(float)
    T = g.acc(pr['indices'])[:, 0].astype(int).reshape(-1, 3)
    order = np.argsort(-Wt, axis=1)[:, :ntop]
    Jn, Wt = np.take_along_axis(Jn, order, 1), np.take_along_axis(Wt, order, 1)
    Wt /= Wt.sum(1, keepdims=True).clip(1e-9)
    role = np.round(U2[:, 0] * 16 - .5).astype(int); grp = np.round(U2[:, 1] * 16 - .5).astype(int)
    if keep_joint:
        ok = np.array([keep_joint(n) for n in g.names]); T = T[ok[Jn[:, 0][T]].all(1)]
    used = np.unique(T); remap = -np.ones(len(P), int); remap[used] = np.arange(len(used)); T = remap[T]
    P, N, U, Jn, Wt, role, grp = (x[used] for x in (P, N, U, Jn, Wt, role, grp))
    w8 = np.round(Wt * 255).astype(int); w8[:, 0] += 255 - w8.sum(1)
    assert len(P) < 65536 and abs(P).max() < 3.9
    return {'p': b64(np.round(P * 8192).astype('<i2')), 'n': b64(np.round(N * 127).astype(np.int8)),
            'u': b64(np.round(U * 32767).astype('<i2')), 'j': b64(Jn.astype(np.uint8)), 'w': b64(w8.astype(np.uint8)),
            'r': b64((role * 16 + grp).astype(np.uint8)), 'i': b64(T.reshape(-1).astype('<u2')), 'k': ntop}

arm_only = lambda n: any(k in n for k in ('forearm', 'hand', 'f_', 'thumb'))
soldier = skin_mesh(sol_glb, 'BodyFar'); soldier['t'] = texture(C_DIR + 'soldier/soldier_albedo.png', 1024, 82)
arms = skin_mesh(arm_glb, 'ArmsFP', arm_only, 4); arms['t'] = texture(C_DIR + 'arms/arms_albedo.png', 512, 82)

def frame_of(G, rig, turn):
    D = G @ rig.ibm
    if turn: D = np.einsum('ij,njk->nik', np.diag([-1., 1., -1., 1.]), D)
    return D[:, :3, :4].astype('<f4')

# first-person arms: one pose per weapon
FP = {}
def fp_pose(wid, mk, hold, data, **kw):
    G = arig.rest.copy()
    hands(arig, G, np.eye(4), mk, hold, data, shoulders={'R': np.array([.2, .18, .5]), 'L': np.array([-.28, .2, .35])}, **kw)
    FP[wid] = frame_of(G, arig, False)

# ---------------- build everything ----------------
WEAP = {}
for wid, d in WEAPON_SRC.items():
    WEAP[wid] = weapon(wid, d)
    print(wid, 'view', tri_count(WEAP[wid]['view']), 'world', tri_count(WEAP[wid]['world']), file=sys.stderr)
WEAP['knife'] = knife()
for k, d in (('he', 'frag'), ('flash', 'flash'), ('smoke', 'smoke')): WEAP[k] = nade(d)
WEAP['usp'] = {'alias': 'm1911', 'mk': WEAP['m1911']['mk']}   # the M1911 with a suppressor, added in the game
ATT = {'reddot': attachment('reddot', ['Body'], 128), 'acog': attachment('acog', ['Body', 'Eyepiece'], 256), 'supp': attachment('supp', ['Body'], 128)}

for wid, w in WEAP.items():
    mk = w['mk']
    if wid in WEAPON_SRC:
        fp_pose(wid, mk, holdOf(wid), ron(wid))
    elif wid == 'usp':
        fp_pose(wid, mk, 'pistol', ron('m1911'))
    elif wid == 'knife':
        fp_pose(wid, mk, 'knife', {}, only_right=True, knife=True)
    else:
        fp_pose(wid, mk, 'pistol', {'right': FIST}, only_right=True)

# third person clips
ANIM = {k: GLB(C_DIR + f'animations/{k}.glb') for k in ('ual1',)}
def anim_pose(name, t):
    a = ANIM['ual1']; Ga = a.pose(name, t)
    idx = {n: i for i, n in enumerate(a.names)}
    G = srig.rest.copy()
    for i, n in enumerate(srig.names):
        if n in idx: G[i] = Ga[idx[n]]
    return G

REF = {'rifle': np.array(WEAP['m4']['mk']['GripRight'], float), 'pistol': np.array(WEAP['m1911']['mk']['GripRight'], float)}
REFMK = {'rifle': WEAP['m4']['mk'], 'pistol': WEAP['m1911']['mk']}
ROT_Y180 = np.diag([-1., 1., -1., 1.])
DESIGN = {'rifle': np.array([-.10, 1.25, .08]), 'pistol': np.array([-.07, 1.36, .22])}
CHEST = srig.J['DEF-spine_003']

frames, clips = [], {}
gunm = {}

def held(G0, hold):
    """pose the arms of an animated frame onto a gun that follows the chest"""
    G = G0.copy()
    move = G[CHEST] @ np.linalg.inv(srig.rest[CHEST])
    design = np.eye(4); design[:3, 3] = DESIGN[hold]; design = design @ ROT_Y180
    ref = np.eye(4); ref[:3, 3] = -REF[hold]
    gm = move @ design @ ref
    hands(srig, G, gm, REFMK[hold], 'pistol' if hold == 'pistol' else 'rifle', ron('m1911') if hold == 'pistol' else ron('m4'))
    return G, (np.diag([-1., 1., -1., 1.]) @ gm)[:3, :4].astype('<f4')
table = {}
for cname, anim, n in (('aim', 'Idle_Loop', 1), ('run', 'Jog_Fwd_Loop', 12), ('crouch', 'Crouch_Idle_Loop', 1), ('sneak', 'Crouch_Fwd_Loop', 8)):
    dur = ANIM['ual1'].duration(anim)
    for hold in ('rifle', 'pistol'):
        clips[hold + '_' + cname] = [len(frames), n]
        for i in range(n):
            G, gm = held(anim_pose(anim, dur * i / n), hold)
            frames.append(frame_of(G, srig, True))
            for h2 in ('rifle', 'pistol'): gunm.setdefault('m_' + h2, []).append(gm if h2 == hold else np.zeros((3, 4), '<f4'))
# death: fall backwards from the idle pose
clips['death'] = [len(frames), 12]
G0 = anim_pose('Idle_Loop', 0)
for i in range(12):
    f = (i / 11) ** .7; ang = 88 * f
    G = G0.copy(); pivot = np.array([0, 0, -.1])
    R = axis_angle([1, 0, 0], -ang); M = np.eye(4); M[:3, :3] = R; M[:3, 3] = pivot - R @ pivot + [0, .12 * f, 0]
    frames.append(frame_of(np.einsum('ij,njk->nik', M, G), srig, True))
    for h in ('rifle', 'pistol'): gunm['m_' + h].append(np.zeros((3, 4), '<f4'))

out = {'weapons': WEAP, 'att': ATT, 'tex': TEX, 'soldier': soldier, 'arms': arms, 'joints': len(srig.names),
       'frames': b64(np.array(frames, '<f4')), 'clips': clips,
       'gunm': {h: b64(np.array(gunm['m_' + h], '<f4')) for h in ('rifle', 'pistol')},
       'refgrip': {h: REF[h].tolist() for h in REF},
       'fp': {k: b64(v) for k, v in FP.items()}}
with open(OUT, 'w') as f:
    f.write('/* generated by tools/build_v4.py. CC0 assets: soldier, arms and weapons from JedBorseth/shooter (MakeHuman, Stein Games, 3dmodelscc0), animations by Quaternius */\n')
    f.write('const MODELS=' + json.dumps(out, separators=(',', ':')) + ';\n')
print('bytes', len(open(OUT).read()), 'textures', len(TEX), 'frames', len(frames), file=sys.stderr)
