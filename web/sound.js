/* صدای واقعی‌تر: همه‌ی صداها هنگام شروع ساخته می‌شوند (بدون فایل صوتی بیرونی) */
const SND={}; let sndReady=false, reverb=null, wetBus=null;
function initSound(){
  if(sndReady||!ac)return; sndReady=true;
  const sr=ac.sampleRate;
  // فشرده‌ساز: صدای زیاد خراب نشود
  const comp=ac.createDynamicsCompressor();comp.threshold.value=-14;comp.ratio.value=6;comp.attack.value=.002;comp.release.value=.18;
  master.disconnect();master.connect(comp);comp.connect(ac.destination);
  // پژواک کوتاه محیط
  const L=Math.floor(sr*1.1),ir=ac.createBuffer(2,L,sr);
  for(let c=0;c<2;c++){const d=ir.getChannelData(c);for(let i=0;i<L;i++){const t=i/sr;d[i]=(Math.random()*2-1)*Math.exp(-t*5.2)*(1-Math.exp(-t*90))}}
  reverb=ac.createConvolver();reverb.buffer=ir;wetBus=ac.createGain();wetBus.gain.value=.5;reverb.connect(wetBus);wetBus.connect(master);
  let seed=7;const rnd=()=>(seed=(seed*16807)%2147483647)/2147483647*2-1;
  const mk=(dur,fn)=>{const n=Math.floor(sr*dur),b=ac.createBuffer(1,n,sr),d=b.getChannelData(0);fn(d,n);return b};
  const lpf=(k)=>{let y=0;return x=>y+=k*(x-y)};
  const norm=(d,g=.9)=>{let m=0;for(let i=0;i<d.length;i++)m=Math.max(m,Math.abs(d[i]));if(m>0)for(let i=0;i<d.length;i++)d[i]=d[i]/m*g};
  const ping=(d,t0,f,dec,a)=>{const s=Math.floor(t0*sr);for(let i=0;s+i<d.length;i++){const t=i/sr;d[s+i]+=Math.sin(6.2832*f*t)*Math.exp(-t*dec)*a;if(t>dec*.06&&t>.25)break}};
  const tick=(d,t0,a,k=.5)=>{const s=Math.floor(t0*sr),f=lpf(k);for(let i=0;i<sr*.02&&s+i<d.length;i++)d[s+i]+=f(rnd())*Math.exp(-i/sr*260)*a};
  /* ----- شلیک: ترکیب ترق، بدنه، ضربه‌ی پایین و پژواک ----- */
  function shot(p){
    return mk(p.dur,(d,n)=>{
      const a=lpf(p.lp||.2),b=lpf(p.bp||.06),c=lpf(.02),th=lpf(.5);let ph=0,tl=lpf(.05);
      for(let i=0;i<n;i++){
        const t=i/sr,w=rnd(),hp=w-th(w);
        const crack=hp*Math.exp(-t*p.cr)*p.ca;
        const body=a(w)*Math.exp(-t*p.br)*p.ba;
        const f=p.f1+(p.f0-p.f1)*Math.exp(-t*p.fk);ph+=6.2832*f/sr;
        const thump=Math.sin(ph)*Math.exp(-t*p.tk)*p.ta;
        const tail=tl(rnd())*Math.exp(-t*p.tr)*p.tla*Math.min(1,t*30);
        d[i]=Math.tanh((crack+body+thump+tail)*1.4);
      }
      // بازتاب‌های اتاق
      const dl=[.021,.043,.071,.113],ga=[.38,.26,.18,.1];for(let k=0;k<dl.length;k++){const o=Math.floor(dl[k]*sr*(1+rnd()*.15)*p.room);for(let i=n-1;i>=o;i--)d[i]+=d[i-o]*ga[k]*.6}
      for(let i=0;i<n;i++)d[i]*=Math.min(1,(n-i)/(sr*.05));norm(d,.95);
    });
  }
  const G={
    pistol:{dur:.5,cr:260,ca:1,br:70,ba:.5,f0:230,f1:90,fk:35,tk:28,ta:.55,tr:7,tla:.18,room:1},
    smga:{dur:.4,cr:340,ca:1,br:90,ba:.45,f0:260,f1:110,fk:45,tk:36,ta:.4,tr:9,tla:.12,room:.8},
    smg:{dur:.45,cr:300,ca:1,br:75,ba:.5,f0:200,f1:85,fk:30,tk:30,ta:.5,tr:8,tla:.15,room:.9},
    ak:{dur:.8,cr:170,ca:1,br:34,ba:.75,f0:150,f1:55,fk:22,tk:14,ta:.8,tr:4.2,tla:.3,room:1.2,lp:.12},
    rifle:{dur:.7,cr:200,ca:1,br:42,ba:.65,f0:170,f1:65,fk:26,tk:17,ta:.7,tr:5,tla:.25,room:1.1,lp:.14},
    dmr:{dur:1,cr:150,ca:1,br:28,ba:.8,f0:130,f1:50,fk:18,tk:11,ta:.9,tr:3.3,tla:.34,room:1.3,lp:.1},
    sniper:{dur:1.8,cr:110,ca:1.1,br:18,ba:.9,f0:110,f1:38,fk:12,tk:6.5,ta:1,tr:2,tla:.45,room:1.8,lp:.08},
    shotgun:{dur:1,cr:120,ca:1,br:14,ba:1,f0:120,f1:42,fk:14,tk:8,ta:1,tr:3.4,tla:.3,room:1.3,lp:.1},
    lmg:{dur:.8,cr:180,ca:1,br:30,ba:.8,f0:140,f1:50,fk:20,tk:12,ta:.85,tr:4,tla:.3,room:1.2,lp:.1},
    supp:{dur:.28,cr:900,ca:.18,br:60,ba:.55,f0:150,f1:80,fk:50,tk:60,ta:.12,tr:16,tla:.05,room:.4,lp:.05,bp:.04},
  };
  for(const k in G){SND[k]=[];for(let v=0;v<3;v++){const p=Object.assign({},G[k]);for(const q of['cr','br','tk','tr'])p[q]*=1+rnd()*.07;SND[k].push(shot(p))}}
  SND.knife=[0,1].map(()=>mk(.28,(d,n)=>{const f=lpf(.3);for(let i=0;i<n;i++){const t=i/sr,env=Math.sin(Math.PI*Math.min(1,t/.26))**2*.35;d[i]=f(rnd())*env}norm(d,.5)}));
  SND.stab=[mk(.2,(d,n)=>{const f=lpf(.12);for(let i=0;i<n;i++){const t=i/sr;d[i]=f(rnd())*Math.exp(-t*30)}ping(d,0,140,20,.8);norm(d,.8)})];
  /* ----- اسلحه: خشاب، گلنگدن، خشاب خالی ----- */
  const clk=(f)=>mk(.07,(d)=>{tick(d,0,1,.7);ping(d,0,f,90,.4);norm(d,.7)});
  SND.dry=[clk(2600)];
  SND.magout=[mk(.22,d=>{tick(d,0,.7,.25);ping(d,.0,900,70,.25);tick(d,.07,.9,.5);ping(d,.07,420,60,.4);norm(d,.7)})];
  SND.magin=[mk(.25,d=>{tick(d,0,.5,.3);ping(d,0,520,50,.3);tick(d,.1,1,.6);ping(d,.1,1300,80,.35);ping(d,.1,300,45,.35);norm(d,.8)})];
  SND.bolt=[mk(.3,d=>{tick(d,0,.8,.5);ping(d,0,1700,70,.3);tick(d,.13,1,.65);ping(d,.13,2300,90,.3);ping(d,.13,260,40,.3);norm(d,.8)})];
  SND.pump=[mk(.4,d=>{tick(d,0,.9,.3);ping(d,0,420,35,.4);tick(d,.18,1,.7);ping(d,.18,700,40,.4);ping(d,.18,190,30,.4);norm(d,.85)})];
  SND.equip=[mk(.18,d=>{const f=lpf(.15);for(let i=0;i<d.length;i++){const t=i/sr;d[i]=f(rnd())*Math.sin(Math.PI*Math.min(1,t/.15))*.25}tick(d,.11,.7,.5);ping(d,.11,1400,70,.2);norm(d,.55)})];
  /* ----- قدم، فرود ----- */
  SND.step=[0,1,2,3].map(v=>mk(.14,(d,n)=>{const f=lpf(.07+v*.03),g=lpf(.4);let ph=0;for(let i=0;i<n;i++){const t=i/sr;ph+=6.2832*(95-t*250)/sr;d[i]=(f(rnd())*Math.exp(-t*38)*.9+Math.sin(ph)*Math.exp(-t*45)*.5+(rnd()-g(rnd()))*Math.exp(-t*140)*.35)}norm(d,.7)}));
  SND.land=[mk(.25,(d,n)=>{const f=lpf(.05);let ph=0;for(let i=0;i<n;i++){const t=i/sr;ph+=6.2832*(80-t*120)/sr;d[i]=f(rnd())*Math.exp(-t*22)+Math.sin(ph)*Math.exp(-t*26)*.8}norm(d,.85)})];
  /* ----- برخورد و آسیب ----- */
  SND.flesh=[0,1].map(()=>mk(.2,(d,n)=>{const f=lpf(.08);let ph=0;for(let i=0;i<n;i++){const t=i/sr;ph+=6.2832*(150-t*300)/sr;d[i]=f(rnd())*Math.exp(-t*30)*.8+Math.sin(ph)*Math.exp(-t*25)*.7}norm(d,.8)}));
  SND.head=[mk(.3,d=>{tick(d,0,1,.8);ping(d,0,3100,22,.6);ping(d,0,1800,30,.4);ping(d,0,140,25,.8);norm(d,.9)})];
  SND.impact=[0,1,2].map(()=>mk(.18,(d,n)=>{const f=lpf(.25);for(let i=0;i<n;i++){const t=i/sr;d[i]=f(rnd())*Math.exp(-t*45)}tick(d,0,1,.9);ping(d,0,1100+rnd()*400,60,.2);norm(d,.7)}));
  SND.whiz=[mk(.3,(d,n)=>{let ph=0;for(let i=0;i<n;i++){const t=i/sr,fq=3800-t*9000+500;ph+=6.2832*Math.max(500,fq)/sr;d[i]=Math.sin(ph)*Math.sin(Math.PI*t/.3)**2*.35+rnd()*.05*Math.sin(Math.PI*t/.3)}norm(d,.5)})];
  const voice=(f0,dur,formants,drop)=>mk(dur,(d,n)=>{let ph=0,b1=0,b2=0;const k1=2*Math.sin(Math.PI*formants[0]/sr),k2=2*Math.sin(Math.PI*formants[1]/sr);let l1=0,l2=0,bp1=0,bp2=0;
    for(let i=0;i<n;i++){const t=i/sr;ph+=f0*(1-t*drop)/sr;const x=((ph%1)*2-1)*.8+rnd()*.15;const e=Math.min(1,t/.03)*Math.exp(-t*(3.5/dur));
      l1+=k1*bp1;const h1=x-l1-.35*bp1;bp1+=k1*h1;l2+=k2*bp2;const h2=x-l2-.3*bp2;bp2+=k2*h2;d[i]=(bp1*.9+bp2*.5)*e}norm(d,.75)});
  SND.hurt=[voice(115,.32,[650,1100],.35),voice(135,.3,[720,1250],.3)];
  SND.die=[voice(105,.8,[560,950],.7),voice(125,.75,[600,1000],.6)];
  /* ----- انفجار و نارنجک ----- */
  const boom=(dur,low,tail)=>mk(dur,(d,n)=>{const a=lpf(.04),b=lpf(.012);let ph=0;for(let i=0;i<n;i++){const t=i/sr;ph+=6.2832*(low+60*Math.exp(-t*3))/sr;
    d[i]=Math.tanh((a(rnd())*Math.exp(-t*tail)*2.4+b(rnd())*Math.exp(-t*tail*.5)*3+Math.sin(ph)*Math.exp(-t*tail*.7)*1.2+rnd()*Math.exp(-t*60)*.7)*1.2)}
    for(let i=0;i<n;i++)d[i]*=Math.min(1,(n-i)/(sr*.2));norm(d,.98)});
  SND.he=[boom(2.4,38,2.2)];SND.c4=[boom(4,28,1.1)];
  SND.flash=[mk(3.2,(d,n)=>{for(let i=0;i<n;i++){const t=i/sr;d[i]=rnd()*Math.exp(-t*40)*.9+Math.sin(6.2832*5200*t)*Math.exp(-t*1.3)*.3*Math.min(1,t*40)+Math.sin(6.2832*3900*t)*Math.exp(-t*1.6)*.15}norm(d,.8)})];
  SND.smoke=[mk(2.2,(d,n)=>{const f=lpf(.2),g=lpf(.03);for(let i=0;i<n;i++){const t=i/sr;d[i]=(f(rnd())*.5+g(rnd())*.8)*Math.min(1,t*20)*Math.exp(-t*1.8)}tick(d,0,1,.4);norm(d,.7)})];
  SND.clink=[mk(.35,d=>{ping(d,0,2300,14,.4);ping(d,0,3400,18,.25);ping(d,.07,2600,18,.25);tick(d,0,.7,.7);norm(d,.7)})];
  SND.pin=[mk(.3,d=>{tick(d,0,.8,.6);ping(d,0,1900,60,.3);tick(d,.12,.6,.7);ping(d,.12,2500,70,.25);norm(d,.7)})];
  /* ----- بمب: کاشتن و خنثی‌کردن ----- */
  SND.plantkey=[mk(.09,(d,n)=>{for(let i=0;i<n;i++){const t=i/sr;d[i]=(Math.sin(6.2832*1450*t)+Math.sin(6.2832*2200*t)*.5)*Math.exp(-t*38)*Math.min(1,t*600)}norm(d,.6)}),
    mk(.09,(d,n)=>{for(let i=0;i<n;i++){const t=i/sr;d[i]=(Math.sin(6.2832*1750*t)+Math.sin(6.2832*2500*t)*.5)*Math.exp(-t*38)*Math.min(1,t*600)}norm(d,.6)})];
  SND.planted=[mk(1.1,(d,n)=>{for(let i=0;i<n;i++){const t=i/sr,g=t<.35?1:t<.45?0:t<.8?1:t<.9?0:1;d[i]=Math.sin(6.2832*(t<.8?880:1320)*t)*g*Math.exp(-t*2.2)*Math.min(1,t*500)}tick(d,0,.8,.6);norm(d,.7)})];
  SND.defkey=[mk(.07,d=>{tick(d,0,1,.55);ping(d,0,3200,120,.3);ping(d,0,700,90,.4);norm(d,.65)})];
  SND.defused=[mk(.9,d=>{tick(d,0,1,.7);ping(d,0,2400,30,.5);tick(d,.12,.9,.6);ping(d,.12,1600,16,.45);ping(d,.28,1200,5,.5);ping(d,.28,1800,6,.3);norm(d,.8)})];
  /* ----- رابط و بمب ----- */
  SND.beep=[mk(.12,(d,n)=>{for(let i=0;i<n;i++){const t=i/sr;d[i]=Math.sin(6.2832*2100*t)*Math.exp(-t*28)*Math.min(1,t*500)}norm(d,.7)})];
  SND.cash=[mk(.5,d=>{ping(d,0,1500,9,.5);ping(d,.07,2250,7,.45);ping(d,.07,3300,10,.2);tick(d,0,.5,.6);norm(d,.7)})];
  SND.tick=[mk(.05,d=>{tick(d,0,1,.8);ping(d,0,2400,150,.3);norm(d,.5)})];
  SND.pickup=[mk(.3,d=>{ping(d,0,880,12,.4);ping(d,.08,1320,12,.4);ping(d,.16,1760,10,.3);norm(d,.6)})];
  SND.go=[mk(.7,d=>{ping(d,0,640,5,.5);ping(d,.15,960,4,.5);norm(d,.7)})];
}
const GUNCLASS={m1911:'pistol',usp:'supp',tec9:'smga',mac10:'smga',mp5:'smg',m870:'shotgun',sg12:'shotgun',ak47:'ak',m4:'rifle',ak12:'ak',m14:'dmr',dm7:'sniper',m40:'sniper',rpk:'lmg'};
/* پخش صدا: pos اگر داده شود فاصله، فیلتر و استریو حساب می‌شود */
function playSnd(name,vol=1,pos=null,opt={}){
  if(!ac||!sndReady||vol<=.01)return; const list=SND[name];if(!list)return;
  const buf=list[Math.floor(Math.random()*list.length)],src=ac.createBufferSource(),g=ac.createGain();src.buffer=buf;
  src.playbackRate.value=(opt.rate||1)*(1+(Math.random()-.5)*.06);
  let node=src,delay=0,wet=opt.wet??.35;
  if(pos){
    const dx=pos[0]-me.pos[0],dz=pos[2]-me.pos[2],dy=(pos[1]||0)-me.pos[1],d=Math.hypot(dx,dz,dy*.5);
    const range=opt.range||60,att=1/(1+d/(opt.ref||9)); if(d>range)return;
    g.gain.value=vol*att; delay=Math.min(.35,d/343);
    const f=ac.createBiquadFilter();f.type='lowpass';f.frequency.value=Math.max(500,16000/(1+d/14));node.connect(f);node=f;
    const r=Math.cos(me.yaw)*dx-Math.sin(me.yaw)*dz;if(d>1.5&&ac.createStereoPanner){const p=ac.createStereoPanner();p.pan.value=clamp(r/d*.85,-.85,.85);node.connect(p);node=p}
    wet=Math.min(.9,wet+d/60);
  }else g.gain.value=vol;
  node.connect(g);const out=ac.createGain();out.gain.value=1;g.connect(out);out.connect(master);
  if(reverb&&wet>.02){const s=ac.createGain();s.gain.value=wet*.6;g.connect(s);s.connect(reverb)}
  src.start(ac.currentTime+delay);
}
function playGun(wid,pos,vol,own,supp){
  const cat=(W[wid]||{}).cat; if(cat==='knife')return playSnd('knife',vol*.8,pos,{range:25});
  let cls=GUNCLASS[wid]||'rifle'; if(supp)cls='supp';
  playSnd(cls,vol,pos,{range:cls==='supp'?35:cls==='sniper'?150:110,ref:cls==='supp'?6:cls==='sniper'?20:12,wet:own?.18:.3});
}
