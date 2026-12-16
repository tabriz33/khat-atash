/* ================= منطق میزبان (روی گوشی میزبان اجرا می‌شود) ================= */
function createHost(DATA, send, now = () => performance.now() / 1000) {
  const { MAPS, WEAPONS, ITEMS, BOTS, DIFF } = DATA, CELL = 2;
  const rnd = a => a[Math.floor(Math.random() * a.length)];
  const randint = (a, b) => a + Math.floor(Math.random() * (b - a + 1));
  const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
  const center = c => [(c[0] + .5) * CELL, 0, (c[1] + .5) * CELL];
  const cellOf = p => [Math.floor(p[0] / CELL), Math.floor(p[2] / CELL)];
  const inRect = (c, r) => c[0] >= r[0] && c[0] <= r[2] && c[1] >= r[1] && c[1] <= r[3];

  class World {
    constructor(key) { Object.assign(this, MAPS[key]); this.key = key; }
    top(x, z) {
      if (x < 0 || z < 0 || x >= this.w || z >= this.h) return [4, 0];
      const c = this.g[z][x];
      return c === '#' ? [4, 0] : c === 'c' ? [1.1, .15] : c === 'C' ? [2.3, .15] : [0, 0];
    }
    walkable(x, z) { return x >= 0 && z >= 0 && x < this.w && z < this.h && this.g[z][x] === '.'; }
    visible(a, b) {
      const dx = b[0] - a[0], dy = b[1] - a[1], dz = b[2] - a[2], n = Math.floor(Math.hypot(dx, dz) / .35) + 1;
      for (let i = 1; i < n; i++) {
        const t = i / n, x = a[0] + dx * t, y = a[1] + dy * t, z = a[2] + dz * t;
        const cx = Math.floor(x / CELL), cz = Math.floor(z / CELL), [top, inset] = this.top(cx, cz);
        if (y < top && x - cx * CELL >= inset && x - cx * CELL <= CELL - inset && z - cz * CELL >= inset && z - cz * CELL <= CELL - inset) return false;
      }
      return true;
    }
    path(s, g) {
      const id = (x, z) => z * this.w + x, start = id(...s), goal = id(...g);
      if (start === goal) return [];
      const prev = new Map([[start, -1]]), q = [start];
      for (let h = 0; h < q.length; h++) {
        const c = q[h];
        if (c === goal) {
          const out = [];
          for (let k = c; k !== start; k = prev.get(k)) out.push([k % this.w, Math.floor(k / this.w)]);
          return out.reverse();
        }
        const x = c % this.w, z = Math.floor(c / this.w);
        for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]]) {
          if (!this.walkable(x + dx, z + dz) || (dx && dz && !(this.walkable(x + dx, z) && this.walkable(x, z + dz)))) continue;
          const n = id(x + dx, z + dz);
          if (!prev.has(n)) { prev.set(n, c); q.push(n); }
        }
      }
      return [];
    }
    randomIn(r) {
      const cells = [];
      for (let x = r[0]; x <= r[2]; x++) for (let z = r[1]; z <= r[3]; z++) if (this.walkable(x, z)) cells.push([x, z]);
      return rnd(cells);
    }
  }

  class Player {
    constructor(id, name, bot = false) {
      Object.assign(this, { id, name, bot, conn: 0, local: false, key: '', gone: 0, team: 'T', pos: [0, 0, 0], yaw: 0, pitch: 0, crouch: 0, seq: 0, ch: 0, ws: 0 });
      this.resetMatch();
    }
    resetMatch() { Object.assign(this, { money: 800, kills: 0, deaths: 0, alive: false, hp: 0 }); this.resetGear(); }
    resetGear() {
      Object.assign(this, { primary: null, secondary: null, armor: 0, helmet: false, kit: false, nades: { he: 0, flash: 0, smoke: 0 },
        cur: 'knife', bomb: false, lastFire: 0, use: false, path: [], goal: null, see: null, seeT: 0, think: 0, nextShot: 0, progress: 0, respawn: 0 });
    }
  }

  const G = {
    players: new Map(), nextId: 1,
    set: { map: 'kavir', mode: 'bomb', diff: 'normal', rounds: 8, botsT: 2, botsC: 3 },
    phase: 'lobby', world: new World('kavir'), score: { T: 0, C: 0 }, lose: { T: 0, C: 0 }, timer: 0, round: 0,
    bomb: null, nades: [], drops: new Map(), smokes: [], supplies: [], nextDrop: 1, swapped: false, site: 'A', urls: [],

    all() { return [...this.players.values()]; },
    humans() { return this.all().filter(p => !p.bot); },
    send(p, msg) { if (p.conn) send([p.conn], JSON.stringify(msg)); },
    cast(msg, team) { const ids = this.all().filter(p => p.conn && (!team || p.team === team)).map(p => p.conn); if (ids.length) send(ids, JSON.stringify(msg)); },
    note(text) { this.cast({ t: 'note', text }); },
    host() {
      let hs = this.humans().filter(p => p.conn); if (!hs.length) hs = this.humans();
      const loc = hs.filter(p => p.local);
      return (loc.length ? loc : hs).sort((a, b) => a.id - b.id)[0] || null;
    },
    lobbyMsg() {
      const h = this.host();
      const players = this.humans().map(p => ({ id: p.id, name: p.name, team: p.team, on: !!p.conn }));
      for (const p of this.humans()) this.send(p, { t: 'lobby', you: p.id, host: p === h, players, set: this.set, urls: this.urls, running: this.phase !== 'lobby' });
    },

    hello(conn, local, d) {
      const key = String(d.key || '').slice(0, 40), name = String(d.name || '').replace(/\s+/g, ' ').trim().slice(0, 14) || 'سرباز';
      let p = key && this.humans().find(x => x.key === key);
      if (!p) {
        if (this.humans().length >= 10) return null;
        p = new Player(this.nextId++, name); p.key = key;
        const n = t => this.humans().filter(x => x.team === t).length;
        p.team = n('T') <= n('C') ? 'T' : 'C';
        this.players.set(p.id, p);
      }
      Object.assign(p, { conn, local, gone: 0, name, ch: (d.ch | 0) % 6, ws: Math.max(0, Math.min(6, d.ws | 0)) });
      this.send(p, { t: 'welcome', id: p.id, weapons: WEAPONS, items: ITEMS, maps: MAPS });
      this.lobbyMsg();
      if (this.phase !== 'lobby') {
        this.send(p, this.startMsg());
        if (this.set.mode === 'dm' && !p.alive) this.spawn(p);
        else { if (p.alive) this.send(p, this.spawnMsg(p)); this.send(p, this.meMsg(p)); }
      }
      return p;
    },
    disconnect(p, conn) { if (p.conn === conn) { p.conn = 0; p.gone = now(); this.lobbyMsg(); } },

    startMsg() { return { t: 'start', map: this.world.key, mode: this.set.mode }; },
    removeBots() { for (const p of this.all()) if (p.bot) this.players.delete(p.id); },
    startMatch() {
      const s = this.set;
      this.world = new World(s.map); this.removeBots();
      const taken = new Set(this.humans().map(p => p.name));
      const names = BOTS.filter(n => !taken.has(n)).sort(() => Math.random() - .5);
      for (const [team, n] of [['T', s.botsT], ['C', s.botsC]])
        for (let i = 0; i < n; i++) { const p = new Player(this.nextId++, '🤖' + names.pop(), true); p.team = team; p.ch = randint(0, 5); p.ws = Math.random() < .3 ? randint(1, 6) : 0; this.players.set(p.id, p); }
      for (const p of this.all()) p.resetMatch();
      Object.assign(this, { score: { T: 0, C: 0 }, lose: { T: 0, C: 0 }, round: 0, swapped: false, site: rnd(['A', 'B']) });
      this.cast(this.startMsg());
      if (s.mode === 'dm') {
        Object.assign(this, { phase: 'live', timer: 600, bomb: null, nades: [], drops: new Map(), smokes: [], supplies: [] });
        for (const p of this.all()) this.spawn(p);
      } else this.newRound();
    },
    toLobby() { this.phase = 'lobby'; this.removeBots(); this.cast({ t: 'tolobby' }); this.lobbyMsg(); },
    newRound() {
      this.round++;
      if (!this.swapped && this.round === this.set.rounds) {
        this.swapped = true; this.score = { T: this.score.C, C: this.score.T }; this.lose = { T: 0, C: 0 };
        for (const p of this.all()) { p.team = p.team === 'T' ? 'C' : 'T'; p.money = 800; p.alive = false; p.resetGear(); }
        this.note('تعویض تیم‌ها!');
      }
      Object.assign(this, { phase: 'freeze', timer: 8, bomb: null, nades: [], drops: new Map(), smokes: [] });
      const w = this.world;
      this.supplies = [0, 1].map(() => ({ pos: center(w.randomIn([1, Math.floor(w.h / 3), w.w - 2, Math.floor(2 * w.h / 3)])), on: true }));
      for (const p of this.all()) this.spawn(p);
      const ts = this.all().filter(p => p.team === 'T');
      if (ts.length) {
        const c = rnd(ts); c.bomb = true;
        this.send(c, this.meMsg(c)); this.send(c, { t: 'note', text: 'بمب دست توست 💣' });
      }
      this.site = rnd(['A', 'B']);
    },
    spawn(p) {
      if (!p.alive) { p.resetGear(); p.secondary = p.team === 'T' ? 'tec9' : 'usp'; }
      else Object.assign(p, { bomb: false, path: [], goal: null, see: null, use: false, progress: 0 });
      const w = this.world;
      if (this.set.mode === 'dm') {
        p.money = 16000;
        const foes = this.all().filter(e => e.alive && e.team !== p.team);
        let best = null, bd = -1;
        for (let i = 0; i < 12; i++) {
          const s = center(w.randomIn([1, 1, w.w - 2, w.h - 2]));
          const d = foes.length ? Math.min(...foes.map(e => dist(s, e.pos))) : Math.random();
          if (d > bd) { bd = d; best = s; }
        }
        p.pos = best;
      } else {
        const taken = this.all().filter(o => o !== p && o.alive).map(o => o.pos);
        for (let i = 0; i < 30; i++) { p.pos = center(w.randomIn(w.spawns[p.team])); if (taken.every(t => dist(p.pos, t) > 1)) break; }
      }
      p.yaw = p.team === 'T' ? 0 : Math.PI;
      if (this.set.mode === 'dm') {
        const open = a => { let n = 0; while (n < 30 && w.visible([p.pos[0], 1.5, p.pos[2]], [p.pos[0] - Math.sin(a) * (n + 1), 1.5, p.pos[2] - Math.cos(a) * (n + 1)])) n++; return n; };
        p.yaw = [...Array(8).keys()].map(i => i * Math.PI / 4).reduce((a, b) => open(b) > open(a) ? b : a);
      }
      p.alive = true; p.hp = 100; p.seq++;
      p.cur = p.primary || p.secondary || 'knife';
      if (p.bot) this.botBuy(p);
      else { this.send(p, this.spawnMsg(p)); this.send(p, this.meMsg(p)); }
    },
    spawnMsg(p) { return { t: 'spawn', pos: p.pos, yaw: p.yaw, seq: p.seq }; },
    meMsg(p) {
      const { hp, armor, helmet, money, team, primary, secondary, nades, kit, bomb, alive } = p;
      return { t: 'me', hp, armor, helmet, money, team, primary, secondary, nades, kit, bomb, alive };
    },

    canBuy(p) { return p.alive && (this.set.mode === 'dm' || this.phase === 'freeze' || (this.phase === 'live' && this.timer > 95)); },
    buy(p, item) {
      if (!this.canBuy(p)) return this.send(p, { t: 'note', text: 'زمان خرید تمام شده' });
      let price;
      const w = WEAPONS[item];
      if (w) { if (item === 'knife' || (w.side && w.side !== p.team)) return; price = w.price; }
      else if (ITEMS[item]) {
        price = ITEMS[item][1];
        if (item in p.nades && p.nades[item] >= (item === 'flash' ? 2 : 1)) return;
        if ((item === 'armor' && p.armor >= 100) || (item === 'helmet' && p.armor >= 100 && p.helmet) || (item === 'kit' && (p.kit || p.team !== 'C'))) return;
      } else return;
      if (p.money < price) return this.send(p, { t: 'note', text: 'پول کافی نداری' });
      p.money -= price;
      if (w) { p[w.cat === 'pistol' ? 'secondary' : 'primary'] = item; p.cur = item; this.send(p, { t: 'got', w: item }); }
      else if (item in p.nades) p.nades[item]++;
      else if (item === 'kit') p.kit = true;
      else { p.armor = 100; p.helmet = p.helmet || item === 'helmet'; }
      this.send(p, this.meMsg(p));
    },
    botBuy(p) {
      if (this.set.mode === 'dm') { p.primary = rnd(['ak47', 'm4', 'mp5', 'ak12', 'sg12', 'm40', 'm14', 'mac10']); p.armor = 100; p.helmet = true; }
      else {
        if (!p.primary && p.money >= 1500) {
          const opts = Object.keys(WEAPONS).filter(k => { const w = WEAPONS[k]; return ['rifle', 'smg', 'sniper', 'shotgun'].includes(w.cat) && w.price <= p.money && (!w.side || w.side === p.team) && (k !== 'm40' || Math.random() < .3); });
          if (opts.length) { p.primary = rnd(opts.sort((a, b) => WEAPONS[a].price - WEAPONS[b].price).slice(-4)); p.money -= WEAPONS[p.primary].price; }
        }
        if (p.money >= 1000 && p.armor < 50) { p.money -= 1000; p.armor = 100; p.helmet = true; }
      }
      p.cur = p.primary || p.secondary;
    },

    damage(v, amount, src, weapon, head = false, pen = .75) {
      if (!v.alive || this.phase === 'lobby') return;
      if (v.armor > 0 && (!head || v.helmet)) { v.armor = Math.max(0, v.armor - Math.floor(amount * (1 - pen) * .8) - 1); amount *= pen; }
      v.hp -= Math.max(1, Math.floor(amount));
      if (src !== v) this.send(src, { t: 'hitok', head, kill: v.hp <= 0 });
      this.send(v, { t: 'hurt', from: src.pos });
      if (v.hp <= 0) this.kill(v, src, weapon, head); else this.send(v, this.meMsg(v));
    },
    kill(v, src, weapon, head) {
      Object.assign(v, { alive: false, hp: 0, use: false, progress: 0 }); v.deaths++;
      if (src !== v && src.team !== v.team) { src.kills++; src.money = Math.min(16000, src.money + (WEAPONS[weapon] ? WEAPONS[weapon].reward : 300)); this.send(src, this.meMsg(src)); }
      if (this.set.mode === 'bomb') {
        if (v.primary || v.secondary) this.drops.set(this.nextDrop++, { w: v.primary || v.secondary, pos: [v.pos[0], 0, v.pos[2]], t: now() });
        if (v.bomb) { v.bomb = false; this.bomb = { state: 'dropped', pos: [v.pos[0], 0, v.pos[2]] }; this.cast({ t: 'note', text: 'بمب روی زمین افتاد!' }, 'T'); }
      } else { if (src !== v) this.score[src.team]++; v.respawn = now() + 3; }
      this.send(v, this.meMsg(v));
      this.cast({ t: 'kill', k: src.name, kt: src.team, v: v.name, vt: v.team, w: WEAPONS[weapon] ? WEAPONS[weapon].name : '💥', head, vid: v.id });
    },
    shot(p, d) {
      const id = d.w, w = WEAPONS[id];
      if (!p.alive || this.phase !== 'live' || !w || !(id === 'knife' || id === p.primary || id === p.secondary)) return;
      const t = now();
      if (t - p.lastFire < 60 / w.rpm * .6) return;
      p.lastFire = t; p.cur = id;
      const end = (d.end || p.pos).slice(0, 3).map(Number);
      const ids = this.humans().filter(o => o !== p && o.conn).map(o => o.conn);
      if (ids.length) send(ids, JSON.stringify({ t: 'shot', id: p.id, w: id, a: p.pos, b: end }));
      for (const o of this.all())
        if (o.bot && o.alive && o.team !== p.team && !o.see && dist(o.pos, p.pos) < 24 && Math.random() < .1) { o.goal = cellOf(p.pos); o.path = []; }
      for (const hit of (d.hits || []).slice(0, w.pellets)) {
        const v = this.players.get(hit[0]);
        if (!v || v.team === p.team || !v.alive) continue;
        const r = dist(p.pos, v.pos);
        if (id === 'knife' && r > 2.8) continue;
        const zone = hit[1];
        let amt = w.dmg * (zone === 0 && id !== 'knife' ? 4 : zone === 2 ? .75 : 1);
        if (w.cat === 'shotgun') amt *= Math.max(.25, 1 - r / 30);
        else if (w.cat !== 'sniper' && w.cat !== 'knife') amt *= Math.max(.7, 1 - r / 160);
        this.damage(v, amt, p, id, zone === 0, w.pen);
      }
    },
    throwNade(p, k, vel) {
      if (!p.alive || this.phase !== 'live' || !(p.nades[k] > 0)) return;
      p.nades[k]--;
      const s = Math.min(1, 17 / (Math.hypot(...vel) || 1));
      this.nades.push({ k, by: p.id, pos: [p.pos[0], p.pos[1] + 1.5, p.pos[2]], v: vel.map(x => x * s), t: 1.6 });
      this.send(p, this.meMsg(p));
    },
    nadeStep(n, dt) {
      n.t -= dt;
      const { v, pos, k } = n;
      v[1] -= 14 * dt;
      for (const a of [0, 2, 1]) {
        const old = pos[a];
        pos[a] += v[a] * dt;
        const [top] = this.world.top(...cellOf(pos));
        if (pos[1] < Math.max(top, .1)) { pos[a] = old; v[a] *= -.45; if (a === 1) { v[0] *= .7; v[2] *= .7; } }
      }
      if (n.t > 0) return true;
      const src = this.players.get(n.by), eye = [pos[0], pos[1] + .4, pos[2]];
      this.cast({ t: 'boom', k, pos });
      if (k === 'he' && src) {
        for (const o of this.all()) {
          const d = dist(o.pos, pos);
          if (o.alive && d < 9 && (o.team !== src.team || o === src) && this.world.visible(eye, [o.pos[0], o.pos[1] + 1, o.pos[2]]))
            this.damage(o, 105 * (1 - d / 9), src, 'he', false, .6);
        }
      } else if (k === 'flash') {
        for (const o of this.all()) {
          if (!o.alive || dist(o.pos, pos) >= 25 || !this.world.visible(eye, [o.pos[0], o.pos[1] + 1.5, o.pos[2]])) continue;
          const dx = pos[0] - o.pos[0], dz = pos[2] - o.pos[2];
          const facing = (-Math.sin(o.yaw) * dx - Math.cos(o.yaw) * dz) / (Math.hypot(dx, dz) || 1);
          const secs = facing > .4 ? 3.2 : 1;
          if (o.bot) { o.see = null; o.think = now() + secs; } else this.send(o, { t: 'flashed', s: secs });
        }
      } else if (k === 'smoke') this.smokes.push({ pos: [pos[0], 1.2, pos[2]], t: 15 });
      return false;
    },
    smoked(a, b) {
      return this.smokes.some(({ pos: c }) => {
        const dx = b[0] - a[0], dz = b[2] - a[2];
        const t = Math.max(0, Math.min(1, ((c[0] - a[0]) * dx + (c[2] - a[2]) * dz) / (dx * dx + dz * dz || 1)));
        return Math.hypot(a[0] + dx * t - c[0], a[2] + dz * t - c[2]) < 2.8;
      });
    },

    botStep(p, dt, t) {
      if (!p.alive || this.phase !== 'live') return;
      const w = WEAPONS[p.cur], [react, err] = DIFF[this.set.diff], eye = [p.pos[0], 1.55, p.pos[2]], world = this.world;
      if (t >= p.think) {
        p.think = t + .2 + Math.random() * .1;
        let best = null, bd = 45;
        for (const o of this.players.values()) {
          if (!o.alive || o.team === p.team) continue;
          const d = dist(o.pos, p.pos), dx = o.pos[0] - p.pos[0], dz = o.pos[2] - p.pos[2];
          const front = (-Math.sin(p.yaw) * dx - Math.cos(p.yaw) * dz) / (Math.hypot(dx, dz) || 1);
          if (d < bd && (front > .2 || d < 7 || o === p.see)) {
            const head = [o.pos[0], o.pos[1] + (o.crouch ? 1.1 : 1.5), o.pos[2]];
            if (world.visible(eye, head) && !this.smoked(eye, head)) { best = o; bd = d; }
          }
        }
        if (best !== p.see) { p.see = best; p.seeT = t; }
      }
      const e = p.see;
      if (e && e.alive) {
        const dx = e.pos[0] - p.pos[0], dz = e.pos[2] - p.pos[2], d = Math.hypot(dx, dz);
        p.yaw = Math.atan2(-dx, -dz); p.pitch = Math.atan2(e.pos[1] - p.pos[1] - .2, d || 1);
        if (t - p.seeT > react && t >= p.nextShot) {
          p.nextShot = t + Math.max(60 / w.rpm, .13) + Math.random() * (w.auto ? .25 : .4);
          let hits = [];
          if (Math.random() < Math.max(.08, .85 - d * err * .5 - err * 2)) {
            const zone = Math.random() < (this.set.diff === 'hard' ? .18 : .07) ? 0 : 1;
            hits = Array(w.pellets > 1 ? 3 : 1).fill([e.id, zone]);
          }
          const j = hits.length ? 0 : 1.2;
          this.shot(p, { w: p.cur, hits, end: [e.pos[0] + (Math.random() * 2 - 1) * j, 1.2, e.pos[2] + (Math.random() * 2 - 1) * j] });
          if (p.nades.he && Math.random() < .02) this.throwNade(p, 'he', [dx, 5, dz]);
        }
        if (w.cat !== 'knife' && d < 22) return;
      }
      const cell = cellOf(p.pos);
      let fixed = null;
      p.use = false;
      if (this.set.mode === 'bomb') {
        const b = this.bomb;
        if (p.bomb) {
          const s = world.sites[this.site];
          if (inRect(cell, s)) { p.use = true; return; }
          fixed = [Math.floor((s[0] + s[2]) / 2), Math.floor((s[1] + s[3]) / 2)];
        } else if (b && b.state === 'planted' && p.team === 'C') {
          if (dist(p.pos, b.pos) < 1.8) { p.use = true; return; }
          fixed = cellOf(b.pos);
        } else if (b && b.state === 'dropped' && p.team === 'T') fixed = cellOf(b.pos);
      }
      const same = (a, b) => a && b && a[0] === b[0] && a[1] === b[1];
      if (fixed && world.walkable(...fixed) && !same(p.goal, fixed)) { p.goal = fixed; p.path = []; }
      if (!p.path.length) {
        if (!p.goal || same(p.goal, cell) || !world.walkable(...p.goal)) {
          let s = world.sites[p.team === 'T' || (this.bomb && this.bomb.state === 'planted') ? this.site : rnd(['A', 'B'])];
          if (this.set.mode === 'dm' || Math.random() < .25) s = [1, 1, world.w - 2, world.h - 2];
          p.goal = world.randomIn(s);
        }
        p.path = world.walkable(...cell) ? world.path(cell, p.goal) : [];
        if (!p.path.length && !same(p.goal, cell)) p.goal = null;
      }
      if (p.path.length) {
        const [tx, , tz] = center(p.path[0]), dx = tx - p.pos[0], dz = tz - p.pos[2], d = Math.hypot(dx, dz), step = 4.6 * w.speed * dt;
        if (d <= step) { p.path.shift(); p.pos = [tx, 0, tz]; }
        else { p.pos = [p.pos[0] + dx / d * step, 0, p.pos[2] + dz / d * step]; if (!(e && e.alive)) p.yaw = Math.atan2(-dx, -dz); }
      }
    },

    endRound(team, reason) {
      if (this.phase !== 'live') return;
      this.phase = 'end'; this.timer = 6; this.score[team]++;
      const other = team === 'T' ? 'C' : 'T';
      this.lose[team] = 0; this.lose[other] = Math.min(4, this.lose[other] + 1);
      for (const p of this.all()) { p.money = Math.min(16000, p.money + (p.team === team ? 3250 : 900 + 500 * this.lose[other])); this.send(p, this.meMsg(p)); }
      this.cast({ t: 'round', win: team, reason });
      if (this.score[team] >= this.set.rounds) { this.phase = 'over'; this.timer = 12; this.cast({ t: 'match', win: team, score: this.score }); }
    },
    useStep(p, dt) {
      const b = this.bomb;
      if (!p.alive || !p.use || this.phase !== 'live') { p.progress = 0; return; }
      if (p.bomb) {
        const c = cellOf(p.pos);
        if (Object.values(this.world.sites).some(s => inRect(c, s)) && p.pos[1] < .2) {
          p.progress += dt / 3;
          if (p.progress >= 1) {
            Object.assign(p, { bomb: false, progress: 0, use: false, money: Math.min(16000, p.money + 300) });
            this.bomb = { state: 'planted', pos: [p.pos[0], 0, p.pos[2]], t: 40, beep: 0 }; this.timer = 40;
            this.send(p, this.meMsg(p)); this.cast({ t: 'planted' });
          }
        } else p.progress = 0;
      } else if (b && b.state === 'planted' && p.team === 'C' && dist(p.pos, b.pos) < 2) {
        p.progress += dt / (p.kit ? 3.5 : 7);
        if (p.progress >= 1) { b.state = 'defused'; this.endRound('C', 'بمب خنثی شد'); }
      } else p.progress = 0;
    },
    tick(dt) {
      const t = now();
      for (const p of this.all()) if (!p.bot && !p.conn && p.gone && t - p.gone > 60) { this.players.delete(p.id); this.lobbyMsg(); }
      if (this.phase === 'lobby') return;
      const mode = this.set.mode;
      this.timer -= dt;
      for (const p of this.all()) {
        if (p.bot) this.botStep(p, dt, t);
        if (mode === 'bomb') this.useStep(p, dt);
        else if (!p.alive && p.respawn <= t && this.phase === 'live') this.spawn(p);
      }
      this.nades = this.nades.filter(n => this.nadeStep(n, dt));
      this.smokes = this.smokes.filter(s => (s.t -= dt) > 0);
      this.pickups(t);
      if (mode === 'dm') {
        if (this.phase === 'live' && (this.timer <= 0 || Math.max(this.score.T, this.score.C) >= 50)) {
          const win = this.score.T >= this.score.C ? 'T' : 'C';
          this.phase = 'over'; this.timer = 12; this.cast({ t: 'match', win, score: this.score });
        }
      } else if (this.phase === 'freeze') {
        if (this.timer <= 0) { this.phase = 'live'; this.timer = 115; this.cast({ t: 'go' }); }
      } else if (this.phase === 'live') {
        const count = (team, alive) => this.all().filter(p => p.team === team && (!alive || p.alive)).length;
        const b = this.bomb, planted = b && b.state === 'planted';
        if (planted) {
          b.t -= dt; b.beep -= dt; this.timer = b.t;
          if (b.beep <= 0) { b.beep = Math.max(.15, b.t / 40); this.cast({ t: 'beep', pos: b.pos }); }
          if (b.t <= 0) {
            this.cast({ t: 'boom', k: 'c4', pos: b.pos });
            this.endRound('T', 'بمب منفجر شد');
            for (const p of this.all()) { const d = dist(p.pos, b.pos); if (p.alive && d < 18) this.damage(p, 250 * (1 - d / 18), p, 'c4'); }
            return;
          }
        }
        if (count('C') && !count('C', true)) this.endRound('T', 'تیم پلیس حذف شد');
        else if (count('T') && !count('T', true) && !planted) this.endRound('C', 'تیم مهاجم حذف شد');
        else if (!planted && this.timer <= 0) this.endRound('C', 'وقت تمام شد');
      } else if (this.phase === 'end' && this.timer <= 0) this.newRound();
      if (this.phase === 'over' && this.timer <= 0) this.toLobby();
    },
    pickups(t) {
      for (const p of this.players.values()) {
        if (!p.alive) continue;
        for (const [k, d] of this.drops) {
          const slot = WEAPONS[d.w].cat === 'pistol' ? 'secondary' : 'primary';
          if (dist(p.pos, d.pos) < 1.3 && !p[slot] && t - d.t > .5) {
            p[slot] = d.w; this.drops.delete(k); if (slot === 'primary') p.cur = d.w;
            this.send(p, { t: 'got', w: d.w }); this.send(p, this.meMsg(p));
          }
        }
        for (const s of this.supplies) if (s.on && dist(p.pos, s.pos) < 1.4) {
          s.on = false; p.hp = Math.min(100, p.hp + 35); p.armor = Math.min(100, p.armor + 50);
          const r = Math.random(); let prize = 'Health +35, Armor +50';
          if (r < .35) { p.money = Math.min(16000, p.money + 600); prize += ', $600'; }
          else if (r < .6 && p.nades.he < 1) { p.nades.he++; prize += ', HE Grenade'; }
          else if (r < .8 && p.nades.flash < 2) { p.nades.flash++; prize += ', Flashbang'; }
          else if (p.nades.smoke < 1) { p.nades.smoke++; prize += ', Smoke'; }
          this.send(p, { t: 'supply', prize }); this.send(p, this.meMsg(p));
        }
        const b = this.bomb;
        if (b && b.state === 'dropped' && p.team === 'T' && dist(p.pos, b.pos) < 1.3) {
          this.bomb = null; p.bomb = true; this.send(p, this.meMsg(p)); this.send(p, { t: 'note', text: 'بمب را برداشتی 💣' });
        }
      }
    },
    snapshot() {
      if (this.phase === 'lobby') return;
      const r = v => Math.round(v * 100) / 100, names = {};
      for (const p of this.players.values()) names[p.id] = [p.name, p.kills, p.deaths, p.money];
      const base = {
        t: 'snap', p: this.all().map(p => [p.id, r(p.pos[0]), r(p.pos[1]), r(p.pos[2]), r(p.yaw), r(p.pitch), p.crouch, p.cur, p.alive ? 1 : 0, p.team, p.ch, p.ws]),
        phase: this.phase, timer: Math.max(0, r(this.timer)), score: this.score, round: this.round, names,
        bomb: this.bomb && { state: this.bomb.state, pos: this.bomb.pos },
        drops: [...this.drops.values()].map(d => [d.w, d.pos]), sup: this.supplies.filter(s => s.on).map(s => s.pos),
        nades: this.nades.map(n => [n.k, n.pos.map(r)]), smokes: this.smokes.map(s => s.pos)
      };
      for (const p of this.humans()) this.send(p, Object.assign({}, base, { prog: r(p.progress), canBuy: this.canBuy(p) }));
    },
    message(p, d) {
      const t = d.t, host = p === this.host();
      if (t === 'state') {
        if (d.seq === p.seq && p.alive) {
          const pos = d.p.slice(0, 3).map(Number);
          if (pos.every(Number.isFinite)) p.pos = this.phase === 'freeze' ? [p.pos[0], pos[1], p.pos[2]] : pos;
          p.yaw = +d.y || 0; p.pitch = +d.x || 0; p.crouch = d.c ? 1 : 0;
          if (d.w === 'knife' || d.w === p.primary || d.w === p.secondary) p.cur = d.w || p.cur;
        }
      } else if (t === 'fire') this.shot(p, d);
      else if (t === 'look') { p.ch = (d.ch | 0) % 6; p.ws = Math.max(0, Math.min(6, d.ws | 0)); }
      else if (t === 'buy') this.buy(p, d.item);
      else if (t === 'use') p.use = !!d.on;
      else if (t === 'throw') this.throwNade(p, d.k, d.v.slice(0, 3).map(Number));
      else if (t === 'say') this.cast({ t: 'note', text: p.name + ': ' + ['دنبالم بیایید', 'دشمن دیدم!', 'کمک می‌خوام', 'برید A', 'برید B', 'آفرین!'][(d.n | 0) % 6] }, p.team);
      else if (t === 'team' && (d.team === 'T' || d.team === 'C')) { if (this.phase === 'lobby') { p.team = d.team; this.lobbyMsg(); } }
      else if (t === 'set' && host && this.phase === 'lobby') {
        const ok = { map: v => v in MAPS, mode: v => v === 'bomb' || v === 'dm', diff: v => v in DIFF, rounds: v => [5, 8, 13].includes(v), botsT: v => [0, 1, 2, 3, 4, 5].includes(v), botsC: v => [0, 1, 2, 3, 4, 5].includes(v) };
        if (ok[d.k] && ok[d.k](d.v)) { this.set[d.k] = d.v; this.lobbyMsg(); }
      } else if (t === 'start' && host && this.phase === 'lobby') this.startMatch();
      else if (t === 'stop' && host && this.phase !== 'lobby') this.toLobby();
    }
  };

  /* پیام‌های رله */
  const conns = new Map(); // conn -> {local, player}
  G.relay = line => {
    const kind = line[0], rest = line.slice(2);
    if (kind === 'O') { const [id, local] = rest.split(' '); conns.set(+id, { local: local === '1', player: null }); }
    else if (kind === 'X') { const c = conns.get(+rest); conns.delete(+rest); if (c && c.player) G.disconnect(c.player, +rest); }
    else if (kind === 'I') {
      const urls = rest ? rest.split(',') : [];
      if (urls.join() !== G.urls.join()) { G.urls = urls; G.lobbyMsg(); }
    } else if (kind === 'M') {
      const i = rest.indexOf(' '), id = +rest.slice(0, i), c = conns.get(id);
      if (!c) return;
      try {
        const d = JSON.parse(rest.slice(i + 1));
        if (!c.player) { if (d.t === 'hello') c.player = G.hello(id, c.local, d); }
        else if (d.t === 'hello') G.hello(id, c.local, d);
        else G.message(c.player, d);
      } catch (e) { console.warn(e.message); }
    }
  };
  return G;
}

/* اتصال منطق میزبان به رله‌ی داخل برنامه */
function runHost() {
  let ws, ready = false;
  const G = createHost(DATA, (ids, text) => { if (ready && ws.readyState === 1) ws.send(ids.join(',') + '|' + text); });
  const connect = () => {
    ws = new WebSocket('ws://' + location.host + '/ws?role=server');
    ws.onopen = () => { ready = true; };
    ws.onmessage = e => G.relay(e.data);
    ws.onclose = () => { ready = false; setTimeout(connect, 500); };
  };
  connect();
  let last = performance.now();
  setInterval(() => {
    const t = performance.now(), dt = Math.min(.2, (t - last) / 1000); last = t;
    G.tick(dt); G.snapshot();
  }, 50);
  window.hostGame = G;
}
