"""Minimal reader for the Blender-exported .usda files of the Quaternius packs."""
import re
import numpy as np

class Prim:
    def __init__(self, kind, name, parent):
        self.kind, self.name, self.parent = kind, name, parent
        self.attrs, self.children = {}, []
    def walk(self):
        yield self
        for c in self.children:
            yield from c.walk()

def parse(path):
    root = Prim('', '', None)
    cur, pending, depth = root, None, 0
    for raw in open(path, encoding='utf-8'):
        s = raw.strip()
        m = re.match(r'def (\w*)\s*"([^"]+)"', s)
        if m:
            pending = Prim(m[1], m[2], cur)
            if s.endswith('('):
                depth += 1
            continue
        if depth:                      # inside prim metadata
            if s == ')':
                depth -= 1
            elif s.endswith('('):
                depth += 1
            continue
        if s == '{' and pending:
            cur.children.append(pending)
            cur, pending = pending, None
        elif s == '}':
            cur = cur.parent
        else:
            a = re.match(r'(?:uniform |prepend |custom )*[\w\[\]]+ ([\w:.]+) = (.*)$', s)
            if a:
                v = a[2]
                if v.endswith('('):
                    v = v[:-1].strip()
                    depth += 1
                cur.attrs[a[1]] = v
    return root

def nums(v, dtype=float):
    return np.fromstring(re.sub(r'[()\[\]]', ' ', v), sep=',', dtype=dtype) if v else np.zeros(0, dtype)

def rot(axis, deg):
    c, s = np.cos(np.radians(deg)), np.sin(np.radians(deg))
    m = np.eye(4)
    i, j = [(1, 2), (2, 0), (0, 1)][axis]
    m[i, i] = m[j, j] = c
    m[i, j], m[j, i] = -s, s
    return m

def local(p):
    m = np.eye(4)
    for op in re.findall(r'"([^"]+)"', p.attrs.get('xformOpOrder', '')):
        v = nums(p.attrs[op])
        o = np.eye(4)
        if op.endswith('translate'):
            o[:3, 3] = v
        elif op.endswith('scale'):
            o[:3, :3] = np.diag(v)
        elif op.endswith('rotateXYZ'):
            o = rot(2, v[2]) @ rot(1, v[1]) @ rot(0, v[0])
        else:
            raise ValueError(op)
        m = m @ o
    return m

def world(p):
    m = np.eye(4)
    while p is not None:
        m = local(p) @ m
        p = p.parent
    return m

def srgb(c):
    c = np.clip(c, 0, 1)
    return np.where(c < .0031308, c * 12.92, 1.055 * np.power(c, 1 / 2.4) - .055)

def materials(root):
    out = {}
    for p in root.walk():
        if p.kind == 'Material':
            for s in p.walk():
                v = s.attrs.get('inputs:diffuseColor')
                if v and '<' not in v:
                    out[p.name] = nums(v)
    return out

def mesh_data(p, mats):
    """triangles of one Mesh: corner point ids (T,3), corner normals (T,3,3), material name per triangle"""
    a = p.attrs
    counts = nums(a['faceVertexCounts'], int)
    idx = nums(a['faceVertexIndices'], int)
    pts = nums(a['points']).reshape(-1, 3)
    nrm = nums(a.get('normals', '')).reshape(-1, 3)
    face_mat = [None] * len(counts)
    def bound(q):
        b = q.attrs.get('material:binding', '')
        return b.strip('<>').split('/')[-1] or None
    face_mat = [bound(p)] * len(counts)
    for c in p.children:
        if c.kind == 'GeomSubset':
            for f in nums(c.attrs['indices'], int):
                face_mat[f] = bound(c)
    tri, tn, tm, at = [], [], [], 0
    for f, n in enumerate(counts):
        for k in range(1, n - 1):
            cs = [at, at + k, at + k + 1]
            tri.append(idx[cs])
            tn.append(nrm[cs] if len(nrm) == len(idx) else nrm[idx[cs]])
            tm.append(face_mat[f])
        at += n
    return pts, np.array(tri), np.array(tn), tm
