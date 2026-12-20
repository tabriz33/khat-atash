'use strict';
const $=s=>document.querySelector(s);
const clamp=(v,a,b)=>v<a?a:v>b?b:v;
const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const store={get(k,d){try{const v=localStorage.getItem('fire_'+k);return v==null?d:JSON.parse(v)}catch(e){return d}},set(k,v){try{localStorage.setItem('fire_'+k,JSON.stringify(v))}catch(e){}}};
const CELL=2, TEAM={T:'Terrorists',C:'Counter-Terrorists'}, MAPNAME={kavir:'Desert Town',dehkade:'Old Village',mabad:'Jungle Temple',yakh:'Ice Arena',bazaar:'Bazaar',anbar:'Warehouse',italy:'Little Italy',office:'Office Block',dustyard:'Dust Yard',trainyard:'Train Yard',cobble:'Cobble Square',nuke:'Power Plant'};
let key=store.get('key'); if(!key){key=Math.random().toString(36).slice(2)+Date.now();store.set('key',key)}
let name=store.get('name',''), ws=null, W={}, ITEMS={}, MAPS={}, myId=0, lobby=null, playing=false, mode='bomb';
const opt=Object.assign({sens:1,scopeSens:.5,vol:.7,quality:1,autofire:false,opacity:.75},store.get('opt',{}));
const prof=Object.assign({chC:0,chT:0,ws:0,sight:'',supp:false,boxes:1,skins:[0],chars:[],kills:0,matches:0},store.get('prof',{}));
const saveProf=()=>store.set('prof',prof);

/* ================= صدا ================= */
let ac=null, master=null, noise=null;
function audio(){
  if(ac){ac.state==='suspended'&&ac.resume();return}
  const C=window.AudioContext||window.webkitAudioContext; if(!C)return;
  ac=new C(); master=ac.createGain(); master.gain.value=opt.vol; master.connect(ac.destination);
  noise=ac.createBuffer(1,ac.sampleRate,ac.sampleRate);
  const d=noise.getChannelData(0); for(let i=0;i<d.length;i++)d[i]=Math.random()*2-1;
  try{initSound()}catch(e){console.error(e)}
}
function burst(vol,dur,freq,type='lowpass'){
  if(!ac||vol<.01)return; const s=ac.createBufferSource(),f=ac.createBiquadFilter(),g=ac.createGain();
  s.buffer=noise;f.type=type;f.frequency.value=freq;g.gain.setValueAtTime(vol,ac.currentTime);g.gain.exponentialRampToValueAtTime(.001,ac.currentTime+dur);
  s.connect(f).connect(g).connect(master);s.start(0,Math.random()*.4,dur);
}
function beep(vol,freq,dur,type='square'){
  if(!ac||vol<.01)return; const o=ac.createOscillator(),g=ac.createGain();o.type=type;o.frequency.value=freq;
  g.gain.setValueAtTime(vol,ac.currentTime);g.gain.exponentialRampToValueAtTime(.001,ac.currentTime+dur);o.connect(g).connect(master);o.start();o.stop(ac.currentTime+dur);
}
const near=(p,range=50)=>p?clamp(1-Math.hypot(p[0]-me.pos[0],p[2]-me.pos[2])/range,0,1):1;

/* ================= شبکه ================= */
function connect(){
  if(ws&&ws.readyState<2)return;
  const s=new WebSocket((location.protocol==='https:'?'wss://':'ws://')+location.host+'/ws'); ws=s;
  s.onopen=()=>{$('#net').classList.add('hide');hello(s)};
  s.onmessage=e=>{try{handle(JSON.parse(e.data))}catch(err){console.error(err)}};
  s.onclose=()=>{if(ws!==s)return;ws=null;$('#net').classList.remove('hide');setTimeout(connect,1200)};
}
/* تا وقتی منطق میزبان آماده نشده، سلام را تکرار کن */
let welcomed=null;
function hello(s){if(ws!==s||welcomed===s)return;send({t:'hello',name,key,ch:prof.chC,ws:prof.ws});setTimeout(()=>hello(s),1500)}
const send=o=>{if(ws&&ws.readyState===1)ws.send(JSON.stringify(o))};
document.addEventListener('visibilitychange',()=>{if(!document.hidden&&name&&!ws)connect()});

/* ================= وضعیت ================= */
const me={pos:[0,0,0],vy:0,yaw:0,pitch:0,crouch:false,ground:true,alive:false,hp:100,armor:0,money:800,team:'T',primary:null,secondary:null,
  nades:{he:0,flash:0,smoke:0},cur:'knife',seq:0,eye:1.55,step:0,ch:0,ws:0,att:{}};
let ammo={}, snap=null, others=new Map(), world=null, shotCd=0, reloadT=0, scoped=false, recoil=0, kick=0, spreadHeat=0;
let bombT=0, tracers=[], sparks=[], booms=[], canBuy=false, prog=0, flashT=0, dmgT=0, trigger=false, semiLock=false, useHeld=false, specId=0, shake=0;

function handle(m){
  switch(m.t){
  case 'welcome':welcomed=ws;if(playing)stopGame();myId=m.id;W=m.weapons;ITEMS=m.items;MAPS=m.maps;others.clear();break;
  case 'lobby':lobby=m;if(!playing)drawMenu();break;
  case 'start':mode=m.mode;startGame(m.map);break;
  case 'tolobby':stopGame();break;
  case 'spawn':me.pos=m.pos.slice();me.yaw=m.yaw;me.pitch=0;me.vy=0;me.seq=m.seq;me.alive=true;ammo={};reloadT=0;setScope(false);me.fresh=true;break;
  case 'me':{const was=me.cur;Object.assign(me,{hp:m.hp,armor:m.armor,money:m.money,team:m.team,primary:m.primary,secondary:m.secondary,nades:m.nades,kit:m.kit,bomb:m.bomb,alive:m.alive});
    if(me.fresh){me.fresh=false;equip(me.primary||me.secondary||'knife')}
    else if(!owns(was))equip(me.primary||me.secondary||'knife');
    if(!me.alive){setScope(false);closePanels()}
    drawSlots();drawVit();if(!$('#buy').classList.contains('hide'))drawBuy();break}
  case 'got':ammo[m.w]=fullAmmo(m.w);if(m.w!=='knife'){me[W[m.w].cat==='pistol'?'secondary':'primary']=m.w;equip(m.w)}break;
  case 'snap':onSnap(m);break;
  case 'go':banner('شروع! 🔥',1.5);playSnd('go',.6);break;
  case 'note':note(m.text);break;
  case 'kill':feed(m);if(m.k===name&&m.kt!==m.vt&&++prof.kills%10===0){prof.boxes++;note('🎁 +1 gift box')}saveProf();break;
  case 'hitok':hitMarker(m);break;
  case 'hurt':dmgT=1;shake=.25;{const a=Math.atan2(-(m.from[0]-me.pos[0]),-(m.from[2]-me.pos[2]))-me.yaw;
    const s=Math.sin(a);$('#dmg').style.boxShadow=`inset ${Math.round(s*90)}px 0 90px 30px #c00`}playSnd('flesh',.8);if(Math.random()<.6)playSnd('hurt',.5);break;
  case 'shot':{const a=[m.a[0],m.a[1]+1.35,m.a[2]];tracers.push({a,b:m.b,t:.08});playGun(m.w,m.a,.95,false,m.w==='usp');cycleSound(m.w,m.a);whizAt(m.a,m.b);if(m.w!=='knife')playSnd('impact',.5,m.b,{range:40,ref:6});else playSnd('stab',.6,m.b,{range:15});break}
  case 'boom':{const v=near(m.pos,70);if(m.k==='flash')playSnd('flash',.9,m.pos,{range:90,ref:18});else if(m.k==='smoke')playSnd('smoke',.7,m.pos,{range:60,ref:12});
    else{playSnd(m.k==='c4'?'c4':'he',1.3,m.pos,{range:160,ref:30,wet:.5});shake=Math.max(shake,v*(m.k==='c4'?1:.5));booms.push({p:m.pos,t:0,big:m.k==='c4'?4:1})}break}
  case 'flashed':flashT=m.s;break;
  case 'beep':playSnd('beep',.55,m.pos,{range:70,ref:14});break;
  case 'planted':banner('💣 بمب کاشته شد!',2.5);playSnd('planted',.9);break;
  case 'supply':note('🎁 Gift box: '+m.prize);prof.boxes+=0;saveProf();for(const k in ammo)ammo[k]=fullAmmo(k);playSnd('pickup',.7);break;
  case 'round':if(/خنثی/.test(m.reason))playSnd('defused',.9);banner(`${m.win==='T'?'تیم مهاجم':'تیم پلیس'} برد — ${m.reason}`,5);playSnd(m.win===me.team?'pickup':'die',.5);break;
  case 'match':prof.boxes++;saveProf();banner(`🏆 برنده‌ی بازی: ${TEAM[m.win]}  (${m.score.C} - ${m.score.T})`,11);showBoard(true);break;
  }
}
function onSnap(m){
  const t=performance.now();
  if(snap&&m.round!==snap.round){tracers=[];booms=[];$('#feed').innerHTML=''}
  if(m.prog>0){bombT-=1;if(bombT<=0){bombT=me.team==='T'?3:2;playSnd(me.team==='T'?'plantkey':'defkey',.55)}}else bombT=0;
  snap=m;canBuy=m.canBuy;prog=m.prog;
  const seen=new Set();
  for(const [id,x,y,z,yaw,pit,cr,w,al,team,ch,wsk] of m.p){
    seen.add(id); if(id===myId){me.team=team;me.ch=team==='C'?prof.chC:prof.chT;me.ws=prof.ws;me.att=attOf();continue}
    let o=others.get(id);
    if(!o){o={id,pos:[x,y,z],yaw,walk:0};others.set(id,o)}
    Object.assign(o,{from:o.pos.slice(),to:[x,y,z],fy:o.yaw,ty:yaw,t0:t,pitch:pit,crouch:cr,w,alive:!!al,team,ch,ws:wsk});
  }
  for(const id of others.keys())if(!seen.has(id))others.delete(id);
}

/* ================= نقشه و برخورد ================= */
let solids=[];
const BOXH={'#':4,c:1.1,C:2.3};
function buildWorld(k){
  const m=MAPS[k]; world={k,w:m.w,h:m.h,g:m.g,sites:m.sites}; solids=[];
  for(let z=0;z<m.h;z++)for(let x=0;x<m.w;x++){const ch=m.g[z][x]; if(ch==='.')continue;
    const i=ch==='#'?0:.15; solids.push({x0:x*CELL+i,x1:(x+1)*CELL-i,z0:z*CELL+i,z1:(z+1)*CELL-i,h:BOXH[ch],ch,x,z})}
}
function cellBoxes(x,z,r){
  const out=[];
  for(let cz=Math.floor((z-r)/CELL);cz<=Math.floor((z+r)/CELL);cz++)for(let cx=Math.floor((x-r)/CELL);cx<=Math.floor((x+r)/CELL);cx++){
    const ch=(world.g[cz]||'')[cx]; if(ch==='.')continue;
    if(!ch){out.push({x0:cx*CELL,x1:cx*CELL+CELL,z0:cz*CELL,z1:cz*CELL+CELL,h:9});continue}
    const i=ch==='#'?0:.15; out.push({x0:cx*CELL+i,x1:(cx+1)*CELL-i,z0:cz*CELL+i,z1:(cz+1)*CELL-i,h:BOXH[ch]});
  }
  return out;
}
const R=.36;
function blocked(x,z,y){return cellBoxes(x,z,R).some(b=>b.h>y+.3&&x+R>b.x0&&x-R<b.x1&&z+R>b.z0&&z-R<b.z1)}
function groundAt(x,z,y){let g=0;for(const b of cellBoxes(x,z,R))if(b.h<=y+.3&&x+R>b.x0&&x-R<b.x1&&z+R>b.z0&&z-R<b.z1)g=Math.max(g,b.h);return g}
function rayBox(o,d,x0,y0,z0,x1,y1,z1){
  let tn=0,tf=1e9;const lo=[x0,y0,z0],hi=[x1,y1,z1];
  for(let i=0;i<3;i++){
    if(Math.abs(d[i])<1e-8){if(o[i]<lo[i]||o[i]>hi[i])return 1e9;continue}
    let a=(lo[i]-o[i])/d[i],b=(hi[i]-o[i])/d[i];if(a>b){const s=a;a=b;b=s}
    tn=Math.max(tn,a);tf=Math.min(tf,b);if(tn>tf)return 1e9;
  }
  return tn;
}
function rayWorld(o,d){
  let t=d[1]<0?-o[1]/d[1]:120;
  for(const b of solids){const h=rayBox(o,d,b.x0,0,b.z0,b.x1,b.h,b.z1);if(h<t)t=h}
  return t;
}
/* برخورد تیر با بازیکن‌ها: ناحیه 0 سر، 1 بدن، 2 پا */
function rayPlayers(o,d,maxT){
  let best=null,bt=maxT;
  for(const p of others.values()){
    if(!p.alive||p.team===me.team)continue;
    const h=p.crouch?1.25:1.75,[x,y,z]=p.pos;
    const head=rayBox(o,d,x-.21,y+h-.36,z-.21,x+.21,y+h+.04,z+.21);
    const body=rayBox(o,d,x-.36,y+h*.45,z-.36,x+.36,y+h-.36,z+.36);
    const legs=rayBox(o,d,x-.3,y,z-.3,x+.3,y+h*.45,z+.3);
    const t=Math.min(head,body,legs);
    if(t<bt){bt=t;best={id:p.id,zone:t===head?0:t===body?1:2}}
  }
  return {hit:best,t:bt};
}
const dirOf=(yaw,pit)=>[-Math.sin(yaw)*Math.cos(pit),Math.sin(pit),-Math.cos(yaw)*Math.cos(pit)];
const eyePos=()=>[me.pos[0],me.pos[1]+me.eye,me.pos[2]];

/* ================= اسلحه ================= */
const owns=w=>w==='knife'||w===me.primary||w===me.secondary||(W[w]===undefined&&me.nades[w]>0);
const fullAmmo=w=>({m:W[w].mag,r:W[w].res});
const am=w=>ammo[w]||(ammo[w]=fullAmmo(w));
const isNade=w=>w==='he'||w==='flash'||w==='smoke';
function equip(w){if(!w)return;me.cur=w;me.att=attOf();reloadT=0;shotCd=Math.max(shotCd,.25);setScope(false);drawSlots();drawVit();playSnd('equip',.5);if(W[w]&&!['knife','pistol'].includes(W[w].cat)&&!isNade(w))setTimeout(()=>playSnd('bolt',.45),260)}
/* دوربین‌های قابل نصب: دات قرمز و ای‌سی‌او‌جی؛ تک‌تیرانداز دوربین خودش را دارد */
const attOf=()=>{const w=W[me.cur]||{},m=MODELS.weapons[me.cur]||{mk:{}};return{sight:w.cat==='sniper'||w.cat==='pistol'||w.cat==='shotgun'||!m.mk.OpticMount?'':prof.sight,supp:prof.supp&&w.cat!=='knife'&&!isNade(me.cur)&&!!(m.mk.Muzzle)}};
function zoomOf(){const w=W[me.cur]||{},z=w.zoom||0;if(w.cat==='sniper')return z;const s=attOf().sight;return s==='acog'?2.4:s==='reddot'?1.35:z||1.2}
function setScope(on){const z=zoomOf(),sg=attOf().sight;scoped=on&&!!(W[me.cur]||{}).zoom;me.att=attOf();
  $('#scope').style.opacity=scoped&&z>=3?1:0;$('#dot').style.opacity=scoped&&z<3&&sg==='reddot'?1:0;$('#chev').style.opacity=scoped&&z<3&&sg==='acog'?1:0;$('#cross').style.display=scoped?'none':''}
function reload(){const w=W[me.cur];if(!w||!w.mag||reloadT>0)return;const a=am(me.cur);if(a.m>=w.mag||a.r<=0)return;reloadT=w.rel;setScope(false);reloadSound(w);drawVit()}
function throwNade(k){
  if(!me.alive||me.nades[k]<=0)return;
  const d=dirOf(me.yaw,me.pitch+.15);me.nades[k]--;send({t:'throw',k,v:d.map(v=>v*16)});playSnd('pin',.6);
  equip(me.primary||me.secondary||'knife');
}
function fire(){
  if(!me.alive||!snap||snap.phase!=='live'||shotCd>0)return;
  if(isNade(me.cur)){if(!semiLock){semiLock=true;shotCd=.6;throwNade(me.cur)}return}
  const w=W[me.cur]; if(!w)return;
  if(!w.auto&&semiLock)return;
  if(w.mag){const a=am(me.cur);if(reloadT>0)return;if(a.m<=0){reload();return}a.m--}
  semiLock=true; shotCd=60/w.rpm;
  const o=eyePos(), moving=Math.hypot(input.mx,input.my)>.3;
  let spread=w.spread*(moving?2.2:1)*(me.ground?1:4)*(me.crouch?.65:1)+spreadHeat;
  if((w.cat==='sniper')&&!scoped)spread+=.06; else if(scoped)spread*=.5;
  if(me.att&&me.att.supp)spread*=1.1;
  const hits=[];let end=null;
  for(let i=0;i<w.pellets;i++){
    const d=dirOf(me.yaw+(Math.random()-.5)*spread*2,me.pitch+recoil+(Math.random()-.5)*spread*2);
    const wall=rayWorld(o,d), r=rayPlayers(o,d,me.cur==='knife'?2.4:wall), t=r.hit?r.t:Math.min(wall,me.cur==='knife'?2.4:120);
    const pt=[o[0]+d[0]*t,o[1]+d[1]*t,o[2]+d[2]*t];
    if(r.hit)hits.push([r.hit.id,r.hit.zone]); else if(me.cur!=='knife'&&t<100)sparks.push({p:pt,t:.25});
    end=pt;
    if(me.cur!=='knife'&&i<3)tracers.push({a:[o[0]+Math.cos(me.yaw)*.15+d[0],o[1]-.15+d[1],o[2]-Math.sin(me.yaw)*.15+d[2]],b:pt,t:.05});
  }
  send({t:'fire',w:me.cur,hits,end:end.map(v=>+v.toFixed(2))});
  playGun(me.cur,null,.9,true,(me.att&&me.att.supp)||me.cur==='usp');cycleSound(me.cur,null); kick=1; recoil+=w.rec; spreadHeat=Math.min(.05,spreadHeat+w.rec*.45);
  if(w.cat==='sniper'&&zoomOf()>=3)setScope(false);
  drawVit();
  if(w.mag&&am(me.cur).m===0)reload();
}

/* ================= فیزیک ================= */
const input={mx:0,my:0,jx:0,jy:0};
const keys={};
function update(dt){
  input.mx=clamp(input.jx+(keys.KeyD?1:0)-(keys.KeyA?1:0),-1,1);
  input.my=clamp(input.jy+(keys.KeyW?1:0)-(keys.KeyS?1:0),-1,1);
  shotCd=Math.max(0,shotCd-dt); spreadHeat=Math.max(0,spreadHeat-dt*.09); recoil=Math.max(0,recoil-dt*(.06+recoil*5));
  kick=Math.max(0,kick-dt*8); shake=Math.max(0,shake-dt*1.5);
  if(reloadT>0){reloadT-=dt;if(reloadT<=0){const a=am(me.cur),n=Math.min(W[me.cur].mag-a.m,a.r);a.m+=n;a.r-=n;drawVit()}}
  if(!me.alive){spectate(dt);return}
  const w=W[me.cur]||{speed:.95}, frozen=snap&&snap.phase==='freeze';
  me.crouch=!!(input.crouch||keys.KeyC||keys.ShiftLeft);
  const sp=5.6*w.speed*(me.crouch?.45:1)*(scoped?.5:1);
  if(!frozen){
    const s=Math.sin(me.yaw),c=Math.cos(me.yaw);let {mx,my}=input;const l=Math.hypot(mx,my);if(l>1){mx/=l;my/=l}
    const dx=(c*mx-s*my)*sp*dt, dz=(-s*mx-c*my)*sp*dt;
    if(dx&&!blocked(me.pos[0]+dx,me.pos[2],me.pos[1]))me.pos[0]+=dx;
    if(dz&&!blocked(me.pos[0],me.pos[2]+dz,me.pos[1]))me.pos[2]+=dz;
    if(me.ground&&l>.5&&!me.crouch){me.step+=dt*sp;if(me.step>2.3){me.step=0;playSnd('step',.22)}}
  }
  if((input.jump||keys.Space)&&me.ground&&!frozen){me.vy=6.4;me.ground=false;input.jump=false}
  me.vy-=17*dt; me.pos[1]+=me.vy*dt;
  const g=groundAt(me.pos[0],me.pos[2],me.pos[1]-me.vy*dt);
  if(me.pos[1]<=g){if(!me.ground&&me.vy<-5)playSnd('land',.4);me.pos[1]=g;me.vy=0;me.ground=true}else me.ground=false;
  me.eye+=((me.crouch?1.05:1.55)-me.eye)*Math.min(1,dt*12);
  let auto=false;
  if(opt.autofire&&me.cur!=='knife'&&!isNade(me.cur)){const o=eyePos(),d=dirOf(me.yaw,me.pitch);
    auto=!!rayPlayers(o,d,rayWorld(o,d)).hit&&(W[me.cur].cat!=='sniper'||scoped)}
  if(trigger||auto||keys.KeyF){if(auto&&!trigger)semiLock=false;fire()}else semiLock=false;
}
function spectate(dt){
  const mates=[...others.values()].filter(p=>p.alive&&p.team===me.team);
  const t=mates.find(p=>p.id===specId)||mates[0]||[...others.values()].find(p=>p.alive);
  if(!t)return; specId=t.id;
  const d=dirOf(me.yaw,me.pitch), o=[t.pos[0],t.pos[1]+2,t.pos[2]], back=Math.min(3.5,rayWorld(o,d.map(v=>-v))-.3);
  me.pos=[o[0]-d[0]*back,o[1]-d[1]*back-1.55,o[2]-d[2]*back]; me.eye=1.55;
}

function reloadSound(w){
  const cat=w.cat,at=(n,t,v=.5)=>setTimeout(()=>{if(reloadT>0||n==='bolt')playSnd(n,v)},t*1000);
  if(cat==='shotgun'){for(let i=0;i<4;i++)at('tick',.35*i+.2,.5);at('pump',w.rel*.85,.55)}
  else{at('magout',.25,.5);at('magin',w.rel*.58,.55);if(cat!=='pistol'&&cat!=='smg')at('bolt',w.rel*.88,.5);else at('tick',w.rel*.9,.4)}
}
function whizAt(a,b){ // گلوله از کنار سر رد شود
  if(!b||!me.alive)return; const o=[a[0],a[1]+1.35,a[2]],ex=me.pos[0],ey=me.pos[1]+me.eye,ez=me.pos[2];
  const dx=b[0]-o[0],dy=b[1]-o[1],dz=b[2]-o[2],l2=dx*dx+dy*dy+dz*dz||1,t=clamp(((ex-o[0])*dx+(ey-o[1])*dy+(ez-o[2])*dz)/l2,0,1);
  const px=o[0]+dx*t,py=o[1]+dy*t,pz=o[2]+dz*t,d=Math.hypot(ex-px,ey-py,ez-pz);
  if(d<2.2&&t>.02&&t<.98&&Math.hypot(o[0]-ex,o[2]-ez)>4)playSnd('whiz',.7*(1-d/2.6),[px,py,pz],{ref:3,range:10,wet:.05});
}

function cycleSound(w,pos){ // گلنگدن بعد از شلیک تک‌تیرانداز و پمپ شاتگان
  const c=(W[w]||{}).cat; if(c==='sniper')setTimeout(()=>playSnd('bolt',.6,pos,{range:25,ref:5}),w==='dm7'?450:650);
  else if(c==='shotgun')setTimeout(()=>playSnd('pump',.65,pos,{range:25,ref:5}),w==='m870'?420:300);
}
