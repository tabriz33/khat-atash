"""Convert Quaternius CC0 models into web/models.js (compact binary inside JS).

usage: python3 -I build_models.py <tools_dir> <soldier-swat.glb> <quaternius-stage/models> <out.js>
"""
import base64, json, re, sys
import numpy as np
sys.path.insert(0, sys.argv[1])
import usda
from glb import GLB

GLB_PATH, SRC, OUT = sys.argv[2], sys.argv[3], sys.argv[4]
g = GLB(GLB_PATH)
NAMES = g.names
J = {n: i for i, n in enumerate(NAMES)}
PARENT = [NAMES.index(g.j['nodes'][g.parent[i]]['name'].replace('.', '_'))
          if g.j['nodes'][g.parent[i]].get('name', '').replace('.', '_') in J else -1 for i in g.joints]
# world transform of the armature node: takes mesh space to the upright, metre-sized bind pose
_root = g.joints[J['Root']]
ARMATURE = g.node_world(g.parent[_root])
BIND = ARMATURE @ np.linalg.inv(g.ibm)
UNBIND = np.linalg.inv(BIND)
b64 = lambda a: base64.b64encode(np.ascontiguousarray(a).tobytes()).decode()
unit = lambda v: v / np.linalg.norm(v, axis=-1, keepdims=True).clip(1e-9)

# ---------- posing ----------
def below(j):
    out = [j]
    for i, p in enumerate(PARENT):
        if p in out and i not in out:
            out.append(i)
    changed = True
    while changed:
        changed = False
        for i, p in enumerate(PARENT):
            if p in out and i not in out:
                out.append(i); changed = True
    return out

def turn(G, joints, R, pivot):
    M = np.eye(4); M[:3, :3] = R; M[:3, 3] = pivot - R @ pivot
    G[joints] = M @ G[joints]

def between(a, b):
    a, b = unit(a), unit(b)
    v, c = np.cross(a, b), float(a @ b)
    if c < -.9999:
        return -np.eye(3)
    K = np.array([[0, -v[2], v[1]], [v[2], 0, -v[0]], [-v[1], v[0], 0]])
    return np.eye(3) + K + K @ K / (1 + c)

def ik(G, upper, lower, end_local, target, pole):
    """two-bone solve: bend upper/lower so that the point end_local of lower reaches target"""
    end = lambda: (G[lower] @ np.append(end_local, 1))[:3]
    s, e, w = G[upper][:3, 3].copy(), G[lower][:3, 3].copy(), end()
    a, b = np.linalg.norm(e - s), np.linalg.norm(w - e)
    d = target - s
    L = np.clip(np.linalg.norm(d), abs(a - b) + 1e-3, a + b - 1e-3)
    d = unit(d)
    x = (a * a - b * b + L * L) / (2 * L)
    side = unit(pole - d * (pole @ d))
    new_e = s + d * x + side * np.sqrt(max(a * a - x * x, 0))
    turn(G, below(upper), between(e - s, new_e - s), s)
    e = G[lower][:3, 3].copy()
    turn(G, below(lower), between(end() - e, s + d * L - e), e)

REST = g.pose('Idle_Gun', 0)
ANKLE = {s: (np.linalg.inv(BIND[J['LowerLeg_' + s]]) @ BIND[J['Foot_' + s]][:, 3])[:3] for s in 'LR'}
ORIGIN = np.zeros(3)

# right hand / left hand targets, in the model's own space (faces +z, right hand at -x)
HOLDS = {
    'rifle': (np.array([-.11, 1.29, .17]), np.array([-.03, 1.33, .44])),
    'pistol': (np.array([-.04, 1.40, .44]), np.array([.02, 1.37, .42])),
}
# from the middle of the right palm to the centre of the grip
GRIP = np.array([.025, .012, .012])

def axis_turn(axis, deg):
    x, y, z = unit(axis)
    K = np.array([[0, -z, y], [z, 0, -x], [-y, x, 0]])
    a = np.radians(deg)
    return np.eye(3) + np.sin(a) * K + (1 - np.cos(a)) * K @ K

def orient(G, side, fingers, thumb):
    """turn the hand so the fingers and the thumb side point the given ways"""
    w = G[J['Wrist_' + side]][:3, 3].copy()
    at = lambda n: G[J[n + '_' + side]][:3, 3]
    def frame(a, b):
        a = unit(a); b = unit(b - a * (a @ b))
        return np.stack([a, b, np.cross(a, b)], 1)
    now = frame(at('Middle2') - w, at('Index2') - at('Pinky2'))
    turn(G, below(J['Wrist_' + side]), frame(np.array(fingers, float), np.array(thumb, float)) @ now.T, w)

def curl(G, side, palm):
    """close the fingers of one hand towards the direction of the palm"""
    # joint 1 is inside the palm, 2 is the knuckle, 3 the middle of the finger
    for finger, angles in (('Index', (0, 40, 55)), ('Middle', (0, 75, 85)), ('Ring', (0, 80, 85)),
                           ('Pinky', (0, 85, 80)), ('Thumb', (10, 35))):
        for k, deg in enumerate(angles, 1):
            a, b = J.get(f'{finger}{k}_{side}'), J.get(f'{finger}{k + 1}_{side}')
            if a is None or b is None:
                continue
            d = G[b][:3, 3] - G[a][:3, 3]
            axis = np.cross(unit(d), palm)
            if np.linalg.norm(axis) > .05:
                turn(G, below(a), axis_turn(axis, deg), G[a][:3, 3].copy())

# elbow directions: seen by others, and seen by the player himself (arms enter from below)
ELBOWS = (np.array([-1., -.7, -.2]), np.array([1., -.7, -.1]))
FIRST_PERSON = (np.array([-.45, -1., -.3]), np.array([.15, -1., -.2]))

def arms(G, hold, shift, elbows=ELBOWS):
    r, l = HOLDS[hold]
    ik(G, J['UpperArm_R'], J['LowerArm_R'], wrist_end('R'), r + shift, elbows[0])
    ik(G, J['UpperArm_L'], J['LowerArm_L'], wrist_end('L'), l + shift, elbows[1])
    orient(G, 'R', (.3, -.12, 1.), (0, 1, 0))
    curl(G, 'R', np.array([1., 0, 0]))
    if hold == 'rifle':      # left palm up under the handguard
        orient(G, 'L', (-.75, .05, .65), (.55, .25, .8))
        curl(G, 'L', np.array([0., 1, 0]))
    else:                    # left hand wraps the right one
        orient(G, 'L', (-.35, -.15, 1.), (0, 1, .2))
        curl(G, 'L', np.array([-1., 0, 0]))
    # the grip of the gun sits in the middle of the right hand
    return (G[J['Wrist_R']][:3, 3] + G[J['Middle2_R']][:3, 3]) / 2 + GRIP

def wrist_end(s):
    return (np.linalg.inv(BIND[J['LowerArm_' + s]]) @ BIND[J['Wrist_' + s]][:, 3])[:3]

def standing(G, hold):
    """upper body follows the torso bob of the current frame, not the arm swing"""
    shift = (G[J['Torso']][:3, 3] - REST[J['Torso']][:3, 3]) * np.array([.3, .6, .5])
    return arms(G, hold, shift)

def crouched(G, hold, phase=None):
    drop = .42
    run = g.pose('Run', phase) if phase is not None else None
    feet = {}
    for s, x in (('L', 1), ('R', -1)):
        if run is None:
            feet[s] = (G[J['LowerLeg_' + s]] @ np.append(ANKLE[s], 1))[:3] + np.array([x * .04, 0, .12 if s == 'L' else -.22])
        else:
            a = (run[J['LowerLeg_' + s]] @ np.append(ANKLE[s], 1))[:3]
            feet[s] = np.array([a[0], .08 + (a[1] - .08) * .45, a[2] * .6])
    body = below(J['Body'])
    body = [i for i in body if not NAMES[i].startswith(('Foot', 'PT'))]
    G[body, 1, 3] -= drop
    for s, x in (('L', 1), ('R', -1)):
        ik(G, J['UpperLeg_' + s], J['LowerLeg_' + s], ANKLE[s], feet[s], np.array([x * .15, .1, 1.]))
        move = feet[s] - G[J['Foot_' + s]][:3, 3]
        G[below(J['Foot_' + s]), :3, 3] += move
    pivot = G[J['Abdomen']][:3, 3].copy()
    turn(G, below(J['Abdomen']), usda.rot(0, 14)[:3, :3], pivot)
    return arms(G, hold, np.array([0, -drop - .02, .07]))

TURN = np.diag([-1., 1., -1., 1.])          # game models face -z
frames, anchors, clips = [], [], {}

def add(G, anchor):
    D = TURN @ G @ UNBIND
    frames.append(D[:, :3, :4])
    anchors.append([round(float(v), 3) for v in (TURN[:3, :3] @ anchor)])

def clip(name, poses):
    clips[name] = [len(frames), len(poses)]
    for G, a in poses:
        add(G, a)

run_len = g.duration('Run')
for hold in HOLDS:
    G = g.pose('Idle_Gun', 0); clip(hold + '_aim', [(G, standing(G, hold))])
    seq = []
    for i in range(12):
        G = g.pose('Run', run_len * i / 12); seq.append((G, standing(G, hold)))
    clip(hold + '_run', seq)
    G = g.pose('Idle_Gun', 0); clip(hold + '_crouch', [(G, crouched(G, hold))])
    seq = []
    for i in range(8):
        G = g.pose('Idle_Gun', 0); seq.append((G, crouched(G, hold, run_len * i / 8)))
    clip(hold + '_sneak', seq)
death = g.duration('Death')
for hold in HOLDS:
    G = g.pose('Idle_Gun', 0); clip(hold + '_view', [(G, arms(G, hold, np.zeros(3), FIRST_PERSON))])
clip('death', [(g.pose('Death', death * i / 11), ORIGIN) for i in range(12)])

# ---------- characters ----------
def pack_character(pts, nrm, joints, weights, tri, colors_per_tri):
    """one entry per unique (point, normal, colour)"""
    order = np.argsort(-weights, axis=1)[:, :3]
    joints = np.take_along_axis(joints, order, 1); weights = np.take_along_axis(weights, order, 1)
    weights = weights / weights.sum(1, keepdims=True).clip(1e-9)
    palette, seen, verts, idx = [], {}, [], []
    for t in range(len(tri)):
        col = tuple(int(x) for x in np.round(np.clip(colors_per_tri[t], 0, 1) * 255))
        if col not in palette:
            palette.append(col)
        ci = palette.index(col)
        for k in range(3):
            p = int(tri[t, k]); n = tuple(np.round(nrm[t, k] * 127).astype(int))
            key = (p, n, ci)
            if key not in seen:
                seen[key] = len(verts); verts.append((p, n, ci))
            idx.append(seen[key])
    assert len(verts) < 65536
    ids = np.array([v[0] for v in verts])
    w8 = np.round(weights[ids] * 255).astype(int)
    w8[:, 0] += 255 - w8.sum(1)
    return {'pos': b64(np.round(pts[ids] * 8192).astype('<i2')),
            'nrm': b64(np.array([v[1] for v in verts], np.int8)),
            'col': b64(np.array([v[2] for v in verts], np.uint8)),
            'jnt': b64(joints[ids].astype(np.uint8)), 'wgt': b64(w8.astype(np.uint8)),
            'idx': b64(np.array(idx, '<u2')), 'palette': palette}

def swat():
    P, N, Jt, W, T, M, _ = g.mesh()
    mats = {m['name']: np.array(m['pbrMetallicRoughness'].get('baseColorFactor', [.8] * 4)[:3]) for m in g.j['materials']}
    tint = {'Swat': (.20, .29, .44), 'Swat_Black': (.12, .14, .19), 'Visor': (.05, .08, .12)}   # police blue
    col = [np.array(tint[m]) if m in tint else usda.srgb(mats[m]) for m in M]
    P = P @ ARMATURE[:3, :3].T + ARMATURE[:3, 3]
    N = unit(N @ np.linalg.inv(ARMATURE[:3, :3]))
    return pack_character(P, N[T], Jt, W, T, col)

def adventurer():
    r = usda.parse(SRC + '/UltimateModularCharacters/SK_Adventurer.usda')
    mats = usda.materials(r)
    skel = next(p for p in r.walk() if p.kind == 'Skeleton')
    paths = re.findall(r'"([^"]+)"', skel.attrs['joints'])
    names = [x.split('/')[-1] for x in paths]

    def nearest(path):
        """this joint in the glb rig; extra joints (hands, tips) follow their closest ancestor"""
        for n in reversed(path.split('/')):
            n = 'Wrist' + n[4:] if n.startswith('Hand_') else n
            if n in J:
                return J[n]
        return J['Root']
    bind = usda.nums(skel.attrs['bindTransforms']).reshape(-1, 4, 4).transpose(0, 2, 1)
    # similarity transform from this file's skeleton space to the glb bind space
    pairs = [(bind[i][:3, 3], BIND[J[n]][:3, 3]) for i, n in enumerate(names) if n in J]
    A = np.array([a for a, _ in pairs]); B = np.array([b for _, b in pairs])
    a0, b0 = A - A.mean(0), B - B.mean(0)
    U, S, Vt = np.linalg.svd(b0.T @ a0)
    fix = np.diag([1, 1, np.sign(np.linalg.det(U @ Vt))])
    R = U @ fix @ Vt
    s = (S * np.diag(fix)).sum() / (a0 ** 2).sum()
    t = B.mean(0) - s * R @ A.mean(0)
    err = np.linalg.norm(s * A @ R.T + t - B, axis=1)
    assert np.median(err) < .03 and err.max() < .25, ('skeletons differ', np.median(err), err.max())
    tint = {'Skin': (.72, .52, .38)}
    pts, nrm, jts, wts, tri, col, base = [], [], [], [], [], [], 0
    for p in r.walk():
        if p.kind != 'Mesh':
            continue
        v, tr, tn, tm = usda.mesh_data(p, mats)
        M = usda.nums(p.attrs['primvars:skel:geomBindTransform']).reshape(4, 4).T
        v = v @ M[:3, :3].T + M[:3, 3]
        ji = usda.nums(p.attrs['primvars:skel:jointIndices'], int).reshape(len(v), -1)
        jw = usda.nums(p.attrs['primvars:skel:jointWeights']).reshape(len(v), -1)
        local = paths
        if 'skel:joints' in p.attrs:
            local = re.findall(r'"([^"]+)"', p.attrs['skel:joints'])
        remap = np.array([nearest(x) for x in local])
        width = 8
        jj = np.zeros((len(v), width), int); ww = np.zeros((len(v), width))
        jj[:, :min(width, ji.shape[1])] = remap[ji[:, :width]]; ww[:, :min(width, jw.shape[1])] = jw[:, :width]
        pts.append(s * v @ R.T + t); nrm.append(unit(tn @ M[:3, :3].T @ R.T)); jts.append(jj); wts.append(ww)
        tri.append(tr + base); base += len(v)
        col += [np.array(tint[m]) if m in tint else usda.srgb(mats[m]) for m in tm]
    return pack_character(*(np.concatenate(x) for x in (pts, nrm, jts, wts, tri)), col)

# ---------- weapons ----------
U, T_ = 'UltimateGun/S_', 'ToonShooterGameKit/S_'
# file, game length (m), grip position as fraction of (length, height)
GUNS = {
    'ak47': (U + 'AssaultRifle_2', .90, .30, .34), 'galil': (U + 'AssaultRifle_4', .90, .30, .34),
    'm4': (U + 'AssaultRifle2_1', .88, .31, .36), 'm249': (U + 'AssaultRifle2_2', .96, .31, .36),
    'aug': (U + 'Bullpup_3', .80, .35, .27), 'famas': (U + 'Bullpup_1', .82, .47, .27),
    'p90': (U + 'Bullpup_2', .58, .33, .28), 'mp5': (U + 'SubmachineGun_5', .70, .34, .36),
    'nova': (U + 'Shotgun_1', .96, .25, .36), 'scout': (U + 'SniperRifle_1', 1.08, .23, .36),
    'awp': (U + 'SniperRifle_3', 1.18, .23, .36), 'glock': (U + 'Pistol_5', .22, .17, .36),
    'usp': (U + 'Pistol_1', .23, .18, .36), 'deagle': (U + 'Pistol_6', .28, .13, .36),
    'knife': (T_ + 'Knife_1', .34, .5, .14), 'he': (T_ + 'Grenade', .12, .5, .45),
}

def gun(path, length, fx, fy, key):
    r = usda.parse(f'{SRC}/{path}.usda'); mats = usda.materials(r)
    P, N, C = [], [], []
    for p in r.walk():
        if p.kind != 'Mesh':
            continue
        v, tr, tn, tm = usda.mesh_data(p, mats)
        M = usda.world(p)
        v = v @ M[:3, :3].T + M[:3, 3]
        P.append(v[tr]); N.append(unit(tn @ np.linalg.inv(M[:3, :3])))
        C += [usda.srgb(mats[m]) for m in tm]
    P, N, C = np.concatenate(P), np.concatenate(N), np.array(C)
    lo, hi = P.reshape(-1, 3).min(0), P.reshape(-1, 3).max(0)
    size = hi - lo
    main = int(np.argmax(size)) if key == 'knife' else 0
    scale = length / size[1 if key in ('knife', 'he') else main]
    grip = np.array([lo[0] + size[0] * fx, lo[1] + size[1] * fy, (lo[2] + hi[2]) / 2])
    P = (P - grip) * scale
    if key == 'knife':          # blade points up in the file: lay it forward, edge down
        R = usda.rot(2, 90)[:3, :3] @ usda.rot(0, -90)[:3, :3]
    elif key == 'he':
        R = np.eye(3)
    else:                       # barrel +x -> -z
        R = usda.rot(1, 90)[:3, :3]
    P, N = P @ R.T, N @ R.T
    flat = P.reshape(-1, 3)
    tip = flat[flat[:, 2] < flat[:, 2].min() + .01]
    palette = []
    ci = []
    for c in C:
        col = tuple(int(x) for x in np.round(np.clip(c * 1.3 + .035, 0, 1) * 255))
        if col not in palette:
            palette.append(col)
        ci.append(palette.index(col))
    return {'pos': b64(np.round(flat * 16384).astype('<i2')), 'nrm': b64(np.round(N.reshape(-1, 3) * 127).astype(np.int8)),
            'col': b64(np.array(ci, np.uint8)), 'palette': palette,
            'muzzle': [round(float(tip[:, 1].mean()), 3), round(float(flat[:, 2].min()), 3)]}

guns = {k: gun(*v, k) for k, v in GUNS.items()}
ARM = {s: below(J['LowerArm_' + s]) for s in 'RL'}   # forearm and hand
out = {'joints': len(NAMES), 'hands': below(J['Wrist_R']) + below(J['Wrist_L']), 'armR': ARM['R'], 'armL': ARM['L'], 'clips': clips, 'anchors': anchors,
       'frames': b64(np.array(frames, '<f4')), 'chars': {'C': swat(), 'T': adventurer()}, 'guns': guns}
with open(OUT, 'w') as f:
    f.write('/* generated by tools/build_models.py from CC0 models by Quaternius (quaternius.com) */\n')
    f.write('const MODELS=' + json.dumps(out, separators=(',', ':')) + ';\n')
print('frames', len(frames), 'bytes', len(open(OUT).read()), {k: len(base64.b64decode(v['pos'])) // 18 for k, v in guns.items()})
