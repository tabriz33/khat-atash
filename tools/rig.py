"""Pose the MakeHuman 'DEF' rig (soldier / arms): two-bone IK, hand frames, finger curls."""
import numpy as np
from glb import GLB

unit = lambda v: v / max(np.linalg.norm(v), 1e-9)

def axis_angle(axis, deg):
    x, y, z = unit(np.asarray(axis, float)); a = np.radians(deg)
    K = np.array([[0, -z, y], [z, 0, -x], [-y, x, 0]])
    return np.eye(3) + np.sin(a) * K + (1 - np.cos(a)) * K @ K

def between(a, b):
    a, b = unit(a), unit(b); v = np.cross(a, b); c = float(a @ b)
    if c < -.9999:
        p = unit(np.cross(a, [1, 0, 0] if abs(a[0]) < .9 else [0, 1, 0]))
        return axis_angle(p, 180)
    K = np.array([[0, -v[2], v[1]], [v[2], 0, -v[0]], [-v[1], v[0], 0]])
    return np.eye(3) + K + K @ K / (1 + c)

def basis_from_y_z(y, z):
    y = unit(np.asarray(y, float)); z = np.asarray(z, float); z = z - y * (z @ y)
    if np.linalg.norm(z) < 1e-8:
        z = np.cross([1, 0, 0] if abs(y[0]) < .9 else [0, 0, 1], y)
    z = unit(z)
    return np.stack([np.cross(y, z), y, z], 1)

class Rig:
    def __init__(self, g):
        self.g = g; self.names = g.names; self.J = {n: i for i, n in enumerate(g.names)}
        nodes = g.j['nodes']
        self.parent = [self.J.get(nodes[g.parent[j]].get('name', '').replace('.', '_'), -1) if j in g.parent else -1 for j in g.joints]
        self.kids = [[c for c, p in enumerate(self.parent) if p == i] for i in range(len(self.names))]
        self.rest = g.pose()
        self.ibm = g.ibm

    def below(self, j):
        out = [j]
        for c in self.kids[j]:
            out += self.below(c)
        return out

    def turn(self, G, joint, R, pivot):
        """rotate joint and all children by R about pivot (world)"""
        M = np.eye(4); M[:3, :3] = R; M[:3, 3] = pivot - R @ pivot
        for k in self.below(joint):
            G[k] = M @ G[k]

    def pos(self, G, n):
        return G[self.J[n]][:3, 3].copy()

    def ik(self, G, side, wrist, pole):
        """arm chain upper -> forearm -> hand; put the hand origin on `wrist`"""
        u, l, h = (self.J[f'DEF-{n}_{side}'] for n in ('upper_arm', 'forearm', 'hand'))
        s, e, w = G[u][:3, 3].copy(), G[l][:3, 3].copy(), G[h][:3, 3].copy()
        a, b = np.linalg.norm(e - s), np.linalg.norm(w - e)
        d = wrist - s
        L = np.clip(np.linalg.norm(d), abs(a - b) + 1e-3, a + b - 1e-3)
        d = unit(d)
        x = (a * a - b * b + L * L) / (2 * L)
        side_v = unit(pole - d * (pole @ d))
        ne = s + d * x + side_v * np.sqrt(max(a * a - x * x, 0))
        self.turn(G, u, between(e - s, ne - s), s)
        e = G[l][:3, 3].copy(); w = G[h][:3, 3].copy()
        self.turn(G, l, between(w - e, s + d * L - e), e)

    def hand_frame(self, side):
        """constant: hand bone local -> semantic frame (x side, y fingers, z palm normal)"""
        R0 = self.rest[self.J[f'DEF-hand_{side}']][:3, :3]
        fin = unit(self.pos(self.rest, f'DEF-f_middle_01_{side}') - self.pos(self.rest, f'DEF-hand_{side}'))
        sem = basis_from_y_z(fin, [0, -1, 0])
        return R0.T @ sem

    def place_hand(self, G, side, H):
        """rotate the hand (and fingers) so its semantic frame becomes H"""
        h = self.J[f'DEF-hand_{side}']
        C = self.hand_frame(side)
        cur = G[h][:3, :3] @ C
        self.turn(G, h, H @ cur.T, G[h][:3, 3].copy())

    def curl(self, G, side, flex, spread):
        """flex: 5x3 degrees (index, middle, ring, little, thumb), spread: 5 degrees"""
        h = self.J[f'DEF-hand_{side}']
        palm = G[h][:3, :3] @ self.hand_frame(side)
        sidev, fin, nrm = palm[:, 0], palm[:, 1], palm[:, 2]
        sg = -1 if side == 'L' else 1
        names = ['index', 'middle', 'ring', 'pinky', 'thumb']
        for f, nm in enumerate(names):
            chain = [self.J[f'DEF-{"f_" if f < 4 else ""}{nm}_0{k}_{side}'] for k in (1, 2, 3)]
            if f == 4:
                # thumb: fold across the palm, then bend
                p0 = G[chain[0]][:3, 3].copy()
                self.turn(G, chain[0], axis_angle(fin, -sg * spread[4] * .6), p0)
            else:
                p0 = G[chain[0]][:3, 3].copy()
                self.turn(G, chain[0], axis_angle(nrm, sg * spread[f]), p0)
            for k, j in enumerate(chain):
                deg = flex[f][k]
                if deg == 0: continue
                nxt = G[chain[k + 1]][:3, 3] if k < 2 else None
                d = unit(nxt - G[j][:3, 3]) if nxt is not None else unit(G[j][:3, 1])
                axis = np.cross(d, nrm) if f < 4 else np.cross(d, nrm)
                if np.linalg.norm(axis) < .05: continue
                self.turn(G, j, axis_angle(axis, deg * (1 if f < 4 else .8)), G[j][:3, 3].copy())

def load(path):
    return Rig(GLB(path))
