"""Minimal reader for a skinned, animated .glb file."""
import json, struct
import numpy as np

class GLB:
    def __init__(self, path):
        d = open(path, 'rb').read()
        n = struct.unpack('<I', d[12:16])[0]
        self.j = json.loads(d[20:20 + n])
        self.bin = d[28 + n:]
        self.anims = {a['name'].split('|')[-1]: a for a in self.j.get('animations',[])}
        self.parent = {c: i for i, nd in enumerate(self.j['nodes']) for c in nd.get('children', [])}
        if self.j.get('skins'):
            skin = self.j['skins'][0]
            self.joints = skin['joints']
            self.names = [self.j['nodes'][i]['name'].replace('.', '_') for i in self.joints]
            self.ibm = self.acc(skin['inverseBindMatrices']).reshape(-1, 4, 4).transpose(0, 2, 1)

    def acc(self, i):
        a = self.j['accessors'][i]
        v = self.j['bufferViews'][a['bufferView']]
        t = {5120: np.int8, 5121: np.uint8, 5123: np.uint16, 5125: np.uint32, 5126: np.float32}[a['componentType']]
        k = {'SCALAR': 1, 'VEC2': 2, 'VEC3': 3, 'VEC4': 4, 'MAT4': 16}[a['type']]
        off = v.get('byteOffset', 0) + a.get('byteOffset', 0)
        size = np.dtype(t).itemsize
        stride = v.get('byteStride', k * size)
        buf = np.frombuffer(self.bin, np.uint8)
        idx = off + stride * np.arange(a['count'])[:, None] + np.arange(k * size)[None, :]
        out = buf[idx].copy().view(t).reshape(a['count'], k)
        if a.get('normalized'):
            out = out / np.iinfo(t).max
        return out

    def duration(self, anim):
        a = self.anims[anim]
        return max(float(self.acc(s['input']).max()) for s in a['samplers'])

    def pose(self, anim=None, t=0.0, edit=None):
        """world matrix of every joint, shape (J,4,4). edit(name, T, R, S) may change a node."""
        over = {}
        if anim:
            a = self.anims[anim]
            for ch in a['channels']:
                s = a['samplers'][ch['sampler']]
                times = self.acc(s['input'])[:, 0]
                vals = self.acc(s['output']).astype(float)
                if s.get('interpolation') == 'CUBICSPLINE':
                    vals = vals[1::3]
                k = int(np.clip(np.searchsorted(times, t, 'right') - 1, 0, len(times) - 1))
                v = vals[k]
                if k + 1 < len(times) and s.get('interpolation') != 'STEP':
                    f = float(np.clip((t - times[k]) / (times[k + 1] - times[k]), 0, 1))
                    w = vals[k + 1]
                    if ch['target']['path'] == 'rotation' and np.dot(v, w) < 0:
                        w = -w
                    v = v * (1 - f) + w * f
                    if ch['target']['path'] == 'rotation':
                        v = v / np.linalg.norm(v)
                over[(ch['target']['node'], ch['target']['path'])] = v
        cache = {}
        def world(i):
            if i not in cache:
                nd = self.j['nodes'][i]
                T = np.array(over.get((i, 'translation'), nd.get('translation', [0, 0, 0])), float)
                R = np.array(over.get((i, 'rotation'), nd.get('rotation', [0, 0, 0, 1])), float)
                S = np.array(over.get((i, 'scale'), nd.get('scale', [1, 1, 1])), float)
                x, y, z, w = R
                M = np.eye(4)
                M[:3, :3] = np.array([[1 - 2 * (y*y + z*z), 2 * (x*y - z*w), 2 * (x*z + y*w)],
                                      [2 * (x*y + z*w), 1 - 2 * (x*x + z*z), 2 * (y*z - x*w)],
                                      [2 * (x*z - y*w), 2 * (y*z + x*w), 1 - 2 * (x*x + y*y)]]) * S
                M[:3, 3] = T
                if edit:
                    M = edit(nd.get('name', '').replace('.', '_'), M)
                p = self.parent.get(i)
                cache[i] = M if p is None else world(p) @ M
            return cache[i]
        return np.stack([world(i) for i in self.joints])

    def node_world(self, i):
        nd = self.j['nodes'][i]
        x, y, z, w = nd.get('rotation', [0, 0, 0, 1])
        M = np.eye(4)
        M[:3, :3] = np.array([[1 - 2 * (y*y + z*z), 2 * (x*y - z*w), 2 * (x*z + y*w)],
                              [2 * (x*y + z*w), 1 - 2 * (x*x + z*z), 2 * (y*z - x*w)],
                              [2 * (x*z - y*w), 2 * (y*z + x*w), 1 - 2 * (x*x + y*y)]]) * np.array(nd.get('scale', [1, 1, 1]))
        M[:3, 3] = nd.get('translation', [0, 0, 0])
        p = self.parent.get(i)
        return M if p is None else self.node_world(p) @ M

    def mesh(self):
        """positions, normals, joints(4), weights(4), triangles, material name per triangle"""
        P, N, J, W, T, M = [], [], [], [], [], []
        base = 0
        for nd in self.j['nodes']:
            if 'mesh' not in nd or 'skin' not in nd:
                continue
            for pr in self.j['meshes'][nd['mesh']]['primitives']:
                a = pr['attributes']
                p = self.acc(a['POSITION']).astype(float)
                P.append(p); N.append(self.acc(a['NORMAL']).astype(float))
                J.append(self.acc(a['JOINTS_0']).astype(int)); W.append(self.acc(a['WEIGHTS_0']).astype(float))
                t = self.acc(pr['indices'])[:, 0].astype(int).reshape(-1, 3)
                T.append(t + base); base += len(p)
                M += [self.j['materials'][pr['material']]['name']] * len(t)
        colors = {m['name']: np.array(m.get('pbrMetallicRoughness', {}).get('baseColorFactor', [.8, .8, .8])[:3])
                  for m in self.j['materials']}
        return (*(np.concatenate(x) for x in (P, N, J, W, T)), M, colors)
