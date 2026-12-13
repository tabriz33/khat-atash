// آزمون منطق میزبان با بازی کامل بات‌ها و قانون‌های بمب
const fs = require('fs'), path = require('path'), assert = require('assert');
const web = path.join(__dirname, '..', 'web');
const { createHost, DATA } = new Function(fs.readFileSync(web + '/data.js', 'utf8') + fs.readFileSync(web + '/host.js', 'utf8') + 'return {createHost,DATA}')();
let clock = 1000;
const make = () => createHost(DATA, () => {}, () => clock);
const run = (G, s) => { for (let i = 0; i < s * 20; i++) { clock += .05; G.tick(.05); G.snapshot(); } };
for (const map of Object.keys(DATA.MAPS)) for (const mode of ['bomb', 'dm']) {
  const G = make();
  Object.assign(G.set, { map, mode, botsT: 5, botsC: 5 });
  G.startMatch();
  let n = 0;
  while (G.phase !== 'lobby' && n < 48000) { clock += .05; G.tick(.05); n++; }
  assert.strictEqual(G.phase, 'lobby', map + mode);
  console.log(map, mode, 'finished', JSON.stringify(G.score), 'minutes', (n / 1200).toFixed(1));
}
const G = make();
G.relay('O 1 1'); G.relay('M 1 {"t":"hello","name":"a","key":"a"}'); G.relay('O 2 0'); G.relay('M 2 {"t":"hello","name":"b","key":"b"}');
const [a, b] = G.humans();
assert(G.host() === a);
G.relay('M 1 {"t":"set","k":"botsT","v":0}'); G.relay('M 1 {"t":"set","k":"botsC","v":0}'); G.relay('M 1 {"t":"start"}');
const T = a.team === 'T' ? a : b, C = T === a ? b : a;
const site = () => { const s = G.world.sites.A; return [(Math.floor((s[0] + s[2]) / 2) + .5) * 2, 0, (Math.floor((s[1] + s[3]) / 2) + .5) * 2]; };
G.buy(C, 'kit'); assert(C.kit); run(G, 9); assert(G.phase === 'live' && T.bomb);
T.pos = site(); T.use = true; run(G, 3.2); assert(G.bomb.state === 'planted');
C.pos = G.bomb.pos.slice(); C.use = true; run(G, 3.8); assert.strictEqual(G.score.C, 1);
C.use = false; run(G, 6.5 + 9); T.pos = site(); C.pos = [31, 0, 31]; T.use = true; run(G, 45); assert.strictEqual(G.score.T, 1);
G.relay('X 2'); assert(!b.conn);
console.log('rules OK');
