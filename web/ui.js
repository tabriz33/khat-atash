/* ================= دکمه‌ها و چیدمان ================= */
const ICON={
 fire:'<svg viewBox="0 0 24 24"><path d="M12 2c2 2.5 3 5 3 7v9H9V9c0-2 1-4.500 3-7zM9 19h6v3H9z"/></svg>',
 aim:'<svg viewBox="0 0 24 24"><path d="M11 1h2v3.100A8 8 0 0 1 19.900 11H23v2h-3.100A8 8 0 0 1 13 19.900V23h-2v-3.100A8 8 0 0 1 4.100 13H1v-2h3.100A8 8 0 0 1 11 4.100zM12 6a6 6 0 1 0 0 12 6 6 0 0 0 0-12zm0 4a2 2 0 1 1 0 4 2 2 0 0 1 0-4z"/></svg>',
 jump:'<svg viewBox="0 0 24 24"><path d="M12 3l8 9h-5v9H9v-9H4z"/></svg>',
 crouch:'<svg viewBox="0 0 24 24"><path d="M12 21l-8-9h5V3h6v9h5z"/></svg>',
 reload:'<svg viewBox="0 0 24 24"><path d="M12 4a8 8 0 1 1-7.700 10h2.600A5.500 5.500 0 1 0 8 8.100L11 11H3V3l3.200 3.200A8 8 0 0 1 12 4z"/></svg>'};
// id: [عنوان, x, y, اندازه] — x و y کسری از صفحه، اندازه بر حسب درصد ارتفاع
const DEF={joy:['حرکت',.14,.72,34],fire:['تیر',.87,.66,19],fire2:['تیر چپ',.06,.50,13],aim:['دوربین',.90,.40,13],jump:['پرش',.95,.85,13],
 crouch:['نشستن',.82,.90,12],reload:['خشاب',.75,.73,12],use:['کاشت/خنثی',.66,.50,14],nade:['نارنجک',.66,.70,12],
 buy:['خرید',.20,.30,11],score:['امتیاز',.28,.10,9],menu:['تنظیم',.72,.10,9],slots:['اسلحه‌ها',.50,.84,9]};
const TXT={use:'💣',nade:'🧨',buy:'🛒',score:'📊',menu:'⚙️',fire2:ICON.fire,joy:'<div id="knob"></div>',slots:''};
let layout=store.get('layout',{}), editing=false, sel=null;
if(!store.get('glass',0)){opt.opacity=.9;store.set('opt',opt);store.set('glass',1)}
const L=id=>layout[id]||(layout[id]={x:DEF[id][1],y:DEF[id][2],s:DEF[id][3]});
const hud=$('#hud'), btn={};
for(const id in DEF){const e=document.createElement('div');e.className='btn';e.id='b_'+id;e.dataset.id=id;e.innerHTML=ICON[id]||`<span>${TXT[id]}</span>`;if(id==='joy')e.innerHTML=TXT.joy;hud.appendChild(e);btn[id]=e}
function place(){
  const H=innerHeight,W_=innerWidth;
  for(const id in DEF){const l=L(id),e=btn[id],s=l.s*H/100;e.style.left=l.x*W_+'px';e.style.top=l.y*H+'px';e.style.opacity=opt.opacity;e.style.fontSize=s*.42+'px';
    if(id==='slots'){e.style.width='max-content';e.style.height='auto';e.style.zoom=l.s/9}else{e.style.width=e.style.height=s+'px'}}
  if(btn.slots.style.zoom){const z=+btn.slots.style.zoom;btn.slots.style.left=L('slots').x*W_/z+'px';btn.slots.style.top=L('slots').y*H/z+'px'}
}
addEventListener('resize',place);
function drawSlots(){
  const list=[me.primary,me.secondary,'knife',...['he','flash','smoke'].filter(k=>me.nades[k]>0)].filter(Boolean);
  const nm=k=>isNade(k)?{he:'🧨',flash:'✨',smoke:'💨'}[k]+'×'+me.nades[k]:(W[k]||{}).name;
  btn.slots.innerHTML=list.map(k=>`<b data-w="${k}" class="${k===me.cur?'on':''}">${nm(k)}</b>`).join('')||'<b>—</b>';
}
function drawVit(){
  const w=W[me.cur];let a='';
  if(w&&w.mag){const x=am(me.cur);a=reloadT>0?'⟳':`${x.m} / ${x.r}`}else if(isNade(me.cur))a='×'+me.nades[me.cur];
  $('#vit').innerHTML=me.alive?`❤ ${Math.max(0,me.hp)} &nbsp; 🛡 ${me.armor} &nbsp; $${me.money} &nbsp; <span style="color:#fff">${a}</span>${me.bomb?' 💣':''}${me.kit?' 🧰':''}`:'👁 تماشاچی — برای بازیکن بعدی «پرش» را بزن';
}

/* لمس */
const touches=new Map();
function buttonAt(e){const t=e.target.closest&&e.target.closest('.btn,#b_slots b');return t}
function look(dx,dy){
  const k=.0052*opt.sens*(scoped?opt.scopeSens*2/(W[me.cur].zoom):1);
  me.yaw-=dx*k;me.pitch=clamp(me.pitch-dy*k,-1.45,1.45);
}
function joyMove(t,x,y){
  const r=L('joy').s*innerHeight/200;let dx=(x-t.cx)/r,dy=(y-t.cy)/r;const l=Math.hypot(dx,dy);if(l>1){dx/=l;dy/=l}
  input.jx=Math.abs(dx)<.12?0:dx;input.jy=Math.abs(dy)<.12?0:-dy;
  $('#knob').style.left=29+dx*35+'%';$('#knob').style.top=29+dy*35+'%';
}
addEventListener('pointerdown',e=>{
  if(!playing)return; audio();
  if(e.target.closest('.panel,.screen,#ebar'))return;
  e.preventDefault();
  const b=buttonAt(e);
  if(editing){
    const first=[...touches.values()].find(t=>t.type==='edit');
    if(first){const l=L(first.id);first.type='pinch';touches.set(e.pointerId,{type:'pinch2',first,d0:Math.hypot(e.clientX-first.x,e.clientY-first.y)||1,s0:l.s,x:e.clientX,y:e.clientY});return}
    const el=b&&b.closest('.btn');if(el){sel=el.dataset.id;touches.set(e.pointerId,{type:'edit',id:sel,x:e.clientX,y:e.clientY,dx:el.offsetLeft*(sel==='slots'?el.style.zoom||1:1)-e.clientX,dy:el.offsetTop*(sel==='slots'?el.style.zoom||1:1)-e.clientY});markSel()}return}
  if(e.pointerType==='mouse'&&!b){cv.requestPointerLock&&cv.requestPointerLock();trigger=e.button===0;if(e.button===2)setScope(!scoped);return}
  const t={x:e.clientX,y:e.clientY,type:'look'};
  if(b&&b.dataset.w){equip(b.dataset.w);return}
  const id=b&&b.dataset.id;
  if(id==='joy'||(!id&&e.clientX<innerWidth*.42)){
    const j=L('joy');t.type='joy';
    if(id==='joy'){t.cx=j.x*innerWidth;t.cy=j.y*innerHeight}else{t.cx=e.clientX;t.cy=e.clientY}
    joyMove(t,e.clientX,e.clientY);
  }else if(id){
    t.btn=id;btn[id].classList.add('act');
    if(id==='fire'||id==='fire2'){trigger=true;t.type='fire'}
    else if(id==='aim')setScope(!scoped);
    else if(id==='jump'){if(me.alive)input.jump=true;else{const m=[...others.values()].filter(p=>p.alive&&p.team===me.team);if(m.length)specId=m[(m.findIndex(p=>p.id===specId)+1)%m.length].id}}
    else if(id==='crouch'){input.crouch=!input.crouch}
    else if(id==='reload')reload();
    else if(id==='use'){useHeld=true;send({t:'use',on:true})}
    else if(id==='nade'){const k=['he','flash','smoke'].filter(k=>me.nades[k]>0);if(k.length)equip(k[(k.indexOf(me.cur)+1)%k.length]);else note('نارنجک نداری؛ از فروشگاه بخر')}
    else if(id==='buy')togglePanel('buy');
    else if(id==='score')togglePanel('board');
    else if(id==='menu')togglePanel('opts');
    if(id==='jump'||id==='aim')t.type='look';
  }
  touches.set(e.pointerId,t);
},{passive:false});
addEventListener('pointermove',e=>{
  if(document.pointerLockElement===cv){look(e.movementX*.5,e.movementY*.5);return}
  const t=touches.get(e.pointerId);if(!t)return;
  if(t.type==='edit'){t.x=e.clientX;t.y=e.clientY;const l=L(t.id);l.x=clamp((e.clientX+t.dx)/innerWidth,.03,.97);l.y=clamp((e.clientY+t.dy)/innerHeight,.05,.95);place();return}
  if(t.type==='pinch'){t.x=e.clientX;t.y=e.clientY;return}
  if(t.type==='pinch2'){t.x=e.clientX;t.y=e.clientY;resize(t.first.id,t.s0*Math.hypot(t.x-t.first.x,t.y-t.first.y)/t.d0);return}
  if(t.type==='joy')return joyMove(t,e.clientX,e.clientY);
  look(e.clientX-t.x,e.clientY-t.y);t.x=e.clientX;t.y=e.clientY;
});
let fsTried=false;
function release(e){
  if(playing&&!fsTried&&e.pointerType==='touch'){fsTried=true;if(!document.fullscreenElement)fullscreen()}
  if(e.pointerType==='mouse')trigger=false;
  const t=touches.get(e.pointerId);if(!t)return;touches.delete(e.pointerId);
  if(t.btn)btn[t.btn].classList.remove('act');
  if(t.btn==='crouch'&&input.crouch)btn.crouch.classList.add('act');
  if(t.type==='joy'){input.jx=input.jy=0;$('#knob').style.left=$('#knob').style.top='29%'}
  if(t.btn==='fire'||t.btn==='fire2')trigger=false;
  if(t.btn==='use'){useHeld=false;send({t:'use',on:false})}
}
addEventListener('pointerup',release);addEventListener('pointercancel',release);
addEventListener('contextmenu',e=>e.preventDefault());
addEventListener('keydown',e=>{if(!playing||e.repeat)return;keys[e.code]=true;
  if(e.code==='KeyR')reload();if(e.code==='KeyB')togglePanel('buy');if(e.code==='Tab'){e.preventDefault();togglePanel('board')}
  if(e.code==='KeyE')send({t:'use',on:true});if(e.code==='Digit1'&&me.primary)equip(me.primary);if(e.code==='Digit2'&&me.secondary)equip(me.secondary);if(e.code==='Digit3')equip('knife')});
addEventListener('keyup',e=>{keys[e.code]=false;if(e.code==='KeyE')send({t:'use',on:false})});

/* ویرایش چیدمان: کشیدن برای جابه‌جایی؛ دو انگشت روی دکمه، نوار لغزنده یا + و − برای اندازه */
const clampSize=(id,v)=>clamp(Math.round(v*10)/10,6,id==='slots'?18:50);
function edit(on){editing=on;closePanels();hud.classList.toggle('editing',on);$('#ebar').classList.toggle('hide',!on);sel=sel||'fire';
  trigger=false;input.jx=input.jy=0;touches.clear();if(on){for(const id in btn)btn[id].style.display='';drawEbar()}else{for(const id in btn)btn[id].classList.remove('sel');store.set('layout',layout);store.set('opt',opt)}}
function markSel(){
  for(const id in btn)btn[id].classList.toggle('sel',id===sel);
  const n=$('#ename'),r=$('#esize');if(n)n.textContent=DEF[sel][0];if(r){r.max=sel==='slots'?18:50;r.value=L(sel).s}
}
function resize(id,v){L(id).s=clampSize(id,v);place();markSel()}
function drawEbar(){
  $('#ebar').innerHTML=`<div class="row">دکمه را لمس کن و بکش · انتخاب‌شده: <b id="ename" style="color:#e0cb52"></b></div>
   <div class="row"><span>اندازه</span><button data-k="-">➖</button><input id="esize" type="range" min="6" max="50" step="1"><button data-k="+">➕</button></div>
   <div class="row"><button data-k="all-">همه کوچک‌تر</button><button data-k="all+">همه بزرگ‌تر</button><button data-k="o">شفافیت ${Math.round(opt.opacity*100)}٪</button><button data-k="r">پیش‌فرض</button><button class="go" data-k="ok">ذخیره ✔</button></div>`;
  $('#esize').oninput=e=>resize(sel,+e.target.value);
  $('#ebar').querySelectorAll('button').forEach(b=>b.onclick=()=>{const k=b.dataset.k;
    if(k==='-')resize(sel,L(sel).s-2);if(k==='+')resize(sel,L(sel).s+2);
    if(k==='all-'||k==='all+'){for(const id in DEF)L(id).s=clampSize(id,L(id).s*(k==='all+'?1.1:1/1.1));place();markSel()}
    if(k==='o'){opt.opacity=opt.opacity>=1?.35:Math.min(1,+(opt.opacity+.13).toFixed(2));place();drawEbar()}
    if(k==='r'){layout={};opt.opacity=.9;place();drawEbar()}
    if(k==='ok')edit(false)});
  markSel();
}

/* پنل‌ها */
let openedAt=-1e9;
addEventListener('click',e=>{if(performance.now()-openedAt<450){e.stopPropagation();e.preventDefault()}},true);
function closePanels(){for(const p of['buy','board','opts'])$('#'+p).classList.add('hide')}
function togglePanel(p){const e=$('#'+p),open=e.classList.contains('hide');closePanels();if(open){trigger=false;({buy:drawBuy,board:drawBoard,opts:drawOpts})[p]();e.classList.remove('hide');openedAt=performance.now()}}
const CATS=[['pistol','Pistols'],['smg','SMG'],['shotgun','Shotguns'],['rifle','Rifles'],['sniper','Sniper Rifles'],['heavy','Machine Guns']];
function drawBuy(){
  const b=(id,n,price,have)=>`<button data-i="${id}" ${!canBuy||me.money<price||have?'disabled':''} class="${have?'on':''}">${n}<small>$${price}</small></button>`;
  $('#buy').innerHTML=`<div class="row"><h3>🛒 فروشگاه — $${me.money}</h3><span style="flex:1">${canBuy?'':'⛔ زمان خرید تمام شده'}</span><button id="x">بستن ✕</button></div>`+
   CATS.map(([c,t])=>`<h3>${t}</h3><div class="grid">${Object.entries(W).filter(([,w])=>w.cat===c&&(!w.side||w.side===me.team)).map(([k,w])=>b(k,w.name,w.price,k===me.primary||k===me.secondary)).join('')}</div>`).join('')+
   `<h3>تجهیزات</h3><div class="grid">${Object.entries(ITEMS).filter(([k])=>k!=='kit'||me.team==='C').map(([k,[n,p]])=>b(k,n,p,k==='kit'&&me.kit)).join('')}</div>`;
  $('#x').onclick=closePanels;
  $('#buy').querySelectorAll('[data-i]').forEach(e=>e.onclick=()=>{send({t:'buy',item:e.dataset.i});beep(.2,700,.08,'sine')});
}
function drawBoard(){
  if(!snap)return;const rows=t=>snap.p.filter(p=>p[9]===t).map(p=>[p[0],p[8],...snap.names[p[0]]]).sort((a,b)=>b[3]-a[3])
   .map(([id,al,n,k,d,m])=>`<tr style="${id===myId?'background:#e8931f33':''};opacity:${al?1:.5}"><td>${esc(n)}${al?'':' ☠'}</td><td>${k}</td><td>${d}</td><td>${t===me.team?'$'+m:''}</td></tr>`).join('');
  $('#board').innerHTML=`<div class="row"><h3 style="flex:1">📊 پلیس ${snap.score.C} : ${snap.score.T} مهاجم</h3><button id="x2">بستن ✕</button></div><div class="cols">`+
   ['C','T'].map(t=>`<div><h3 class="t${t}">${TEAM[t]}</h3><table><tr><th>نام</th><th>کشتن</th><th>مرگ</th><th></th></tr>${rows(t)}</table></div>`).join('')+'</div>';
  $('#x2').onclick=closePanels;
}
function showBoard(on){closePanels();if(on){drawBoard();$('#board').classList.remove('hide')}}
function drawOpts(){
  const sl=(k,t,min,max,step)=>`<div class="row"><span style="width:140px">${t}</span><input type="range" data-k="${k}" min="${min}" max="${max}" step="${step}" value="${opt[k]}" style="flex:1;touch-action:none"></div>`;
  const isHost=lobby&&lobby.host;
  $('#opts').innerHTML=`<div class="row"><h3 style="flex:1">⚙️ تنظیمات</h3><button id="x3">بستن ✕</button></div>
   <div class="row"><button class="go" id="edit">🎛️ جابه‌جا کردن دکمه‌ها</button><button id="full">⛶ تمام‌صفحه</button></div>
   ${sl('sens','حساسیت دوربین',.3,3,.1)}${sl('scopeSens','حساسیت دوربین تفنگ',.2,1.5,.1)}${sl('vol','صدا',0,1,.1)}${sl('quality','کیفیت (کم ← زیاد)',0,2,1)}
   <div class="row"><button id="auto" class="${opt.autofire?'on':''}">تیراندازی خودکار وقتی دشمن روی نشانه است: ${opt.autofire?'روشن':'خاموش'}</button></div>
   <h3>پیام سریع به تیم</h3><div class="row">${["دنبالم بیایید","دشمن دیدم!","کمک می‌خوام","برید A","برید B","آفرین!"].map((t,i)=>`<button data-say="${i}">${t}</button>`).join('')}</div>
   ${isHost?'<div class="row"><button id="stop">⏹ پایان بازی و برگشت به تالار</button></div>':''}`;
  $('#x3').onclick=closePanels;$('#edit').onclick=()=>edit(true);$('#full').onclick=fullscreen;
  $('#auto').onclick=()=>{opt.autofire=!opt.autofire;store.set('opt',opt);drawOpts()};
  $('#opts').querySelectorAll('input').forEach(i=>i.oninput=()=>{opt[i.dataset.k]=+i.value;store.set('opt',opt);if(master)master.gain.value=opt.vol});
  $('#opts').querySelectorAll('[data-say]').forEach(b=>b.onclick=()=>{send({t:'say',n:+b.dataset.say});closePanels()});
  const s=$('#stop');if(s)s.onclick=()=>{if(confirm('بازی تمام شود؟'))send({t:'stop'})};
}
async function fullscreen(){try{await document.documentElement.requestFullscreen({navigationUI:'hide'});await screen.orientation.lock('landscape')}catch(e){}}

/* HUD */
let bannerT=0;
function banner(t,s){$('#banner').textContent=t;bannerT=s}
function note(t){const d=document.createElement('div');d.textContent=t;const n=$('#notes');n.appendChild(d);while(n.children.length>3)n.firstChild.remove();setTimeout(()=>d.remove(),3500)}
function feed(m){const d=document.createElement('div');d.innerHTML=`<span class="t${m.kt}">${esc(m.k)}</span> [${esc(m.w)}${m.head?' 🎯':''}] <span class="t${m.vt}">${esc(m.v)}</span>`;
  const f=$('#feed');f.appendChild(d);while(f.children.length>4)f.firstChild.remove();setTimeout(()=>d.remove(),6000)}
function hitMarker(m){const e=$('#hitm');e.style.opacity=1;e.style.color=m.kill?'#f33':m.head?'#fc0':'#fff';clearTimeout(e.t);e.t=setTimeout(()=>e.style.opacity=0,m.kill?350:130);beep(.2,m.head?1500:1000,.05);if(m.kill)beep(.25,500,.18,'triangle')}
const cross=$('#cross');cross.innerHTML='<i></i><i></i><i></i><i></i>';
const radar=$('#radar').getContext('2d');
function drawRadar(){
  const R_=60,s=2.3;radar.clearRect(0,0,120,120);radar.save();radar.translate(R_,R_);radar.rotate(me.yaw);radar.translate(-me.pos[0]*s,-me.pos[2]*s);
  radar.fillStyle='#ffffff30';for(const b of solids)if(Math.abs(b.x0-me.pos[0])<34&&Math.abs(b.z0-me.pos[2])<34)radar.fillRect(b.x0*s,b.z0*s,2*s,2*s);
  radar.font='bold 14px sans-serif';radar.textAlign='center';radar.textBaseline='middle';
  for(const k in world.sites){const q=world.sites[k];radar.fillStyle='#ffc266';radar.save();radar.translate((q[0]+q[2]+1)*s,(q[1]+q[3]+1)*s);radar.rotate(-me.yaw);radar.fillText(k,0,0);radar.restore()}
  const dot=(p,c,r=3)=>{radar.fillStyle=c;radar.beginPath();radar.arc(p[0]*s,p[2]*s,r,0,7);radar.fill()};
  for(const p of others.values())if(p.alive&&p.team===me.team)dot(p.pos,me.team==='T'?'#ff9d45':'#5db4ff');
  if(snap&&snap.bomb&&(me.team==='T'||snap.bomb.state==='planted'))dot(snap.bomb.pos,'#f33',4);
  radar.restore();radar.fillStyle='#fff';radar.beginPath();radar.moveTo(60,53);radar.lineTo(65,65);radar.lineTo(55,65);radar.fill();
}
let hudT=0;
function updateHud(dt){
  flashT=Math.max(0,flashT-dt);$('#flash').style.opacity=clamp(flashT/1.4,0,1);
  dmgT=Math.max(0,dmgT-dt*1.6);$('#dmg').style.opacity=dmgT;
  if(bannerT>0){bannerT-=dt;if(bannerT<=0)$('#banner').textContent=''}
  const w=W[me.cur]||{spread:.02},gap=5+((w.spread||.01)+spreadHeat)*innerHeight*.6+(Math.hypot(input.mx,input.my)>.3?5:0);
  [...cross.children].forEach((e,i)=>{const h=i<2,sg=i%2?1:-1;e.style.width=h?'8px':'2px';e.style.height=h?'2px':'8px';
    e.style.left=(h?sg*gap-(sg<0?8:0):-1)+'px';e.style.top=(h?-1:sg*gap-(sg<0?8:0))+'px'});
  cross.style.visibility=me.alive?'':'hidden';
  if((hudT-=dt)>0)return;hudT=.12;
  drawRadar();drawVit();
  if(!snap)return;
  const t=Math.ceil(snap.timer),mm=Math.floor(t/60)+':'+String(t%60).padStart(2,'0');
  const al=k=>snap.p.filter(p=>p[9]===k&&p[8]).length;
  $('#top').innerHTML=`<span class="tC">${al('C')}👤 ${snap.score.C}</span> &nbsp; ${snap.bomb&&snap.bomb.state==='planted'?'<span style="color:#f44">💣 '+mm+'</span>':snap.phase==='freeze'?'🛒 '+mm:mm} &nbsp; <span class="tT">${snap.score.T} 👤${al('T')}</span>`;
  const p=$('#prog');p.classList.toggle('hide',!(prog>0));p.firstChild.style.width=Math.min(100,prog*100)+'%';
  const inSite=Object.values(world.sites).some(s=>{const x=Math.floor(me.pos[0]/2),z=Math.floor(me.pos[2]/2);return x>=s[0]&&x<=s[2]&&z>=s[1]&&z<=s[3]});
  const b=snap.bomb;const canUse=me.alive&&((me.bomb&&inSite)||(me.team==='C'&&b&&b.state==='planted'&&Math.hypot(b.pos[0]-me.pos[0],b.pos[2]-me.pos[2])<2));
  if(!editing){btn.use.style.display=canUse||useHeld?'':'none';btn.buy.style.display=canBuy?'':'none';btn.aim.style.display=w.zoom?'':'none'}
  if(!$('#board').classList.contains('hide')&&snap.phase!=='over')drawBoard();
}

/* ================= منو و حلقه بازی ================= */
let tab='play';
const swatch=c=>`linear-gradient(90deg,${[c.uniform,c.vest,c.pants,c.helmet].map(v=>`rgb(${v.map(x=>Math.min(255,Math.round(x*340))).join(',')})`).map((x,i)=>x+' '+i*25+'% '+(i+1)*25+'%').join(',')})`;
function openBox(){
  if(prof.boxes<1)return;prof.boxes--;
  const locked=[1,2,3,4,5,6].filter(i=>!prof.skins.includes(i)),i=locked.length&&Math.random()<.85?locked[Math.floor(Math.random()*locked.length)]:1+Math.floor(Math.random()*6),dup=prof.skins.includes(i);
  if(!dup)prof.skins.push(i);else prof.boxes+=0;
  prof.last=WSKINS[i][0]+(dup?' (duplicate)':' — NEW!');saveProf();beep(.3,700,.3,'triangle');drawMenu();
}
function drawMenu(){
  const m=$('#menu');
  const side=(items)=>`<div class="side"><div class="logo">COUNTERMAN<small>OFFLINE · WI-FI · TEAM ACTION</small></div><div style="height:18px"></div>${items}</div>`;
  if(!name){
    m.innerHTML=side('')+`<div class="main"><div class="box" style="max-width:360px;margin-top:20vh"><h3>نام بازیکن</h3><form id="f"><input type="text" id="nm" maxlength="14" placeholder="Name"><div class="row" style="justify-content:center"><button class="go">OK</button></div></form></div></div>`;
    $('#f').onsubmit=e=>{e.preventDefault();name=$('#nm').value.trim();if(!name)return;store.set('name',name);audio();connect();drawMenu()};return;
  }
  if(!lobby){m.innerHTML=side('')+'<div class="main"><p style="text-align:center;margin-top:30vh">Connecting…</p></div>';return}
  const S=lobby.set,h=lobby.host,mine=lobby.players.find(p=>p.id===lobby.you)||{},team=mine.team||'C';
  const opts=(k,list)=>`<div class="row eng">${list.map(([v,t])=>`<button data-set="${k}" data-v='${JSON.stringify(v)}' class="${S[k]===v?'on':''}" ${h?'':'disabled'}>${t}</button>`).join('')}</div>`;
  const nums=[0,1,2,3,4,5].map(n=>[n,n]);
  const items=[['play','New Game','شروع'],['team','Choose Team','تیم و شخصیت'],['load','Loadout','دوربین و اسکین'],['box','Gift Box','باکس هدیه ('+prof.boxes+')']].map(([k,t,f])=>`<button class="item ${tab===k?'on':''}" data-tab="${k}">${t}<small>${f}</small></button>`).join('')
    +`<div style="flex:1"></div>`+(h?'<button class="item go" id="start" style="color:#fff;background:#8a7c26">▶ Start Match</button>':`<div style="padding:8px;color:#9a9">${lobby.running?'Match running…':'Waiting for host…'}</div>`)
    +`<button class="item" id="rename" style="font-size:13px">${esc(name)} ✎</button>`;
  let body='';
  if(tab==='play')body=`<div class="box"><h3>Players join this Wi-Fi / hotspot</h3><div class="url">${(lobby.urls||[]).map(esc).join('<br>')}</div></div>
    <div class="box"><h3 class="eng">MAP</h3>${opts('map',Object.entries(MAPNAME))}</div>
    <div class="box"><h3 class="eng">GAME TYPE</h3>${opts('mode',[['bomb','Bomb / Defuse'],['dm','Team Deathmatch']])}
    <h3 class="eng">ROUNDS TO WIN</h3>${opts('rounds',[[5,5],[8,8],[13,13]])}<h3 class="eng">BOTS — Counter-Terrorists</h3>${opts('botsC',nums)}<h3 class="eng">BOTS — Terrorists</h3>${opts('botsT',nums)}
    <h3 class="eng">BOT SKILL</h3>${opts('diff',[['easy','Easy'],['normal','Normal'],['hard','Hard']])}</div>`;
  if(tab==='team'){
    const key=team==='C'?'chC':'chT';
    body=`<div class="box cols eng">${['C','T'].map(t=>`<div><h3 class="t${t}">${TEAM[t]}</h3>${lobby.players.filter(p=>p.team===t).map(p=>`<div>${esc(p.name)}${p.id===lobby.you?' (you)':''}${p.on?'':' ⚠️'}</div>`).join('')}
      <div class="row"><button data-team="${t}" class="${mine.team===t?'on':''}">${mine.team===t?'✔ Your team':'Join'}</button></div></div>`).join('')}</div>
    <div class="box"><h3 class="eng">CHARACTER — ${TEAM[team]}</h3><div class="chars">${CHARS[team].map((c,i)=>`<button data-ch="${i}" class="${prof[key]===i?'on':''}"><i style="background:${swatch(c.c)}"></i>${c.n}</button>`).join('')}</div></div>`;
  }
  if(tab==='load')body=`<div class="box eng"><h3>SIGHT (rifles, SMG)</h3><div class="row">${[['','Iron sights'],['reddot','Red dot'],['acog','ACOG 4x']].map(([v,t])=>`<button data-sight="${v}" class="${prof.sight===v?'on':''}">${t}</button>`).join('')}</div>
    <h3>SUPPRESSOR</h3><div class="row"><button data-supp="1" class="${prof.supp?'on':''}">${prof.supp?'Attached':'Off'}</button></div>
    <h3>WEAPON SKIN</h3><div class="skins">${WSKINS.map(([n,t],i)=>{const own=prof.skins.includes(i);return`<button data-wskin="${i}" class="${prof.ws===i?'on':''}" ${own?'':'disabled'}><i style="display:block;height:26px;border-radius:2px;margin-bottom:3px;border:1px solid #000;background:rgb(${t.map(x=>Math.min(255,Math.round(x*120))).join(',')})"></i>${own?n:'🔒 '+n}</button>`}).join('')}</div></div>`;
  if(tab==='box')body=`<div class="box eng" style="text-align:center"><h3 style="font-size:22px">🎁 GIFT BOX × ${prof.boxes}</h3><p style="direction:rtl;color:#cdd">هر بازی کامل ۱ باکس، و هر ۱۰ کشته ۱ باکس. جعبه‌های هدیه‌ی داخل نقشه هم جایزه دارند.</p>
    <div style="font-size:90px;margin:10px">🎁</div><button class="go" id="openbox" style="font-size:20px;padding:10px 36px" ${prof.boxes?'':'disabled'}>Open</button>
    ${prof.last?`<h3 style="margin-top:14px">You got: ${prof.last}</h3>`:''}<p style="color:#9a9;margin-top:8px">Skins owned: ${prof.skins.length} / ${WSKINS.length}</p></div>`;
  m.innerHTML=side(items)+`<div class="main">${body}</div>`;
  m.querySelectorAll('[data-tab]').forEach(b=>b.onclick=()=>{tab=b.dataset.tab;drawMenu()});
  m.querySelectorAll('[data-set]').forEach(b=>b.onclick=()=>send({t:'set',k:b.dataset.set,v:JSON.parse(b.dataset.v)}));
  m.querySelectorAll('[data-team]').forEach(b=>b.onclick=()=>send({t:'team',team:b.dataset.team}));
  const look=()=>{saveProf();send({t:'look',ch:team==='C'?prof.chC:prof.chT,ws:prof.ws});drawMenu()};
  m.querySelectorAll('[data-ch]').forEach(b=>b.onclick=()=>{prof[team==='C'?'chC':'chT']=+b.dataset.ch;look()});
  m.querySelectorAll('[data-wskin]').forEach(b=>b.onclick=()=>{prof.ws=+b.dataset.wskin;look()});
  m.querySelectorAll('[data-sight]').forEach(b=>b.onclick=()=>{prof.sight=b.dataset.sight;saveProf();drawMenu()});
  m.querySelectorAll('[data-supp]').forEach(b=>b.onclick=()=>{prof.supp=!prof.supp;saveProf();drawMenu()});
  const ob=$('#openbox');if(ob)ob.onclick=openBox;
  const s=$('#start');if(s)s.onclick=()=>{audio();fullscreen();send({t:'start'})};
  $('#rename').onclick=()=>{name='';drawMenu()};
}
function startGame(map){
  buildWorld(map);buildStatic();others.clear();snap=null;playing=true;me.alive=false;tracers=[];booms=[];sparks=[];flashT=0;
  $('#menu').classList.add('hide');hud.classList.remove('hide');document.body.classList.add('playing');closePanels();$('#banner').textContent='';place();drawSlots();
}
function stopGame(){
  prof.matches++;saveProf();
  playing=false;if(editing)edit(false);closePanels();hud.classList.add('hide');$('#menu').classList.remove('hide');document.body.classList.remove('playing');
  setScope(false);flashT=dmgT=0;$('#flash').style.opacity=$('#dmg').style.opacity=0;document.exitPointerLock&&document.exitPointerLock();
}
let last=performance.now(),netT=0;
function frame(now){
  requestAnimationFrame(frame);
  const dt=Math.min(.15,(now-last)/1000);last=now;
  if(!playing||!world)return;
  for(let left=dt;left>0;left-=.025)update(Math.min(.025,left));
  render(dt);updateHud(dt);
}
setInterval(()=>{if(playing&&me.alive)send({t:'state',seq:me.seq,p:me.pos.map(v=>+v.toFixed(2)),y:+me.yaw.toFixed(2),x:+me.pitch.toFixed(2),c:me.crouch,w:W[me.cur]?me.cur:undefined})},50);
// صفحه‌ی گوشی بازیکن اول‌بار با لمس، صدا را فعال می‌کند
addEventListener('click',audio);
initGL();drawMenu();if(name)connect();requestAnimationFrame(frame);
