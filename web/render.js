/* ================= رسم سه‌بعدی: مدل‌های گرد، نور خورشید، سایه ================= */
const cv=$('#gl'), gl=cv.getContext('webgl',{antialias:true,powerPreference:'high-performance'});
let loc={}, atlas, worldMesh, skyMesh, shadowMesh, ballMesh, muzzleMesh;
const FOG=[.80,.76,.68];
const STRIDE=11; // p3 u2 c3 n3

function initGL(){
  if(!gl){alert('مرورگر این گوشی WebGL ندارد');return}
  const sh=(t,src)=>{const s=gl.createShader(t);gl.shaderSource(s,src);gl.compileShader(s);if(!gl.getShaderParameter(s,gl.COMPILE_STATUS))throw new Error(gl.getShaderInfoLog(s));return s};
  const pr=gl.createProgram();
  gl.attachShader(pr,sh(gl.VERTEX_SHADER,`attribute vec3 p;attribute vec2 u;attribute vec3 c;attribute vec3 n;uniform mat4 m;uniform mat4 w;uniform float lit;
    varying vec2 vu;varying vec3 vc;varying float f;
    void main(){gl_Position=m*vec4(p,1.);vu=u;
      vec3 N=normalize((w*vec4(n,0.)).xyz);
      float sun=max(dot(N,vec3(.42,.80,.43)),0.), sky=N.y*.5+.5;
      vec3 light=vec3(.40,.41,.47)+vec3(.62,.56,.45)*sun+vec3(.10,.12,.16)*sky;
      vc=c*mix(vec3(1.),light,lit);
      f=clamp((gl_Position.w-22.)/80.,0.,.8)*lit;}`));
  gl.attachShader(pr,sh(gl.FRAGMENT_SHADER,`precision mediump float;uniform sampler2D s;uniform vec3 fog;uniform vec3 tn;uniform float a;varying vec2 vu;varying vec3 vc;varying float f;
    void main(){gl_FragColor=vec4(mix(texture2D(s,vu).rgb*vc*tn,fog,f),a);}`));
  gl.linkProgram(pr);gl.useProgram(pr);
  for(const k of['p','u','c','n']){loc[k]=gl.getAttribLocation(pr,k);gl.enableVertexAttribArray(loc[k])}
  for(const k of['m','w','lit','a','fog','tn'])loc['U'+k]=gl.getUniformLocation(pr,k);
  gl.uniform3fv(loc.Ufog,FOG);
  makeAtlas();gl.enable(gl.DEPTH_TEST);gl.blendFunc(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA);
  const s=[];sphere(s,[0,0,0],1,1,1,[1,1,1],12,8);ballMesh=mesh(s);
  const d=[];disc(d,[0,0,0],1,[0,0,0]);shadowMesh=mesh(d);
  const z=[];for(let i=0;i<5;i++){const g=i/5*6.283;tube(z,[0,0,0],[Math.cos(g)*.07,Math.sin(g)*.07,-.14],.028,.028,.001,.001,[1.6,1.15,.4],5)}
  tube(z,[0,0,0],[0,0,-.26],.035,.035,.001,.001,[1.7,1.5,.8],6);muzzleMesh=mesh(z);
  buildSky();
}
function mesh(a){const b=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,b);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(a),gl.STATIC_DRAW);return{b,n:a.length/STRIDE}}

/* ---------- بافت‌ها: 0 شن، 1 آجر، 2 جعبه، 3 بتن، 4 ورق فلزی، 5 سفید، 6 گچ، 7 پارچه، 8 تخته ---------- */
function makeAtlas(){
  const T=256,c=document.createElement('canvas');c.width=c.height=1024;const x=c.getContext('2d');
  let seed=11;const rnd=()=>(seed=(seed*16807)%2147483647)/2147483647;
  const speck=(n,amp,size)=>{for(let k=0;k<n;k++){x.fillStyle=rnd()<.5?`rgba(0,0,0,${rnd()*amp})`:`rgba(255,255,255,${rnd()*amp*.8})`;const s=rnd()*size+1;x.fillRect(rnd()*T,rnd()*T,s,s)}};
  const blotch=(n,col,r)=>{for(let k=0;k<n;k++){const a=rnd()*T,b=rnd()*T,q=r*(.4+rnd()),g=x.createRadialGradient(a,b,0,a,b,q);g.addColorStop(0,col);g.addColorStop(1,'rgba(0,0,0,0)');x.fillStyle=g;x.fillRect(a-q,b-q,q*2,q*2)}};
  const crack=(n)=>{x.strokeStyle='rgba(60,42,25,.5)';x.lineWidth=1.2;for(let k=0;k<n;k++){let a=rnd()*T,b=rnd()*T;x.beginPath();x.moveTo(a,b);for(let j=0;j<5;j++){a+=rnd()*24-12;b+=rnd()*18;x.lineTo(a,b)}x.stroke()}};
  const tile=(i,base,fn)=>{x.save();x.translate((i%4)*T,(i>>2)*T);x.beginPath();x.rect(0,0,T,T);x.clip();x.fillStyle=base;x.fillRect(0,0,T,T);fn&&fn();x.restore()};
  tile(0,'#bfa57a',()=>{blotch(26,'rgba(120,92,55,.28)',40);blotch(18,'rgba(235,214,170,.3)',36);speck(5000,.22,2);
    for(let k=0;k<70;k++){x.fillStyle=rnd()<.5?'#98805a':'#d9c49a';x.beginPath();x.ellipse(rnd()*T,rnd()*T,1+rnd()*3,1+rnd()*2,rnd()*3,0,7);x.fill()}});
  tile(1,'#8f7556',()=>{for(let r=0;r<8;r++)for(let k=-1;k<4;k++){const bx=k*64+(r%2)*32,by=r*32,v=rnd()*34-17;x.fillStyle=`rgb(${196+v},${158+v},${110+v*.8})`;x.fillRect(bx+2,by+2,60,28);
      x.fillStyle='rgba(255,240,210,.25)';x.fillRect(bx+2,by+2,60,3);x.fillStyle='rgba(60,35,15,.25)';x.fillRect(bx+2,by+27,60,3)}blotch(10,'rgba(90,60,35,.25)',46);speck(4500,.2,2);crack(5)});
  tile(2,'#a8702f',()=>{for(let k=0;k<6;k++){const v=rnd()*24-12;x.fillStyle=`rgb(${170+v},${114+v},${50+v})`;x.fillRect(0,k*43,T,41);x.fillStyle='rgba(50,28,8,.55)';x.fillRect(0,k*43+41,T,2)}
    x.strokeStyle='rgba(80,45,12,.3)';for(let k=0;k<130;k++){const b=rnd()*T,a=rnd()*T;x.beginPath();x.moveTo(a,b);x.bezierCurveTo(a+20,b+3,a+45,b-3,a+70,b);x.stroke()}
    x.lineWidth=30;x.strokeStyle='#7e501f';x.strokeRect(15,15,T-30,T-30);x.lineWidth=26;x.beginPath();x.moveTo(30,30);x.lineTo(T-30,T-30);x.stroke();
    x.lineWidth=2;x.strokeStyle='#4a2c0c';x.strokeRect(30,30,T-60,T-60);x.fillStyle='#cfc6b2';for(const a of[15,T/2,T-15])for(const b of[15,T-15]){x.beginPath();x.arc(a,b,4,0,7);x.fill()}speck(2500,.18,2)});
  tile(3,'#8b8c8a',()=>{blotch(30,'rgba(45,45,48,.25)',44);blotch(20,'rgba(215,215,205,.2)',40);speck(6000,.22,2);x.strokeStyle='rgba(40,40,42,.55)';x.lineWidth=3;x.strokeRect(1,1,T-2,T-2);crack(4)});
  tile(4,'#687a70',()=>{for(let k=0;k<T;k+=32){const g=x.createLinearGradient(k,0,k+32,0);g.addColorStop(0,'#46574e');g.addColorStop(.5,'#8a9d91');g.addColorStop(1,'#46574e');x.fillStyle=g;x.fillRect(k,0,32,T)}
    blotch(14,'rgba(140,70,25,.4)',30);speck(2500,.18,3);x.fillStyle='#2c352f';x.fillRect(0,0,T,10);x.fillStyle='#c3ccc6';for(let k=16;k<T;k+=32){x.fillRect(k,3,3,3)}});
  tile(5,'#ffffff');
  tile(6,'#e3d2b0',()=>{blotch(24,'rgba(150,115,70,.22)',52);blotch(16,'rgba(255,248,228,.35)',40);speck(4000,.13,2);crack(6)});
  tile(7,'#ffffff',()=>{for(let k=0;k<T;k+=4){x.fillStyle='rgba(0,0,0,.08)';x.fillRect(k,0,2,T);x.fillRect(0,k,T,2)}blotch(30,'rgba(0,0,0,.22)',26);speck(2000,.15,2)});
  tile(8,'#ffffff',()=>{for(let k=0;k<T;k+=42){x.fillStyle='rgba(0,0,0,.45)';x.fillRect(k,0,3,T)}x.strokeStyle='rgba(0,0,0,.2)';for(let k=0;k<200;k++){const a=rnd()*T,b=rnd()*T;x.beginPath();x.moveTo(a,b);x.lineTo(a+rnd()*4-2,b+20+rnd()*40);x.stroke()}speck(1500,.15,2)});
  for(const [i,ch] of [[9,'A'],[10,'B']])tile(i,'#c9a24a',()=>{x.clearRect(0,0,T,T);x.fillStyle='rgba(0,0,0,0)';x.fillRect(0,0,T,T);x.fillStyle='#d9b02e';x.font='bold 200px Arial Black,Impact,sans-serif';x.textAlign='center';x.textBaseline='middle';x.strokeStyle='#3a2a08';x.lineWidth=8;x.strokeText(ch,T/2,T/2+8);x.fillText(ch,T/2,T/2+8);x.strokeStyle='#d9b02e';x.lineWidth=10;x.strokeRect(12,12,T-24,T-24)});
  atlas=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,atlas);gl.texImage2D(gl.TEXTURE_2D,0,gl.RGB,gl.RGB,gl.UNSIGNED_BYTE,c);
  gl.generateMipmap(gl.TEXTURE_2D);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR);
  const ext=gl.getExtension('EXT_texture_filter_anisotropic');if(ext)gl.texParameterf(gl.TEXTURE_2D,ext.TEXTURE_MAX_ANISOTROPY_EXT,4);
}
const UV=i=>{const u=(i%4)/4+.004,v=(i>>2)/4+.004,s=.25-.008;return[u,v,s]};
const WHITE=UV(5).map((v,i)=>i<2?v+.1:0);

/* ---------- سازنده‌ی شکل‌ها ---------- */
const sub=(a,b)=>[a[0]-b[0],a[1]-b[1],a[2]-b[2]], add=(a,b)=>[a[0]+b[0],a[1]+b[1],a[2]+b[2]], mulv=(a,k)=>[a[0]*k,a[1]*k,a[2]*k];
const cross3=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const norm=a=>{const l=Math.hypot(...a)||1;return[a[0]/l,a[1]/l,a[2]/l]};
function vert(a,p,uv,c,n){a.push(p[0],p[1],p[2],uv[0],uv[1],c[0],c[1],c[2],n[0],n[1],n[2])}
function quad(a,p0,p1,p2,p3,tex,col,cols){ // پادساعتگرد از دید بیرون
  const[u,v,s]=UV(tex),U=[[u,v+s],[u+s,v+s],[u+s,v],[u,v]],n=norm(cross3(sub(p1,p0),sub(p3,p0))),P=[p0,p1,p2,p3];
  for(const i of[0,1,2,0,2,3])vert(a,P[i],U[i],cols?cols[i]:col,n);
}
function box(a,x0,y0,z0,x1,y1,z1,tex,col){
  const A=[x0,y0,z1],B=[x1,y0,z1],C=[x1,y1,z1],D=[x0,y1,z1],E=[x0,y0,z0],F=[x1,y0,z0],G=[x1,y1,z0],H=[x0,y1,z0];
  quad(a,A,B,C,D,tex,col);quad(a,F,E,H,G,tex,col);quad(a,B,F,G,C,tex,col);quad(a,E,A,D,H,tex,col);quad(a,D,C,G,H,tex,col);
}
/* لوله‌ی باریک‌شونده با مقطع بیضی (بازو، پا، تنه، لوله‌ی تفنگ) */
function tube(a,p0,p1,rx0,rz0,rx1,rz1,col,seg=10,caps=true,tex=5){
  const d=norm(sub(p1,p0));let ref=Math.abs(d[0])>.9?[0,0,1]:[1,0,0];
  const U=norm(sub(ref,mulv(d,ref[0]*d[0]+ref[1]*d[1]+ref[2]*d[2]))), V=cross3(U,d);
  const[u,v,s]=UV(tex);
  const pt=(c,rx,rz,g)=>add(c,add(mulv(U,Math.cos(g)*rx),mulv(V,Math.sin(g)*rz)));
  const nm=(rx,rz,g)=>norm(add(mulv(U,Math.cos(g)/(rx||1e-3)),mulv(V,Math.sin(g)/(rz||1e-3))));
  for(let i=0;i<seg;i++){
    const g0=i/seg*6.2832,g1=(i+1)/seg*6.2832,u0=u+s*i/seg,u1=u+s*(i+1)/seg;
    const A=pt(p0,rx0,rz0,g0),B=pt(p0,rx0,rz0,g1),C=pt(p1,rx1,rz1,g1),D=pt(p1,rx1,rz1,g0),n0=nm(rx0,rz0,g0),n1=nm(rx0,rz0,g1);
    vert(a,A,[u0,v+s],col,n0);vert(a,B,[u1,v+s],col,n1);vert(a,C,[u1,v],col,n1);
    vert(a,A,[u0,v+s],col,n0);vert(a,C,[u1,v],col,n1);vert(a,D,[u0,v],col,n0);
    if(caps){const uvc=[u+s/2,v+s/2];vert(a,p1,uvc,col,d);vert(a,D,uvc,col,d);vert(a,C,uvc,col,d);const m=mulv(d,-1);vert(a,p0,uvc,col,m);vert(a,B,uvc,col,m);vert(a,A,uvc,col,m)}
  }
}
function sphere(a,c,rx,ry,rz,col,seg=10,rings=7,from=0,to=1,tex=5){
  const[u,v,s]=UV(tex);
  const P=(i,j)=>{const g=i/seg*6.2832,t=(from+(to-from)*j/rings)*Math.PI-Math.PI/2,n=[Math.cos(t)*Math.cos(g),Math.sin(t),Math.cos(t)*Math.sin(g)];
    return[[c[0]+n[0]*rx,c[1]+n[1]*ry,c[2]+n[2]*rz],norm([n[0]/rx,n[1]/ry,n[2]/rz]),[u+s*i/seg,v+s*(1-j/rings)]]};
  for(let i=0;i<seg;i++)for(let j=0;j<rings;j++){const A=P(i,j),B=P(i+1,j),C=P(i+1,j+1),D=P(i,j+1);for(const q of[A,C,B,A,D,C])vert(a,q[0],q[2],col,q[1])}
}
function disc(a,c,r,col){for(let i=0;i<16;i++){const g=i/16*6.2832,h=(i+1)/16*6.2832;for(const p of[c,[c[0]+Math.cos(h)*r,c[1],c[2]+Math.sin(h)*r],[c[0]+Math.cos(g)*r,c[1],c[2]+Math.sin(g)*r]])vert(a,p,[WHITE[0],WHITE[1]],col,[0,1,0])}}
/* برش نیم‌رخ: چندضلعی محدب یا مقعر در صفحه‌ی (z,y) که در راستای x ضخامت می‌گیرد */
function extrude(a,pts,hw,col,x=0){
  let area=0;for(let i=0;i<pts.length;i++){const p=pts[i],q=pts[(i+1)%pts.length];area+=p[0]*q[1]-q[0]*p[1]}
  if(area<0)pts=pts.slice().reverse();
  const idx=pts.map((_,i)=>i),tris=[],cr=(p,q,r)=>(q[0]-p[0])*(r[1]-p[1])-(q[1]-p[1])*(r[0]-p[0]);
  for(let guard=0;idx.length>2&&guard<200;guard++)for(let k=0;k<idx.length;k++){
    const i=idx[(k+idx.length-1)%idx.length],j=idx[k],l=idx[(k+1)%idx.length],p=pts[i],q=pts[j],r=pts[l];
    if(cr(p,q,r)<=0)continue;
    if(idx.some(m=>m!==i&&m!==j&&m!==l&&cr(p,q,pts[m])>=0&&cr(q,r,pts[m])>=0&&cr(r,p,pts[m])>=0))continue;
    tris.push([i,j,l]);idx.splice(k,1);break;
  }
  const P=(i,s)=>[x+s*hw,pts[i][1],pts[i][0]],uv=[WHITE[0],WHITE[1]],shade=k=>[col[0]*k,col[1]*k,col[2]*k];
  for(const[i,j,k]of tris){for(const m of[i,k,j])vert(a,P(m,1),uv,col,[1,0,0]);for(const m of[i,j,k])vert(a,P(m,-1),uv,col,[-1,0,0])}
  for(let i=0;i<pts.length;i++){const j=(i+1)%pts.length,dz=pts[j][0]-pts[i][0],dy=pts[j][1]-pts[i][1],n=norm([0,-dz,dy]);
    const A=P(i,-1),B=P(j,-1),C=P(j,1),D=P(i,1),c=shade(1.12);for(const v of[A,B,C,A,C,D])vert(a,v,uv,c,n)}
}

/* ---------- مدل‌های آماده (CC0)؛ ساخته‌شده با tools/build_v4.py ---------- */
const DARK=[.14,.15,.17],WOOD=[.52,.27,.10],ONE=[1,1,1];
const bytes=s=>Uint8Array.from(atob(s),c=>c.charCodeAt(0)).buffer;
const lazy={};
const once=(k,f)=>lazy[k]||(lazy[k]=f());
const FRAMES=()=>once('frames',()=>new Float32Array(bytes(MODELS.frames)));
/* بافت‌ها (JPEG داخل برنامه) فقط وقتی لازم شدند بار می‌شوند */
function glTex(i){
  return once('tex'+i,()=>{
    const t=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,t);
    gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,1,1,0,gl.RGBA,gl.UNSIGNED_BYTE,new Uint8Array([110,110,110,255]));
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);
    const im=new Image();im.onload=()=>{gl.bindTexture(gl.TEXTURE_2D,t);gl.texImage2D(gl.TEXTURE_2D,0,gl.RGB,gl.RGB,gl.UNSIGNED_BYTE,im);gl.generateMipmap(gl.TEXTURE_2D);
      gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR);const e=gl.getExtension('EXT_texture_filter_anisotropic');if(e)gl.texParameterf(gl.TEXTURE_2D,e.TEXTURE_MAX_ANISOTROPY_EXT,4)};
    im.src='data:image/jpeg;base64,'+MODELS.tex[i];return t;
  });
}
function indexed(verts,idx){
  const b=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,b);gl.bufferData(gl.ARRAY_BUFFER,verts,gl.STATIC_DRAW);
  const i=gl.createBuffer();gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,i);gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,idx,gl.STATIC_DRAW);
  return{b,i,n:idx.length};
}
/* مدل ساکن با بافت: یک تکه برای هر بافت */
function staticParts(subs){
  return subs.map(s=>{
    const P=new Int16Array(bytes(s.p)),N=new Int8Array(bytes(s.n)),U=new Int16Array(bytes(s.u)),I=new Uint16Array(bytes(s.i)),n=P.length/3,v=new Float32Array(n*STRIDE);
    for(let k=0;k<n;k++){const o=k*STRIDE;v[o]=P[k*3]/16384;v[o+1]=P[k*3+1]/16384;v[o+2]=P[k*3+2]/16384;v[o+3]=U[k*2]/4096;v[o+4]=U[k*2+1]/4096;
      v[o+5]=v[o+6]=v[o+7]=1;v[o+8]=N[k*3]/127;v[o+9]=N[k*3+1]/127;v[o+10]=N[k*3+2]/127}
    const m=indexed(v,I);m.tex=glTex(s.t);return m});
}
const base=w=>{const m=MODELS.weapons[w]||MODELS.weapons.knife;return m.alias?MODELS.weapons[m.alias]:m};
/* اسلحه: لوله رو به -z، مبدأ روی خط نشانه */
function gunSet(w,view){
  return once('gun:'+w+view,()=>{
    const m=MODELS.weapons[w]||MODELS.weapons.knife,b=base(w);
    return{parts:staticParts(view?b.view:b.world),mk:m.mk};
  });
}
function attSet(k,view){return once('att:'+k+view,()=>({parts:staticParts(view?MODELS.att[k].view:MODELS.att[k].world)}))}
const SIGHTS={reddot:[0,.024],acog:[0,.026]};
function drawGun(set,M,tn){for(const p of set.parts)draw(p,M,1,1,tn)}
/* اسلحه با متعلقات (دوربین، صداخفه‌کن) برای بازیکن خودم */
function drawGunFull(w,M,tn,view,att){
  drawGun(gunSet(w,view),M,tn);
  const mk=gunSet(w,view).mk;
  if(att&&att.sight&&mk.OpticMount&&SIGHTS[att.sight]){const o=mk.OpticMount;drawGun(attSet(att.sight,view),chain(M,mT(o[0],o[1]+SIGHTS[att.sight][1],o[2])),tn)}
  if((att&&att.supp||w==='usp')&&mk.Muzzle){const o=mk.Muzzle;drawGun(attSet('supp',view),chain(M,mT(o[0],o[1],o[2]+.02)),tn)}
}
const muzzleOf=w=>{const m=MODELS.weapons[w]||MODELS.weapons.knife;return m.mk.Muzzle||[0,0,-.3]};

/* ---------- آدمک‌ها: مش استخوان‌دار؛ هر فریم یک بار حساب می‌شود، رنگ هر شخصیت جدا ---------- */
const ROLE={skin:0,uniform:1,gloves:2,pants:3,boots:4,mask:5,helmet:6,visor:7,vest:8,webbing:9,accent:10,eyes:11,metal:12};
const ROLEN=['skin','uniform','gloves','pants','boots','mask','helmet','visor','vest','webbing','accent','eyes','metal'];
/* شش شخصیت برای هر تیم. face: 0 صورت باز، 1 نقاب، 2 شال. helmet: کلاه‌ایمنی دارد؟ */
const PAL=(u,p,g,bt,mk,h,v,w,ac)=>({uniform:u,pants:p,gloves:g,boots:bt,mask:mk,helmet:h,vest:v,webbing:w,accent:ac});
const CHARS={
 C:[{n:'SWAT',face:0,helmet:1,skin:[1,1,1],c:PAL([.14,.18,.30],[.12,.15,.24],[.10,.10,.12],[.10,.09,.08],[.14,.16,.24],[.16,.20,.32],[.10,.12,.18],[.12,.14,.20],[.2,.5,1])},
    {n:'Ranger',face:2,helmet:1,skin:[1,.9,.82],c:PAL([.60,.53,.40],[.50,.45,.34],[.24,.21,.17],[.46,.38,.28],[.50,.46,.36],[.52,.46,.34],[.43,.375,.27],[.34,.355,.265],[.16,.56,1])},
    {n:'Woodland',face:0,helmet:1,skin:[.78,.6,.5],c:PAL([.26,.33,.2],[.22,.28,.17],[.12,.12,.1],[.15,.12,.09],[.2,.26,.16],[.26,.32,.2],[.17,.22,.14],[.2,.24,.15],[.3,.7,1])},
    {n:'Arctic',face:1,helmet:1,skin:[1,1,1],c:PAL([.72,.74,.78],[.62,.65,.7],[.3,.3,.33],[.3,.3,.32],[.66,.68,.72],[.78,.8,.84],[.5,.52,.58],[.45,.48,.54],[.2,.5,1])},
    {n:'Black Ops',face:1,helmet:1,skin:[.9,.72,.6],c:PAL([.12,.13,.15],[.10,.11,.12],[.07,.07,.08],[.07,.07,.07],[.1,.1,.11],[.13,.14,.16],[.09,.1,.11],[.1,.11,.12],[.16,.56,1])},
    {n:'Urban',face:0,helmet:1,skin:[.5,.36,.28],c:PAL([.36,.41,.5],[.28,.32,.4],[.15,.15,.17],[.14,.13,.12],[.3,.34,.42],[.36,.4,.48],[.24,.27,.33],[.26,.29,.35],[.2,.5,1])}],
 T:[{n:'Phoenix',face:1,helmet:0,skin:[1,1,1],c:PAL([.26,.27,.28],[.22,.23,.24],[.17,.17,.17],[.17,.16,.15],[.2,.2,.21],[.22,.23,.22],[.18,.18,.19],[.19,.2,.2],[1,.24,.1])},
    {n:'Militia',face:2,helmet:0,skin:[.85,.68,.55],c:PAL([.30,.33,.20],[.25,.27,.17],[.14,.13,.1],[.17,.14,.1],[.3,.3,.2],[.3,.32,.2],[.2,.22,.14],[.22,.24,.15],[1,.3,.1])},
    {n:'Raider',face:2,helmet:0,skin:[.7,.52,.4],c:PAL([.58,.5,.36],[.46,.4,.3],[.2,.17,.12],[.3,.24,.17],[.62,.56,.44],[.5,.44,.3],[.36,.3,.22],[.4,.34,.25],[1,.4,.1])},
    {n:'Crimson',face:1,helmet:0,skin:[.95,.8,.7],c:PAL([.38,.12,.10],[.2,.16,.15],[.12,.1,.1],[.12,.1,.09],[.2,.08,.07],[.3,.1,.09],[.16,.13,.12],[.18,.14,.13],[1,.2,.1])},
    {n:'Jungle',face:0,helmet:0,skin:[.55,.4,.3],c:PAL([.33,.26,.16],[.24,.28,.16],[.15,.12,.09],[.16,.13,.09],[.3,.25,.16],[.3,.3,.2],[.22,.2,.13],[.24,.22,.15],[1,.3,.1])},
    {n:'Street',face:0,helmet:0,skin:[1,.86,.76],c:PAL([.17,.16,.16],[.2,.19,.2],[.1,.1,.1],[.09,.08,.08],[.15,.15,.15],[.18,.18,.18],[.14,.13,.13],[.15,.14,.14],[1,.15,.1])}]};
const charOf=(team,i)=>CHARS[team==='C'?'C':'T'][(i|0)%6];
function charData(){
  return once('char',()=>{const c=MODELS.soldier,r=new Uint8Array(bytes(c.r));
    return{pos:new Int16Array(bytes(c.p)),nrm:new Int8Array(bytes(c.n)),uv:new Int16Array(bytes(c.u)),jnt:new Uint8Array(bytes(c.j)),wgt:new Uint8Array(bytes(c.w)),
      role:r.map(x=>x>>4),grp:r.map(x=>x&15),idx:new Uint16Array(bytes(c.i)),tex:glTex(c.t)}});
}
/* موقعیت راس‌ها در یک فریم از حرکت (مشترک بین همه‌ی شخصیت‌ها) */
function frameBuf(frame){
  return once('fb'+frame,()=>{
    const d=charData(),F=FRAMES(),n=d.role.length,out=new Float32Array(n*6),base=frame*MODELS.joints*12,m=new Float32Array(12);
    for(let v=0;v<n;v++){
      m.fill(0);
      for(let k=0;k<3;k++){const w=d.wgt[v*3+k]/255;if(!w)continue;const o=base+d.jnt[v*3+k]*12;for(let i=0;i<12;i++)m[i]+=F[o+i]*w}
      const x=d.pos[v*3]/8192,y=d.pos[v*3+1]/8192,z=d.pos[v*3+2]/8192,a=d.nrm[v*3]/127,b=d.nrm[v*3+1]/127,c=d.nrm[v*3+2]/127,o=v*6;
      for(let r=0;r<3;r++){out[o+r]=m[r*4]*x+m[r*4+1]*y+m[r*4+2]*z+m[r*4+3];out[o+3+r]=m[r*4]*a+m[r*4+1]*b+m[r*4+2]*c}
    }
    const b=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,b);gl.bufferData(gl.ARRAY_BUFFER,out,gl.STATIC_DRAW);return b;
  });
}
const FACEHIDE=[[2,1],[1,2],[3,1]];  // face 0: bare, 1: balaclava, 2: gaiter => hidden part groups
function charLook(team,ci){
  return once('look'+team+ci,()=>{
    const d=charData(),ch=charOf(team,ci),n=d.role.length,cv=new Float32Array(n*5);
    for(let v=0;v<n;v++){const r=ROLEN[d.role[v]],col=r==='skin'?ch.skin:ch.c[r]||ONE;
      cv[v*5]=d.uv[v*2]/32767;cv[v*5+1]=d.uv[v*2+1]/32767;cv[v*5+2]=col[0]*1.25;cv[v*5+3]=col[1]*1.25;cv[v*5+4]=col[2]*1.25}
    // کدام تکه‌ها نمایش داده شوند
    const hide=new Set(ch.face===0?[1,2]:ch.face===1?[2,3,4]:[1,3]);
    const idx=[];
    for(let i=0;i<d.idx.length;i+=3){const a=d.idx[i],g=d.grp[a],r=ROLEN[d.role[a]];
      if(hide.has(g))continue;if(!ch.helmet&&(r==='helmet'))continue;
      idx.push(a,d.idx[i+1],d.idx[i+2])}
    const cb=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,cb);gl.bufferData(gl.ARRAY_BUFFER,cv,gl.STATIC_DRAW);
    const ib=gl.createBuffer();gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,ib);gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,new Uint16Array(idx),gl.STATIC_DRAW);
    return{cb,i:ib,n:idx.length,tex:d.tex};
  });
}
const charMesh=(team,ci,frame)=>{const l=charLook(team,ci);return{b:frameBuf(frame),cb:l.cb,i:l.i,n:l.n,tex:l.tex}};
/* دست‌های خودِ بازیکن، با حالت انگشت‌های همان اسلحه */
function handsMesh(team,ci,w){
  return once('hands'+team+ci+w,()=>{
    const c=MODELS.arms,P=new Int16Array(bytes(c.p)),N=new Int8Array(bytes(c.n)),U=new Int16Array(bytes(c.u)),J=new Uint8Array(bytes(c.j)),Wt=new Uint8Array(bytes(c.w)),R=new Uint8Array(bytes(c.r)),I=new Uint16Array(bytes(c.i)),
      F=new Float32Array(bytes(MODELS.fp[w]||MODELS.fp.m1911)),ch=charOf(team,ci),n=P.length/3,v=new Float32Array(n*STRIDE),m=new Float32Array(12);
    for(let k=0;k<n;k++){
      m.fill(0);for(let q=0;q<4;q++){const wt=Wt[k*4+q]/255;if(!wt)continue;const o=J[k*4+q]*12;for(let i=0;i<12;i++)m[i]+=F[o+i]*wt}
      const x=P[k*3]/8192,y=P[k*3+1]/8192,z=P[k*3+2]/8192,a=N[k*3]/127,b=N[k*3+1]/127,cc=N[k*3+2]/127,o=k*STRIDE,r=ROLEN[R[k]>>4],col=r==='skin'?ch.skin:ch.c[r]||ONE;
      for(let r2=0;r2<3;r2++){v[o+r2]=m[r2*4]*x+m[r2*4+1]*y+m[r2*4+2]*z+m[r2*4+3];v[o+8+r2]=m[r2*4]*a+m[r2*4+1]*b+m[r2*4+2]*cc}
      v[o+3]=U[k*2]/32767;v[o+4]=U[k*2+1]/32767;v[o+5]=col[0]*1.25;v[o+6]=col[1]*1.25;v[o+7]=col[2]*1.25;
    }
    const mm=indexed(v,I);mm.tex=glTex(c.t);return mm;
  });
}
const holdOf=w=>{const c=(W[w]||{}).cat;return(c==='pistol'||w==='knife'||w==='he'||w==='flash'||w==='smoke')?'pistol':'rifle'};

/* ---------- ماتریس‌ها (ستونی) ---------- */
const I=[1,0,0,0,0,1,0,0,0,0,1,0,0,0,0,1];
function mul(a,b){const r=new Array(16);for(let i=0;i<4;i++)for(let j=0;j<4;j++)r[i*4+j]=a[j]*b[i*4]+a[4+j]*b[i*4+1]+a[8+j]*b[i*4+2]+a[12+j]*b[i*4+3];return r}
const mT=(x,y,z)=>[1,0,0,0,0,1,0,0,0,0,1,0,x,y,z,1], mS=(x,y,z)=>[x,0,0,0,0,y,0,0,0,0,z,0,0,0,0,1];
const mRY=a=>{const c=Math.cos(a),s=Math.sin(a);return[c,0,-s,0,0,1,0,0,s,0,c,0,0,0,0,1]};
const mRX=a=>{const c=Math.cos(a),s=Math.sin(a);return[1,0,0,0,0,c,s,0,0,-s,c,0,0,0,0,1]};
const mRZ=a=>{const c=Math.cos(a),s=Math.sin(a);return[c,s,0,0,-s,c,0,0,0,0,1,0,0,0,0,1]};
const chain=(...m)=>m.reduce(mul);
function perspective(fovy,asp){const f=1/Math.tan(fovy/2),n=.04,F=260;return[f/asp,0,0,0, 0,f,0,0, 0,0,(F+n)/(n-F),-1, 0,0,2*F*n/(n-F),0]}
function view(p,yaw,pit){
  const s=Math.sin(yaw),c=Math.cos(yaw),sp=Math.sin(pit),cp=Math.cos(pit);
  const rx=[c,0,-s],f=[-s*cp,sp,-c*cp],u=[s*sp,cp,c*sp],d=v=>v[0]*p[0]+v[1]*p[1]+v[2]*p[2];
  return[rx[0],u[0],-f[0],0, rx[1],u[1],-f[1],0, rx[2],u[2],-f[2],0, -d(rx),-d(u),d(f),1];
}
let VP=I;
function draw(ms,model=I,alpha=1,lit=1,tn=ONE){
  if(ms.cb){
    gl.bindBuffer(gl.ARRAY_BUFFER,ms.b);gl.vertexAttribPointer(loc.p,3,gl.FLOAT,false,24,0);gl.vertexAttribPointer(loc.n,3,gl.FLOAT,false,24,12);
    gl.bindBuffer(gl.ARRAY_BUFFER,ms.cb);gl.vertexAttribPointer(loc.u,2,gl.FLOAT,false,20,0);gl.vertexAttribPointer(loc.c,3,gl.FLOAT,false,20,8);
  }else{
    gl.bindBuffer(gl.ARRAY_BUFFER,ms.b);const S=STRIDE*4;
    gl.vertexAttribPointer(loc.p,3,gl.FLOAT,false,S,0);gl.vertexAttribPointer(loc.u,2,gl.FLOAT,false,S,12);gl.vertexAttribPointer(loc.c,3,gl.FLOAT,false,S,20);gl.vertexAttribPointer(loc.n,3,gl.FLOAT,false,S,32);
  }
  gl.bindTexture(gl.TEXTURE_2D,ms.tex||atlas);
  gl.uniformMatrix4fv(loc.Um,false,model===I?VP:mul(VP,model));gl.uniformMatrix4fv(loc.Uw,false,model);gl.uniform1f(loc.Ua,alpha);gl.uniform1f(loc.Ulit,lit);gl.uniform3fv(loc.Utn,tn);
  if(ms.i){gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,ms.i);gl.drawElements(gl.TRIANGLES,ms.n,gl.UNSIGNED_SHORT,0)}else gl.drawArrays(gl.TRIANGLES,0,ms.n);
}

/* ---------- آسمان و نقشه ---------- */
/* حال‌وهوای هر نقشه: مه، آسمان، کف، دیوارها، سقف و تزئینات */
const THEMES={
  desert:{fog:[.80,.76,.68],sky:[[.62,.73,.86],[.33,.52,.80]],floor:0,tint:[1,1,1],walls:[[1,[[1,.95,.9]]],[6,[[1,.93,.8],[.98,.82,.64],[.86,.9,.92]]]],base:[3,[.95,.82,.62]],trim:[6,[.8,.66,.5]],roof:[3,[.75,.68,.58]],decor:'town',out:'desert'},
  steel:{fog:[.72,.74,.78],sky:[[.55,.62,.72],[.30,.40,.58]],floor:3,tint:[.93,.94,.96],walls:[[4,[[.95,.97,1]]]],base:[3,[.6,.62,.66]],trim:[4,[.5,.52,.56]],roof:[3,[.55,.57,.6]],decor:'steel',out:'steel'},
  village:{fog:[.82,.80,.76],sky:[[.66,.78,.90],[.30,.50,.82]],floor:3,tint:[1.12,1,.84],walls:[[6,[[1,.80,.48],[.96,.62,.44],[1,.92,.70],[.90,.72,.55]]],[1,[[1,.82,.72]]]],base:[1,[.72,.66,.6]],trim:[8,[.55,.34,.2]],roof:[8,[.74,.32,.2]],decor:'town',out:'village'},
  jungle:{fog:[.62,.72,.66],sky:[[.55,.74,.78],[.26,.48,.66]],floor:0,tint:[.66,.76,.56],walls:[[1,[[.66,.74,.60],[.74,.76,.64]]],[3,[[.70,.82,.62]]]],base:[3,[.45,.55,.36]],trim:[3,[.62,.70,.52]],roof:[3,[.42,.55,.30]],decor:'temple',out:'jungle'},
  snow:{fog:[.80,.86,.93],sky:[[.68,.80,.94],[.36,.55,.84]],floor:6,tint:[1.02,1.12,1.3],walls:[[1,[[.72,1.12,1.6],[.86,1.2,1.55]]]],base:[6,[1.1,1.18,1.3]],trim:[6,[1.15,1.2,1.3]],roof:[6,[1.1,1.16,1.28]],decor:'ice',out:'snow'},
};
let skyOf='';
function buildSky(T=THEMES.desert){
  const a=[],uv=[WHITE[0],WHITE[1]],R=150;
  const col=t=>t<.06?T.fog:t<.35?T.sky[0]:T.sky[1];
  const rows=[-.2,0,.08,.2,.4,.7,1];
  for(let j=0;j<rows.length-1;j++)for(let i=0;i<20;i++){
    const P=(i,j)=>{const g=i/20*6.2832,t=rows[j]*1.5708;return[Math.cos(g)*Math.cos(t)*R,Math.sin(t)*R,Math.sin(g)*Math.cos(t)*R]};
    const c0=col(rows[j]),c1=col(rows[j+1]);
    for(const[p,c]of[[P(i,j),c0],[P(i+1,j),c0],[P(i+1,j+1),c1],[P(i,j),c0],[P(i+1,j+1),c1],[P(i,j+1),c1]])vert(a,p,uv,c,[0,1,0]);
  }
  sphere(a,[.42*140,.62*140,.43*140],5,5,5,[1.5,1.4,1.05],10,8);
  skyMesh=mesh(a);
}
const hash=(x,z,k=0)=>{const v=Math.sin(x*127.1+z*311.7+k*74.7)*43758.5453;return v-Math.floor(v)};
function barrel(a,x,z,y,col){
  tube(a,[x,y,z],[x,y+1.1,z],.4,.4,.4,.4,col,14,true,4);
  for(const h of[.04,.36,.72,1.04])tube(a,[x,y+h,z],[x,y+h+.045,z],.418,.418,.418,.418,mulv(col,.6),14,false);
  tube(a,[x,y+1.1,z],[x,y+1.115,z],.33,.33,.33,.33,mulv(col,.75),14);
}
function crate(a,x0,y0,z0,x1,y1,z1){
  const e=.07,c=[.62,.45,.26];
  box(a,x0+.02,y0,z0+.02,x1-.02,y1-.02,z1-.02,2,[1,.98,.94]);
  for(const x of[x0,x1-e])for(const z of[z0,z1-e])box(a,x,y0,z,x+e,y1,z+e,8,c);
  for(const y of[y0,y1-e]){box(a,x0,y,z0,x1,y+e,z0+e,8,c);box(a,x0,y,z1-e,x1,y+e,z1,8,c);box(a,x0,y,z0,x0+e,y+e,z1,8,c);box(a,x1-e,y,z0,x1,y+e,z1,8,c)}
}
function palm(a,x,z,h){
  let p=[x,0,z];for(let i=1;i<=5;i++){const q=[x+i*i*.03,h*i/5,z+i*i*.015];tube(a,p,q,.24-i*.02,.24-i*.02,.21-i*.02,.21-i*.02,[.45,.33,.2],7);p=q}
  for(let i=0;i<8;i++){const g=i/8*6.283+hash(x,z,i),m=add(p,[Math.cos(g)*1.3,.35,Math.sin(g)*1.3]),e=add(p,[Math.cos(g)*2.6,-.55,Math.sin(g)*2.6]);
    tube(a,p,m,.04,.02,.42,.03,[.24,.42,.15],6,false);tube(a,m,e,.42,.03,.02,.01,[.29,.47,.17],6,false)}
  sphere(a,add(p,[0,-.15,0]),.3,.25,.3,[.5,.3,.12],8,6);
}
function cone(a,x,y,z,r,h,col,seg=8,tex=5){tube(a,[x,y,z],[x,y+h,z],r,r,.02,.02,col,seg,false,tex)}
function scenery(a,out,m){ // دورنمای بیرون از نقشه
  const W2=m.w*CELL,H2=m.h*CELL;
  for(let i=0;i<44;i++){
    const side=i%4,t=(Math.floor(i/4)+hash(i,1)*.6)/11,off=5+hash(i,2)*9;
    const x=side<2?t*(W2+20)-10:side===2?-off:W2+off, z=side<2?(side?-off:H2+off):t*(H2+20)-10;
    const w=2.5+hash(i,3)*3,h=5+hash(i,4)*7;
    const ox=x+(side===2?w+1.5:side===3?-w-1.5:w),oz=z+(side===0?-w-1.5:side===1?w+1.5:0);
    const house=tone=>{box(a,x-w,0,z-w,x+w,h,z+w,out==='steel'?4:6,tone);box(a,x-w-.15,h,z-w-.15,x+w+.15,h+.3,z+w+.15,3,mulv(tone,.8));
      for(let y=2.2;y<h-1.4;y+=2.2)for(let k=-w+.8;k<w-.6;k+=1.7){const g=[.16,.2,.28];box(a,x+k,y,z-w-.03,x+k+.7,y+1.1,z+w+.03,5,g);box(a,x-w-.03,y,z+k,x+w+.03,y+1.1,z+k+.7,5,g)}};
    if(out==='steel')house([.62,.66,.72]);
    else if(out==='desert'){house([[1,.9,.72],[.92,.74,.55],[.85,.85,.8]][i%3]);
      if(i%5===0){sphere(a,[x,h+.2,z],w*.75,w*.85,w*.75,[.2,.55,.6],14,8,.5,1);tube(a,[x,h+w*.82,z],[x,h+w*1.25,z],.07,.07,.02,.02,[.9,.75,.3],6)}
      if(i%3===1)palm(a,ox,oz,6+hash(i,6)*2.5)}
    else if(out==='village'){house([[1,.82,.52],[.95,.6,.42],[1,.93,.74]][i%3]);
      tube(a,[x,h+.3,z],[x,h+.3+w*.55,z],w*1.5,w*1.5,.05,.05,[.72,.3,.18],4,false,8);
      if(i%3===1){tube(a,[ox,0,oz],[ox,1.2,oz],.16,.16,.16,.16,[.35,.24,.14],6);sphere(a,[ox,4.4,oz],.8,3.4,.8,[.16,.32,.18],10,8)}
      if(i===6){box(a,x-1.5,h,z-1.5,x+1.5,h+7,z+1.5,6,[.95,.86,.66]);cone(a,x,h+7,z,2.4,3,[.72,.3,.18],4,8)}}
    else if(out==='jungle'){
      if(i%7===2)for(let k=0;k<5;k++){const q=w+2-k*.9;box(a,x-q,k*1.8,z-q,x+q,(k+1)*1.8,z+q,1,mulv([.7,.76,.6],1-k*.03))}
      else for(let k=0;k<2;k++){const tx=x+(hash(i,k+7)-.5)*5,tz=z+(hash(i,k+9)-.5)*5,th=4+hash(i,k+11)*4;
        tube(a,[tx,0,tz],[tx,th,tz],.35,.35,.22,.22,[.4,.3,.18],6);
        for(const[dx,dy,dz,q]of[[0,.6,0,2],[1.1,0,.4,1.3],[-1,.1,-.5,1.4]])sphere(a,[tx+dx,th+dy,tz+dz],q,q*.8,q,[.2+hash(i,k)*.1,.45,.16],9,6)}}
    else{ // برف: کوه و کاج
      if(i%3===0){const r=w*3,mh=h*1.9,far=[x+(side===2?-14:side===3?14:0),0,z+(side===0?14:side===1?-14:0)];
        cone(a,far[0],0,far[2],r,mh,[.52,.6,.74],7);cone(a,far[0],mh*.62,far[2],r*.39,mh*.385,[1.15,1.2,1.3],7)}
      else{tube(a,[ox,0,oz],[ox,1,oz],.2,.2,.2,.2,[.35,.24,.14],6);
        for(let k=0;k<3;k++){cone(a,ox,.9+k*1.1,oz,1.6-k*.35,2,[.14,.34,.27],8);cone(a,ox,2+k*1.1,oz,.7-k*.14,.95,[1.1,1.15,1.25],8)}}}
  }
}
function buildStatic(){
  const a=[],m=world,H=4,Th=THEMES[(MAPS[m.k]||{}).theme]||THEMES.desert,decor=Th.decor,anbar=decor==='steel';
  if(skyOf!==Th){skyOf=Th;FOG.splice(0,3,...Th.fog);gl.uniform3fv(loc.Ufog,FOG);if(skyMesh)gl.deleteBuffer(skyMesh.b);buildSky(Th)}
  if(worldMesh)gl.deleteBuffer(worldMesh.b);
  const ch=(x,z)=>(m.g[z]||'')[x]||'#', open=(x,z)=>ch(x,z)!=='#';
  // سایه‌ی پای دیوارها و جعبه‌ها
  const ao=(px,pz)=>{let near=0;for(const[dx,dz]of[[-.3,-.3],[.3,-.3],[-.3,.3],[.3,.3]]){const c=ch(Math.floor((px+dx)/CELL),Math.floor((pz+dz)/CELL));if(c!=='.')near+=c==='#'?1:.8}return 1-near*.13};
  for(let z=0;z<m.h;z++)for(let x=0;x<m.w;x++){
    const X=x*CELL,Z=z*CELL,c=ch(x,z);
    if(c!=='#'){
      let tint=Th.tint;
      for(const k in m.sites){const s=m.sites[k];if(x>=s[0]&&x<=s[2]&&z>=s[1]&&z<=s[3])tint=(x===s[0]||x===s[2]||z===s[1]||z===s[3])?[1.1,.62,.42]:mulv(Th.tint,.9)}
      const v=.94+hash(x,z)*.1;
      for(let i=0;i<2;i++)for(let j=0;j<2;j++){const x0=X+i,x1=x0+1,z0=Z+j,z1=z0+1;
        const P=[[x0,0,z1],[x1,0,z1],[x1,0,z0],[x0,0,z0]],cols=P.map(p=>mulv(tint,ao(p[0],p[2])*v));
        const[u,vv,s]=UV(Th.floor),uvs=[[u+s*i/2,vv+s*(j+1)/2],[u+s*(i+1)/2,vv+s*(j+1)/2],[u+s*(i+1)/2,vv+s*j/2],[u+s*i/2,vv+s*j/2]];
        for(const q of[0,1,2,0,2,3])vert(a,P[q],uvs[q],cols[q],[0,1,0]);}
      if(c==='.'&&!anbar&&decor!=='ice'){ // تیرهای چوبی روی گذرهای باریک (حس کوچه‌های دست‌ساز)
        const wx=!open(x-1,z)&&!open(x+1,z),wz=!open(x,z-1)&&!open(x,z+1);
        if((wx||wz)&&hash(x,z,13)<.7){const y0=3.15,y1=3.4;
          if(wx)box(a,X-.05,y0,Z+.75,X+CELL+.05,y1,Z+1.25,2,[.62,.46,.3]);else box(a,X+.75,y0,Z-.05,X+1.25,y1,Z+CELL+.05,2,[.62,.46,.3]);}
      }
      if(c==='c'||c==='C'){
        const h=BOXH[c],barrels=hash(x,z,3)<.3;
        if(barrels){const col=anbar?[.5,.65,.9]:[.85,.45,.3];for(const[dx,dz]of[[.57,.57],[1.43,.57],[.57,1.43],[1.43,1.43]]){barrel(a,X+dx,Z+dz,0,hash(x+dx,z+dz)<.4?[.45,.62,.45]:col);if(c==='C')barrel(a,X+dx,Z+dz,1.15,col)}}
        else{crate(a,X+.15,0,Z+.15,X+1.85,1.1,Z+1.85);if(c==='C')crate(a,X+.19,1.1,Z+.19,X+1.81,h,Z+1.81)}
      }
    }else{
      const[style,tones]=Th.walls[Math.floor(hash(x>>2,z>>2,1)*Th.walls.length)];
      const tone=tones[Math.floor(hash(x>>2,z>>2,2)*tones.length)];
      const dirs=[[0,1],[0,-1],[1,0],[-1,0]].filter(([dx,dz])=>open(x+dx,z+dz)&&x+dx>=0&&z+dz>=0&&x+dx<m.w&&z+dz<m.h);
      for(const[dx,dz]of dirs){
        // مختصات روی دیوار: u در طول، d فاصله از دیوار
        const cx=X+1+dx,cz=Z+1+dz,tx=dz,tz=-dx;
        const P=(u,y,d=0)=>[cx+tx*(u-1)+dx*d,y,cz+tz*(u-1)+dz*d];
        const panel=(u0,u1,y0,y1,d,tex,col)=>{quad(a,P(u0,y0,d),P(u1,y0,d),P(u1,y1,d),P(u0,y1,d),tex,col);
          if(d>.02){quad(a,P(u0,y1,d),P(u1,y1,d),P(u1,y1,0),P(u0,y1,0),tex,col);quad(a,P(u0,y0,0),P(u0,y0,d),P(u0,y1,d),P(u0,y1,0),tex,col);quad(a,P(u1,y0,d),P(u1,y0,0),P(u1,y1,0),P(u1,y1,d),tex,col)}};
        for(const[y0,y1,k0,k1]of[[0,2,.62,1],[2,H,1,1.04]])quad(a,P(0,y0),P(2,y0),P(2,y1),P(0,y1),style,tone,[mulv(tone,k0),mulv(tone,k0),mulv(tone,k1),mulv(tone,k1)]);
        panel(0,2,0,.3,.06,...Th.base);
        panel(0,2,H-.22,H+.06,.13,...Th.trim);
        const r=hash(x*5+dx,z*5+dz,7);
        if(anbar){
          if(r<.12){panel(.45,1.55,2.3,3.2,.03,5,[.12,.17,.22]);panel(.98,1.02,2.3,3.2,.05,5,[.5,.5,.5]);panel(.45,1.55,2.73,2.77,.05,5,[.5,.5,.5])}
          else if(r<.22)tube(a,P(.3,0,.1),P(.3,H,.1),.06,.06,.06,.06,[.7,.35,.2],8);
          else if(r<.3){panel(.6,1.4,1.3,2.1,.05,5,[.95,.75,.15]);panel(.92,1.08,1.5,1.95,.065,5,[.1,.1,.1]);panel(.92,1.08,1.38,1.46,.065,5,[.1,.1,.1])}
          if(hash(x+dx,z+dz,9)<.25)tube(a,P(0,3.45,.14),P(2,3.45,.14),.09,.09,.09,.09,[.55,.6,.62],8);
        }else if(decor==='temple'){ // پیچک، ستون و سنگ‌نگاره
          if(r<.2){for(let v=0;v<4;v++){const u=.25+v*.45+hash(x,z,v)*.2,end=H-.8-hash(z,x,v)*2.4;
              tube(a,P(u,H,.08),P(u+.1,end,.08),.025,.025,.012,.012,[.2,.42,.12],5);
              for(let y=H-.3;y>end;y-=.42)sphere(a,P(u+(hash(v,y*9)-.5)*.25,y,.1),.11,.08,.11,[.24,.52,.16],6,4)}}
          else if(r<.3){panel(.55,1.45,1.1,2.6,.04,3,[.55,.6,.45]);panel(.68,1.32,1.25,2.45,.07,1,[.8,.72,.45]);panel(.9,1.1,1.65,2.05,.1,5,[.25,.6,.55])}
          else if(r<.4){tube(a,P(1,0,.12),P(1,H,.12),.24,.24,.2,.2,[.66,.7,.56],10,true,3);panel(.66,1.34,0,.45,.36,3,[.6,.66,.5]);panel(.66,1.34,H-.5,H-.2,.36,3,[.6,.66,.5])}
        }else if(decor==='ice'){ // قندیل و برف پای دیوار
          if(r<.35)for(let v=0;v<6;v++){const u=.2+v*.32,len=.25+hash(x+v,z)*.6;tube(a,P(u,H-.2,.14),P(u,H-.2-len,.14),.07,.07,.005,.005,[.85,1,1.2],6,false)}
          if(r>.6)for(let v=0;v<4;v++)sphere(a,P(.3+v*.47,0,.1),.42,.22+hash(v,x+z)*.14,.32,[1.1,1.16,1.28],8,5,.5,1,6);
        }else{
          if(r<.16){const sc=hash(x,z,8)<.5?[.25,.5,.62]:[.35,.52,.3];
            panel(.55,1.45,1.55,2.85,.025,5,[.13,.12,.14]);panel(.98,1.02,1.55,2.85,.04,5,[.6,.5,.35]);panel(.48,1.52,1.45,1.55,.14,6,[.85,.75,.6]);panel(.48,1.52,2.85,2.98,.09,8,WOOD);
            panel(.2,.55,1.55,2.85,.06,8,sc);panel(1.45,1.8,1.55,2.85,.06,8,sc)}
          else if(r<.24){panel(.4,1.6,.0,2.5,.02,5,[.2,.13,.08]);panel(.5,1.5,.0,2.4,.04,8,hash(x,z,4)<.5?[.55,.35,.2]:[.25,.48,.55]);
            panel(.34,1.66,2.5,2.66,.12,6,[.75,.6,.45]);sphere(a,P(1.32,1.15,.07),.04,.04,.04,[.8,.65,.2],6,5)}
          else if(r<.32){const k=hash(x,z,5)<.5?[.8,.2,.15]:[.15,.35,.7];
            for(let i=0;i<6;i++){const u0=.1+i*.3,col=i%2?[.95,.9,.8]:k;quad(a,P(u0,2.45,.75),P(u0+.3,2.45,.75),P(u0+.3,3.05,.03),P(u0,3.05,.03),7,col);quad(a,P(u0,2.3,.75),P(u0+.3,2.3,.75),P(u0+.3,2.45,.75),P(u0,2.45,.75),7,col)}
            for(const u of[.12,1.88])tube(a,P(u,2.45,.72),P(u,2,.02),.025,.025,.025,.025,DARK,6)}
          else if(r<.37)tube(a,P(1.7,0,.09),P(1.7,H,.09),.055,.055,.055,.055,[.42,.45,.48],8);
          else if(r<.4){panel(.55,1.45,1.2,2.5,.02,6,[.95,.92,.85]);panel(.65,1.35,1.95,2.3,.03,5,[.65,.15,.1]);for(const y of[1.45,1.62,1.79])panel(.68,1.32,y,y+.05,.03,5,[.2,.18,.16])}
        }
      }
      if(dirs.length)quad(a,[X,H,Z+CELL],[X+CELL,H,Z+CELL],[X+CELL,H,Z],[X,H,Z],...Th.roof);
    }
  }
  for(const[x0,z0,x1,z1]of MAPS[m.k].water||[]){ // حوض کم‌عمق با لبه‌ی سنگی
    const A=x0*CELL,B=z0*CELL,C=(x1+1)*CELL,D=(z1+1)*CELL;
    for(let x=A;x<C;x++)for(let z=B;z<D;z++){const k=.8+hash(x,z)*.35;quad(a,[x,.02,z+1],[x+1,.02,z+1],[x+1,.02,z],[x,.02,z],5,[.14*k,.44*k,.52*k])}
    for(const[p,q,r,t]of[[A-.15,B-.15,C+.15,B+.1],[A-.15,D-.1,C+.15,D+.15],[A-.15,B+.1,A+.1,D-.1],[C-.1,B+.1,C+.15,D-.1]])box(a,p,0,q,r,.09,t,3,[.6,.66,.5]);
  }
  for(const k in m.sites){const q=m.sites[k],cxm=(q[0]+q[2]+1)/2*CELL,czm=(q[1]+q[3]+1)/2*CELL,r=Math.min(q[2]-q[0]+1,q[3]-q[1]+1)*CELL*.32;
    quad(a,[cxm-r,.03,czm+r],[cxm+r,.03,czm+r],[cxm+r,.03,czm-r],[cxm-r,.03,czm-r],k==='A'?9:10,[1,1,1])}
  // دورنما
  const W2=m.w*CELL,H2=m.h*CELL;
  quad(a,[-60,-.05,H2+60],[W2+60,-.05,H2+60],[W2+60,-.05,-60],[-60,-.05,-60],Th.floor,mulv(Th.tint,.8));
  scenery(a,Th.out,m);
  worldMesh=mesh(a);
}

/* ---------- رسم صحنه ---------- */
const m34=a=>[a[0],a[4],a[8],0,a[1],a[5],a[9],0,a[2],a[6],a[10],0,a[3],a[7],a[11],1];
const GUNM=()=>once('gunm',()=>({rifle:new Float32Array(bytes(MODELS.gunm.rifle)),pistol:new Float32Array(bytes(MODELS.gunm.pistol))}));
const WSKINS=[['Default',[1,1,1]],['Gold',[2,1.45,.45]],['Arctic',[1.55,1.7,1.95]],['Crimson',[1.9,.5,.45]],['Midnight',[.5,.58,.95]],['Toxic',[.65,1.9,.6]],['Violet',[1.35,.6,1.9]]];
const skinTint=i=>(WSKINS[i|0]||WSKINS[0])[1];
function drawPlayer(p,now){
  const[x,y,z]=p.pos,root=chain(mT(x,y,z),mRY(p.yaw),mS(.97,.97,.97));
  const w=W[p.w]?p.w:'knife',hold=holdOf(w);
  let clip='death',i=0;
  if(!p.alive){
    if(!p.deadAt)p.deadAt=now;
    i=Math.min(MODELS.clips.death[1]-1,Math.floor((now-p.deadAt)/80));
  }else{
    p.deadAt=0;
    clip=hold+(p.crouch?(p.walk?'_sneak':'_crouch'):(p.walk?'_run':'_aim'));
    const n=MODELS.clips[clip][1],cycle=p.crouch?1.7:2.4; // واحدِ walk برای یک دور کامل قدم
    if(n>1){i=Math.floor((p.walk||0)/cycle*n)%n;if(p.back)i=n-1-i}
  }
  const f=MODELS.clips[clip][0]+i;
  draw(charMesh(p.team==='C'?'C':'T',p.ch,f),root);
  if(p.alive){
    const g=GUNM()[hold].subarray(f*12,f*12+12),set=gunSet(w,false),ref=MODELS.refgrip[hold],gr=set.mk.GripRight||[0,0,0];
    const M=chain(root,m34(g),mT(ref[0]-gr[0],ref[1]-gr[1],ref[2]-gr[2]));
    drawGun(set,M,skinTint(p.ws));
    if(w==='usp')drawGun(attSet('supp',false),chain(M,mT(0,set.mk.Muzzle[1],set.mk.Muzzle[2]+.02)),skinTint(p.ws));
  }
}
let bobT=0, swayX=0, swayY=0, lastYaw=0, lastPit=0;
function render(dt){
  const dpr=Math.min(devicePixelRatio||1,2)*[.55,.75,1][opt.quality];
  const w=Math.round(innerWidth*dpr),h=Math.round(innerHeight*dpr);
  if(cv.width!==w||cv.height!==h){cv.width=w;cv.height=h}
  gl.viewport(0,0,w,h);gl.clearColor(...FOG,1);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
  gl.bindTexture(gl.TEXTURE_2D,atlas);
  const wp=W[me.cur]||{},zoom=1+(zoomOf()-1)*ads,asp=w/h,eye=eyePos(),now=performance.now();
  if(shake>0){eye[0]+=(Math.random()-.5)*shake*.15;eye[1]+=(Math.random()-.5)*shake*.15}
  const proj=perspective(1.2/zoom,asp);
  VP=mul(proj,view([0,0,0],me.yaw,me.pitch+recoil));gl.depthMask(false);draw(skyMesh,I,1,0);gl.depthMask(true);
  VP=mul(proj,view(eye,me.yaw,me.pitch+recoil));
  draw(worldMesh);
  const list=[];
  for(const p of others.values()){
    const k=clamp((now-p.t0)/70,0,1.3),prev=p.pos.slice();
    p.pos=p.from.map((v,i)=>v+(p.to[i]-v)*k);
    let dy=(p.ty-p.fy)%(Math.PI*2);if(dy>Math.PI)dy-=Math.PI*2;if(dy<-Math.PI)dy+=Math.PI*2;p.yaw=p.fy+dy*Math.min(1,k);
    const moved=Math.hypot(p.pos[0]-prev[0],p.pos[2]-prev[2]);
    if(moved>.003)p.back=(p.pos[0]-prev[0])*-Math.sin(p.yaw)+(p.pos[2]-prev[2])*-Math.cos(p.yaw)<-moved*.4;
    if(moved>.003){p.walk=(p.walk||0)+moved*1.3;p.still=0}else if((p.still=(p.still||0)+dt)>.15)p.walk=0;
    list.push(p);drawPlayer(p,now);
  }
  const items=[];
  if(snap){
    for(const[wid,p]of snap.drops)drawGun(gunSet(wid,false),chain(mT(p[0],.1,p[2]),mRY(p[0]*3),mRZ(1.5708),mS(1.1,1.1,1.1)));
    for(const p of snap.sup){const y=.45+Math.sin(now/300)*.08;draw(supplyMesh(),chain(mT(p[0],y,p[2]),mRY(now/900)));items.push(p)}
    const b=snap.bomb;
    if(b){draw(bombMesh(),mT(b.pos[0],0,b.pos[2]));if(now%600<300)draw(ballMesh,chain(mT(b.pos[0]+.1,.2,b.pos[2]),mS(.03,.03,.03)),1,0)}
    for(const[k,p]of snap.nades)drawGun(gunSet(k,false),chain(mT(...p),mRX(now/90),mRZ(now/130),mS(1.2,1.2,1.2)));
  }
  // سایه‌ها و جلوه‌های شفاف
  gl.enable(gl.BLEND);gl.depthMask(false);
  gl.enable(gl.POLYGON_OFFSET_FILL);gl.polygonOffset(-2,-2);
  for(const p of list){const g=groundAt(p.pos[0],p.pos[2],p.pos[1]);for(const r of[.34,.52])draw(shadowMesh,chain(mT(p.pos[0],g+.01,p.pos[2]),mS(r,1,r)),.2,0)}
  for(const p of items)draw(shadowMesh,chain(mT(p[0],.012,p[2]),mS(.45,1,.45)),.3,0);
  gl.disable(gl.POLYGON_OFFSET_FILL);
  if(snap)for(const s of snap.smokes)for(let i=0;i<22;i++){const g=i*2.4,r=2.2*Math.sqrt((i+.5)/22),t=now/1800+i,q=.95+(i%3)*.18,k=.7+(i%4)*.05;
    setFlat(k);draw(ballMesh,chain(mT(s[0]+Math.cos(g)*r+Math.sin(t)*.2,.6+(i%4)*.5,s[2]+Math.sin(g)*r+Math.cos(t)*.2),mS(q,q*.85,q)),.55)}
  for(const bm of booms){bm.t+=dt;const f=bm.t/.7,r=(.5+f*3.5)*bm.big;if(f<1){draw(ballMesh,chain(mT(bm.p[0],bm.p[1]+.3,bm.p[2]),mS(r*.55,r*.5,r*.55)),.9*(1-f),0);
    for(let i=0;i<14*bm.big;i++){const g=i*2.4,e=(i%5)/5*1.3;glow(chain(mT(bm.p[0]+Math.cos(g)*Math.cos(e)*r,bm.p[1]+Math.sin(e)*r+.2,bm.p[2]+Math.sin(g)*Math.cos(e)*r),mS(.2*bm.big*(1-f),.2*bm.big*(1-f),.2*bm.big*(1-f))),1-f)}}}
  gl.depthMask(true);gl.disable(gl.BLEND);
  for(const t of tracers){t.t-=dt;const d=sub(t.b,t.a),len=Math.hypot(...d)||1,yaw=Math.atan2(-d[0],-d[2]),pit=Math.asin(d[1]/len),seg=Math.min(3,len),at=add(t.a,mulv(d,Math.random()*(1-seg/len)));
    draw(tracerMesh(),chain(mT(...at),mRY(yaw),mRX(pit),mS(1,1,seg)),1,0)}
  for(const s of sparks){s.t-=dt;const q=s.t*.14+.012;draw(ballMesh,chain(mT(...s.p),mS(q,q,q)),1,1)}
  tracers=tracers.filter(t=>t.t>0);sparks=sparks.filter(s=>s.t>0);booms=booms.filter(b=>b.t<.7);
  ads+=((scoped?1:0)-ads)*Math.min(1,dt*(zoomOf()>=3?9:12));
  if(me.alive&&!(scoped&&zoomOf()>=3&&ads>.8))viewModel(dt,asp);
}
let extra={};
function supplyMesh(){if(!extra.s){const a=[];box(a,-.3,-.18,-.22,.3,.18,.22,7,[.25,.55,.3]);box(a,-.31,-.05,-.23,.31,.05,.23,5,[.15,.2,.15]);box(a,-.04,-.12,-.235,.04,.12,.235,5,[.95,.95,.95]);box(a,-.12,-.04,-.24,.12,.04,.24,5,[.95,.95,.95]);extra.s=mesh(a)}return extra.s}
function bombMesh(){if(!extra.b){const a=[];box(a,-.24,0,-.16,.24,.09,.16,7,[.35,.3,.18]);for(const x of[-.14,0,.14])tube(a,[x,.12,-.15],[x,.12,.15],.05,.05,.05,.05,[.6,.45,.25],10);box(a,-.08,.15,-.07,.08,.19,.07,5,DARK);box(a,-.06,.19,-.05,.03,.195,.01,5,[.3,.9,.4]);tube(a,[-.14,.17,.1],[.14,.18,-.1],.008,.008,.008,.008,[.8,.1,.1],5);extra.b=mesh(a)}return extra.b}
function tracerMesh(){if(!extra.t){const a=[];tube(a,[0,0,0],[0,0,-1],.004,.004,.012,.012,[1.5,1.25,.55],5,false);extra.t=mesh(a)}return extra.t}
function glow(m,al){if(!extra.g){const a=[];sphere(a,[0,0,0],1,1,1,[1.6,.85,.15],8,6);extra.g=mesh(a)}draw(extra.g,m,al,0)}
const flatCache={};function setFlat(k){const q=Math.round(k*20)/20;if(!flatCache[q]){const a=[];sphere(a,[0,0,0],1,1,1,[q,q,q*1.02],12,8);flatCache[q]=mesh(a)}ballMesh=flatCache[q]}
let ads=0;
function viewModel(dt,asp){
  const moving=Math.hypot(input.mx,input.my)>.2&&me.ground;if(moving)bobT+=dt*9;
  const bx=moving?Math.sin(bobT/2)*.011:0,by=moving?Math.abs(Math.cos(bobT/2))*.011:0;
  swayX+=(clamp((me.yaw-lastYaw)*.35,-.03,.03)-swayX)*Math.min(1,dt*10);swayY+=(clamp((me.pitch-lastPit)*-.3,-.02,.02)-swayY)*Math.min(1,dt*10);lastYaw=me.yaw;lastPit=me.pitch;
  const rl=reloadT>0?Math.sin(Math.min(1,1-reloadT/W[me.cur].rel)*Math.PI):0;
  const knife=me.cur==='knife',nade=isNade(me.cur),cat=(W[me.cur]||{}).cat,pis=cat==='pistol';
  const sw=knife?kick:0, draw0=clamp(shotCd>0&&!kick?shotCd*2:0,0,.5), a=ads*(1-rl);
  const hx=knife||nade?.20:pis?.12:.15, hy=knife||nade?-.20:pis?-.07:-.085, hz=knife||nade?-.34:pis?-.42:-.52;
  const ax=0, ay=.014, az=pis?-.31:-.32;
  const x=hx+(ax-hx)*a+(bx+swayX)*(1-a)-sw*.08, y=hy+(ay-hy)*a+(-by+swayY)*(1-a)-rl*.14-draw0*.2, z=hz+(az-hz)*a+(knife?-sw*.22:kick*.04);
  const M=chain(mT(x,y,z),mRY((.07+sw*.7)*(1-a)),mRX(rl*.55+(knife?.2-sw*.9:kick*.05)),mRZ(rl*.35+(knife?.35:0)));
  gl.clear(gl.DEPTH_BUFFER_BIT);
  const keep=VP;VP=perspective(1.0,asp);
  drawGunFull(me.cur,M,skinTint(me.ws),true,me.att);
  draw(handsMesh(me.team==='C'?'C':'T',me.ch,me.cur),M);
  if(kick>.55&&!knife&&!nade){const mz=muzzleOf(me.cur),sup=me.att&&me.att.supp||me.cur==='usp';if(!sup){gl.enable(gl.BLEND);draw(muzzleMesh,chain(M,mT(mz[0],mz[1],mz[2]),mRZ(Math.random()*6)),.95,0);gl.disable(gl.BLEND)}}
  VP=keep;
}
