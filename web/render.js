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
  gl.attachShader(pr,sh(gl.FRAGMENT_SHADER,`precision mediump float;uniform sampler2D s;uniform vec3 fog;uniform float a;varying vec2 vu;varying vec3 vc;varying float f;
    void main(){gl_FragColor=vec4(mix(texture2D(s,vu).rgb*vc,fog,f),a);}`));
  gl.linkProgram(pr);gl.useProgram(pr);
  for(const k of['p','u','c','n']){loc[k]=gl.getAttribLocation(pr,k);gl.enableVertexAttribArray(loc[k])}
  for(const k of['m','w','lit','a','fog'])loc['U'+k]=gl.getUniformLocation(pr,k);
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

/* ---------- اسلحه‌ها (لوله رو به -z، مبدأ روی دسته) ---------- */
const DARK=[.14,.15,.17],MID=[.30,.31,.34],STEEL=[.46,.48,.52],SILVER=[.74,.76,.80],WOOD=[.52,.27,.10],OLIVE=[.29,.35,.21],TAN=[.62,.51,.33],BLACK=[.07,.07,.08],SKIN=[.80,.57,.42],GLOVE=[.13,.12,.11];
const gunCache={};
function gunMesh(w){
  if(gunCache[w])return gunCache[w];
  const a=[],cyl=(y,z0,z1,r,c,x=0,seg=10)=>tube(a,[x,y,z0],[x,y,z1],r,r,r,r,c,seg);
  const ex=(pts,hw,c,x)=>extrude(a,pts,hw,c,x);
  const trigger=()=>{ex([[-.085,-.005],[-.02,-.005],[-.02,-.014],[-.085,-.014]],.008,DARK);ex([[-.088,-.01],[-.078,-.01],[-.075,-.058],[-.04,-.064],[-.04,-.072],[-.082,-.068]],.008,DARK);ex([[-.058,-.012],[-.05,-.012],[-.046,-.04],[-.054,-.038]],.004,STEEL)};
  const grip=(c=DARK)=>ex([[-.035,0],[.02,0],[.055,-.11],[.005,-.122]],.019,c);
  let muzzle=-.5;
  if(w==='knife'){
    ex([[-.34,.012],[-.29,.038],[-.075,.032],[-.075,-.006],[-.27,-.008]],.006,SILVER);ex([[-.29,.014],[-.09,.014],[-.09,.008],[-.29,.008]],.0075,STEEL);
    ex([[-.075,.055],[-.055,.055],[-.055,-.03],[-.075,-.03]],.018,DARK);tube(a,[0,.008,-.055],[0,-.004,.065],.021,.026,.019,.022,GLOVE,8);muzzle=-.34;
  }else if(w==='he'||w==='flash'||w==='smoke'){
    const c=w==='he'?OLIVE:w==='flash'?SILVER:[.45,.47,.5];
    if(w==='he')sphere(a,[0,0,-.03],.052,.06,.052,c,12,9);else{cyl(0,-.085,.04,.04,c,0,12);cyl(0,-.04,-.015,.042,w==='smoke'?[.2,.6,.3]:[.8,.7,.2],0,12)}
    cyl(0,.035,.062,.018,DARK);ex([[.03,.02],[.066,.05],[.062,.062],[.02,.035]],.008,STEEL);muzzle=-.1;
  }else if(w==='glock'||w==='usp'||w==='deagle'){
    const big=w==='deagle',c=big?SILVER:DARK,l=big?.25:w==='usp'?.205:.19,h=big?.072:.056;
    ex([[-l,.012],[-l,h],[-l+.012,h+.008],[.045,h+.008],[.05,.012]],big?.022:.019,c);
    ex([[-l+.01,.012],[-l+.02,-.012],[-.02,-.012],[-.02,.012],[.04,.012]],.017,big?STEEL:BLACK);
    grip(big?BLACK:DARK);trigger();cyl(h*.6,-l-.012,-l,big?.013:.01,STEEL);
    if(w==='usp')cyl(h*.6,-l-.14,-l,.017,BLACK,0,12);
    ex([[-l+.015,h+.008],[-l+.03,h+.008],[-l+.028,h+.022],[-l+.018,h+.022]],.004,BLACK);ex([[.02,h+.008],[.042,h+.008],[.042,h+.022],[.024,h+.022]],.012,BLACK);
    muzzle=-l-(w==='usp'?.15:.02);
  }else if(w==='mp5'){
    ex([[-.24,-.005],[-.24,.062],[.09,.062],[.11,.03],[.09,-.005]],.024,DARK);cyl(.045,-.33,-.24,.012,STEEL);cyl(.078,-.3,-.02,.011,MID);
    ex([[-.3,-.02],[-.3,.028],[-.2,.028],[-.19,-.02]],.028,BLACK);grip();trigger();
    ex([[-.16,0],[-.125,0],[-.15,-.1],[-.185,-.16],[-.215,-.15],[-.182,-.085]],.014,MID);
    ex([[.09,.045],[.27,.045],[.29,-.055],[.25,-.06],[.22,.02],[.09,.02]],.017,DARK);
    cyl(.095,-.265,-.245,.02,BLACK,0,8);cyl(.095,.02,.05,.018,BLACK,0,8);muzzle=-.33;
  }else if(w==='p90'){
    ex([[-.27,.0],[-.27,.05],[-.21,.085],[.2,.085],[.24,.05],[.24,-.075],[.17,-.085],[.14,-.02],[.06,-.02],[.04,-.11],[.0,-.115],[-.02,-.04],[-.09,-.075],[-.13,-.07],[-.16,-.02]],.028,DARK);
    ex([[-.18,.085],[.15,.085],[.15,.104],[-.18,.104]],.022,[.55,.45,.25]);cyl(.035,-.34,-.27,.012,STEEL);ex([[-.1,.104],[-.02,.104],[-.03,.15],[-.09,.15]],.012,BLACK);cyl(.138,-.095,-.02,.018,BLACK);muzzle=-.34;
  }else if(w==='ak47'||w==='galil'){
    const wd=w==='ak47'?WOOD:BLACK,metal=w==='ak47'?DARK:MID;
    ex([[-.22,.0],[-.22,.055],[-.16,.07],[.08,.07],[.1,.05],[.1,0]],.022,metal);
    ex([[-.36,.005],[-.36,.04],[-.22,.048],[-.22,-.008]],.027,wd);cyl(.066,-.36,-.22,.014,w==='ak47'?WOOD:DARK);
    cyl(.028,-.55,-.36,.011,STEEL);cyl(.066,-.46,-.36,.009,DARK);ex([[-.475,.02],[-.45,.02],[-.45,.095],[-.462,.1]],.007,DARK);cyl(.028,-.59,-.55,.016,BLACK);
    ex([[-.175,.005],[-.1,.005],[-.12,-.075],[-.165,-.155],[-.225,-.2],[-.265,-.165],[-.215,-.11],[-.19,-.055]],.017,w==='ak47'?[.2,.13,.09]:BLACK);
    grip(w==='ak47'?WOOD:BLACK);trigger();
    if(w==='ak47')ex([[.09,.05],[.33,.02],[.34,-.085],[.3,-.09],[.14,-.01],[.09,.005]],.019,WOOD);
    else{cyl(.045,.09,.32,.012,MID);cyl(-.02,.12,.32,.01,MID);ex([[.31,.06],[.34,.06],[.34,-.06],[.31,-.05]],.018,DARK)}
    ex([[.0,.07],[.03,.07],[.025,.092],[.005,.092]],.01,BLACK);muzzle=-.59;
  }else if(w==='m4'||w==='famas'){
    if(w==='m4'){
      ex([[-.2,-.005],[-.2,.062],[.09,.062],[.11,.03],[.08,-.005]],.021,DARK);cyl(.035,-.38,-.2,.031,BLACK,0,10);for(let z=-.36;z<-.22;z+=.035)cyl(.035,z,z+.012,.034,DARK);
      cyl(.035,-.54,-.38,.01,STEEL);cyl(.035,-.6,-.54,.017,BLACK);ex([[-.43,.04],[-.39,.04],[-.405,.115],[-.415,.115]],.006,DARK);
      ex([[-.13,.0],[-.065,.0],[-.082,-.09],[-.11,-.165],[-.175,-.15],[-.145,-.08]],.015,MID);grip();trigger();
      cyl(.04,.09,.2,.016,MID);ex([[.17,.062],[.32,.062],[.33,-.075],[.29,-.078],[.23,.0],[.17,.015]],.02,DARK);
      ex([[-.13,.062],[-.1,.105],[.04,.105],[.06,.062],[.035,.062],[.025,.084],[-.085,.084],[-.105,.062]],.009,DARK);muzzle=-.6;
    }else{
      ex([[-.24,-.01],[-.22,.06],[.24,.062],[.3,.04],[.3,-.085],[.23,-.09],[.16,-.02],[.02,-.015]],.026,OLIVE);
      ex([[-.2,.062],[-.15,.135],[.13,.135],[.18,.062],[.15,.062],[.115,.112],[-.13,.112],[-.165,.062]],.008,DARK);
      cyl(.028,-.44,-.24,.012,STEEL);cyl(.028,-.48,-.44,.018,BLACK);grip(DARK);trigger();ex([[.08,-.02],[.15,-.02],[.16,-.14],[.1,-.145]],.015,MID);muzzle=-.48;
    }
  }else if(w==='aug'){
    ex([[-.2,-.012],[-.17,.055],[.22,.06],[.31,.035],[.31,-.09],[.24,-.1],[.14,-.02],[.02,-.012],[.0,-.06],[-.06,-.065],[-.09,-.012]],.027,OLIVE);
    cyl(.03,-.46,-.2,.012,STEEL);cyl(.03,-.5,-.46,.017,BLACK);ex([[-.24,.02],[-.19,.02],[-.215,-.12],[-.255,-.115]],.012,BLACK);
    cyl(.108,-.17,.11,.026,DARK,0,12);cyl(.108,-.2,-.17,.032,BLACK,0,12);ex([[-.08,.055],[.04,.055],[.04,.085],[-.08,.085]],.01,DARK);
    grip(DARK);trigger();ex([[.07,-.02],[.14,-.02],[.155,-.155],[.095,-.16]],.015,[.35,.3,.2]);muzzle=-.5;
  }else if(w==='awp'||w==='scout'){
    const c=w==='awp'?OLIVE:DARK,l=w==='awp'?-.74:-.66;
    ex([[-.3,-.005],[-.3,.04],[.08,.052],[.16,.02],[.36,.028],[.37,-.11],[.33,-.115],[.2,-.055],[.07,-.075],[.05,-.022],[-.05,-.022],[-.06,-.005]],.025,c);
    ex([[-.14,.04],[-.14,.072],[.06,.072],[.06,.04]],.015,STEEL);cyl(.052,l,-.3,w==='awp'?.014:.011,DARK);cyl(.052,l-.07,l,w==='awp'?.024:.016,BLACK);
    cyl(.122,-.17,.07,.022,BLACK,0,12);cyl(.122,-.26,-.17,.034,DARK,0,14);cyl(.122,.07,.13,.028,DARK,0,14);cyl(.15,-.05,-.02,.012,DARK);
    ex([[-.12,.07],[-.095,.07],[-.095,.1],[-.12,.1]],.01,DARK);ex([[.02,.07],[.045,.07],[.045,.1],[.02,.1]],.01,DARK);
    ex([[-.14,-.005],[-.075,-.005],[-.085,-.085],[-.135,-.085]],.015,BLACK);trigger();tube(a,[.02,.05,.04],[.07,.025,.05],.008,.008,.008,.008,STEEL,6);sphere(a,[.078,.022,.052],.015,.015,.015,BLACK,8,6);muzzle=l-.07;
  }else if(w==='nova'){
    ex([[-.14,-.005],[-.14,.062],[.08,.062],[.11,.025],[.08,-.005]],.024,DARK);cyl(.048,-.52,-.14,.015,STEEL);cyl(.012,-.46,-.14,.017,DARK);
    cyl(.012,-.36,-.22,.028,BLACK,0,12);for(let z=-.35;z<-.23;z+=.025)cyl(.012,z,z+.008,.031,DARK,0,12);
    ex([[.08,.05],[.33,.025],[.34,-.09],[.29,-.095],[.14,-.02],[.08,-.01]],.022,BLACK);grip(BLACK);trigger();ex([[-.51,.063],[-.495,.063],[-.495,.078],[-.51,.078]],.004,BLACK);muzzle=-.52;
  }else if(w==='m249'){
    ex([[-.24,-.015],[-.24,.07],[.1,.07],[.12,-.015]],.032,OLIVE);ex([[-.2,.07],[-.16,.095],[.06,.095],[.08,.07]],.022,DARK);
    cyl(.035,-.62,-.24,.015,DARK);cyl(.035,-.66,-.62,.021,BLACK);cyl(.035,-.4,-.24,.027,MID);
    ex([[-.19,-.015],[-.05,-.015],[-.05,-.145],[-.19,-.145]],.05,[.24,.29,.17],-.03);tube(a,[-.008,-.05,-.55],[-.07,-.19,-.6],.007,.007,.007,.007,STEEL,6);tube(a,[.008,-.05,-.55],[.07,-.19,-.6],.007,.007,.007,.007,STEEL,6);
    ex([[.12,.055],[.33,.05],[.34,-.085],[.29,-.085],[.2,-.005],[.12,-.005]],.022,DARK);grip();trigger();tube(a,[0,.095,-.22],[0,.14,-.14],.008,.008,.008,.008,DARK,6);tube(a,[0,.14,-.14],[0,.095,-.06],.008,.008,.008,.008,DARK,6);muzzle=-.66;
  }
  const m=mesh(a);m.muzzle=muzzle;m.data=a;return gunCache[w]=m;
}

/* ---------- آدم‌ها ---------- */
const LOOK={
  C:{shirt:[.17,.24,.40],vest:[.09,.11,.16],pants:[.15,.18,.26],boot:[.07,.07,.08],belt:[.06,.06,.07]},
  T:{shirt:[.50,.38,.23],vest:[.27,.21,.13],pants:[.36,.34,.25],boot:[.17,.11,.07],belt:[.14,.10,.06]}};
const humanCache={};
function arm(a,shoulder,elbow,hand,L,glove){
  tube(a,shoulder,elbow,.072,.072,.052,.052,L.shirt,8,false,7);sphere(a,elbow,.054,.054,.054,L.shirt,8,6,0,1,7);
  tube(a,elbow,hand,.052,.052,.037,.034,L.shirt,8,false,7);sphere(a,hand,.042,.038,.052,glove,8,6);
}
function human(team){
  if(humanCache[team])return humanCache[team];
  const L=LOOK[team],leg=[],torso=[],head=[],arms=[];
  // پا: مبدأ روی لگن
  tube(leg,[0,.02,0],[0,-.43,-.015],.108,.115,.073,.078,L.pants,10,false,7);sphere(leg,[0,-.43,-.015],.074,.072,.079,L.pants,10,7,0,1,7);
  tube(leg,[0,-.43,-.015],[0,-.74,.01],.073,.078,.056,.062,L.pants,10,false,7);
  sphere(leg,[0,-.43,-.072],.052,.068,.035,L.vest,8,6);  // زانوبند
  tube(leg,[0,-.7,.01],[0,-.87,.015],.066,.072,.063,.07,L.boot,10);sphere(leg,[0,-.855,-.05],.068,.05,.14,L.boot,10,6);
  // تنه: مبدأ روی لگن
  tube(torso,[0,-.04,0],[0,.2,0],.17,.115,.15,.1,L.pants,12,true,7);
  tube(torso,[0,.1,0],[0,.38,-.005],.15,.1,.2,.128,L.shirt,12,false,7);
  tube(torso,[0,.38,-.005],[0,.56,0],.2,.128,.215,.115,L.shirt,12,false,7);
  sphere(torso,[0,.555,0],.22,.085,.118,L.shirt,12,7,.5,1,7);
  tube(torso,[0,.19,-.008],[0,.5,-.008],.175,.133,.212,.143,L.vest,12,true,7);
  tube(torso,[0,.095,0],[0,.15,0],.165,.116,.165,.116,L.belt,12);
  for(const x of[-.1,0,.1])tube(torso,[x,.2,-.135],[x,.31,-.14],.037,.026,.037,.026,L.belt,8);
  for(const x of[-.11,.11]){tube(torso,[x,.5,-.09],[x,.6,.02],.028,.018,.028,.018,L.vest,6);sphere(torso,[x*2,.53,0],.082,.075,.085,team==='C'?L.vest:L.shirt,8,6,0,1,7)}
  box(torso,-.11,.22,.115,.11,.46,.19,7,team==='C'?L.belt:[.3,.33,.2]); // کوله
  // سر
  tube(head,[0,.56,0],[0,.68,-.01],.058,.058,.052,.052,SKIN,10,false);
  if(team==='C'){
    sphere(head,[0,.745,-.01],.096,.115,.102,SKIN,14,10);
    sphere(head,[0,.775,-.002],.118,.108,.13,[.11,.13,.19],14,8,.47,1);       // کلاه‌خود
    tube(head,[0,.765,-.002],[0,.778,-.002],.122,.133,.12,.13,[.08,.09,.13],14,false);
    tube(head,[-.09,.752,-.1],[.09,.752,-.1],.022,.012,.022,.012,[.03,.04,.06],8);   // عینک
    for(const x of[-.108,.108])sphere(head,[x,.74,.005],.025,.042,.035,L.belt,8,6);
    sphere(head,[0,.692,-.085],.038,.02,.02,[.55,.36,.28],8,5);
  }else{
    sphere(head,[0,.75,-.008],.102,.122,.108,[.09,.09,.09],14,10);              // صورت‌بند
    sphere(head,[0,.758,-.082],.075,.026,.038,SKIN,10,6);
    for(const x of[-.028,.028])sphere(head,[x,.76,-.119],.011,.008,.005,[.05,.04,.03],6,4);
    tube(head,[0,.795,-.008],[0,.83,-.008],.104,.112,.092,.098,[.55,.09,.07],14,false);   // سربند
    tube(head,[.01,.81,.1],[.05,.68,.15],.022,.01,.012,.006,[.55,.09,.07],6);
    tube(head,[0,.625,-.015],[0,.675,-.01],.092,.095,.068,.068,[.55,.45,.3],12,false,7);  // چفیه
  }
  // دست‌ها: مبدأ روی خط شانه، تفنگ در (.11,-.13,-.26)
  arm(arms,[.23,0,.0],[.27,-.23,-.04],[.115,-.185,-.235],L,GLOVE);
  arm(arms,[-.23,0,.0],[-.19,-.2,-.24],[.075,-.145,-.46],L,GLOVE);
  return humanCache[team]={leg:mesh(leg),torso:mesh(torso),head:mesh(head),arms:mesh(arms)};
}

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
function draw(ms,model=I,alpha=1,lit=1){
  gl.bindBuffer(gl.ARRAY_BUFFER,ms.b);const S=STRIDE*4;
  gl.vertexAttribPointer(loc.p,3,gl.FLOAT,false,S,0);gl.vertexAttribPointer(loc.u,2,gl.FLOAT,false,S,12);gl.vertexAttribPointer(loc.c,3,gl.FLOAT,false,S,20);gl.vertexAttribPointer(loc.n,3,gl.FLOAT,false,S,32);
  gl.uniformMatrix4fv(loc.Um,false,model===I?VP:mul(VP,model));gl.uniformMatrix4fv(loc.Uw,false,model);gl.uniform1f(loc.Ua,alpha);gl.uniform1f(loc.Ulit,lit);
  gl.drawArrays(gl.TRIANGLES,0,ms.n);
}

/* ---------- آسمان و نقشه ---------- */
function buildSky(){
  const a=[],uv=[WHITE[0],WHITE[1]],R=150;
  const col=t=>t<.06?FOG:t<.35?[.62,.73,.86]:[.33,.52,.80];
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
function buildStatic(){
  const a=[],m=world,anbar=m.k==='anbar',H=4;
  const ch=(x,z)=>(m.g[z]||'')[x]||'#', open=(x,z)=>ch(x,z)!=='#';
  // سایه‌ی پای دیوارها و جعبه‌ها
  const ao=(px,pz)=>{let near=0;for(const[dx,dz]of[[-.3,-.3],[.3,-.3],[-.3,.3],[.3,.3]]){const c=ch(Math.floor((px+dx)/CELL),Math.floor((pz+dz)/CELL));if(c!=='.')near+=c==='#'?1:.8}return 1-near*.13};
  for(let z=0;z<m.h;z++)for(let x=0;x<m.w;x++){
    const X=x*CELL,Z=z*CELL,c=ch(x,z);
    if(c!=='#'){
      let tint=anbar?[.93,.94,.96]:[1,1,1];
      for(const k in m.sites){const s=m.sites[k];if(x>=s[0]&&x<=s[2]&&z>=s[1]&&z<=s[3])tint=(x===s[0]||x===s[2]||z===s[1]||z===s[3])?[1.1,.62,.42]:[.93,.88,.8]}
      const v=.94+hash(x,z)*.1;
      for(let i=0;i<2;i++)for(let j=0;j<2;j++){const x0=X+i,x1=x0+1,z0=Z+j,z1=z0+1;
        const P=[[x0,0,z1],[x1,0,z1],[x1,0,z0],[x0,0,z0]],cols=P.map(p=>mulv(tint,ao(p[0],p[2])*v));
        const[u,vv,s]=UV(anbar?3:0),uvs=[[u+s*i/2,vv+s*(j+1)/2],[u+s*(i+1)/2,vv+s*(j+1)/2],[u+s*(i+1)/2,vv+s*j/2],[u+s*i/2,vv+s*j/2]];
        for(const q of[0,1,2,0,2,3])vert(a,P[q],uvs[q],cols[q],[0,1,0]);}
      if(c==='c'||c==='C'){
        const h=BOXH[c],barrels=hash(x,z,3)<.3;
        if(barrels){const col=anbar?[.5,.65,.9]:[.85,.45,.3];for(const[dx,dz]of[[.57,.57],[1.43,.57],[.57,1.43],[1.43,1.43]]){barrel(a,X+dx,Z+dz,0,hash(x+dx,z+dz)<.4?[.45,.62,.45]:col);if(c==='C')barrel(a,X+dx,Z+dz,1.15,col)}}
        else{crate(a,X+.15,0,Z+.15,X+1.85,1.1,Z+1.85);if(c==='C')crate(a,X+.19,1.1,Z+.19,X+1.81,h,Z+1.81)}
      }
    }else{
      const style=anbar?4:(hash(x>>2,z>>2,1)<.5?1:6);
      const tone=anbar?[.95,.97,1]:style===6?[[1,.93,.8],[.98,.82,.64],[.86,.9,.92]][Math.floor(hash(x>>2,z>>2,2)*3)]:[1,.95,.9];
      const dirs=[[0,1],[0,-1],[1,0],[-1,0]].filter(([dx,dz])=>open(x+dx,z+dz)&&x+dx>=0&&z+dz>=0&&x+dx<m.w&&z+dz<m.h);
      for(const[dx,dz]of dirs){
        // مختصات روی دیوار: u در طول، d فاصله از دیوار
        const cx=X+1+dx,cz=Z+1+dz,tx=dz,tz=-dx;
        const P=(u,y,d=0)=>[cx+tx*(u-1)+dx*d,y,cz+tz*(u-1)+dz*d];
        const panel=(u0,u1,y0,y1,d,tex,col)=>{quad(a,P(u0,y0,d),P(u1,y0,d),P(u1,y1,d),P(u0,y1,d),tex,col);
          if(d>.02){quad(a,P(u0,y1,d),P(u1,y1,d),P(u1,y1,0),P(u0,y1,0),tex,col);quad(a,P(u0,y0,0),P(u0,y0,d),P(u0,y1,d),P(u0,y1,0),tex,col);quad(a,P(u1,y0,d),P(u1,y0,0),P(u1,y1,0),P(u1,y1,d),tex,col)}};
        for(const[y0,y1,k0,k1]of[[0,2,.62,1],[2,H,1,1.04]])quad(a,P(0,y0),P(2,y0),P(2,y1),P(0,y1),style,tone,[mulv(tone,k0),mulv(tone,k0),mulv(tone,k1),mulv(tone,k1)]);
        panel(0,2,0,.3,.06,3,anbar?[.6,.62,.66]:[.95,.82,.62]);
        panel(0,2,H-.22,H+.06,.13,anbar?4:6,anbar?[.5,.52,.56]:[.8,.66,.5]);
        const r=hash(x*5+dx,z*5+dz,7);
        if(anbar){
          if(r<.12){panel(.45,1.55,2.3,3.2,.03,5,[.12,.17,.22]);panel(.98,1.02,2.3,3.2,.05,5,[.5,.5,.5]);panel(.45,1.55,2.73,2.77,.05,5,[.5,.5,.5])}
          else if(r<.22)tube(a,P(.3,0,.1),P(.3,H,.1),.06,.06,.06,.06,[.7,.35,.2],8);
          else if(r<.3){panel(.6,1.4,1.3,2.1,.05,5,[.95,.75,.15]);panel(.92,1.08,1.5,1.95,.065,5,[.1,.1,.1]);panel(.92,1.08,1.38,1.46,.065,5,[.1,.1,.1])}
          if(hash(x+dx,z+dz,9)<.25)tube(a,P(0,3.45,.14),P(2,3.45,.14),.09,.09,.09,.09,[.55,.6,.62],8);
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
      if(dirs.length)quad(a,[X,H,Z+CELL],[X+CELL,H,Z+CELL],[X+CELL,H,Z],[X,H,Z],3,[.75,.68,.58]);
    }
  }
  // دورنما: ساختمان‌ها، گنبدها و نخل‌ها بیرون از نقشه
  const W2=m.w*CELL,H2=m.h*CELL;
  quad(a,[-60,-.05,H2+60],[W2+60,-.05,H2+60],[W2+60,-.05,-60],[-60,-.05,-60],anbar?3:0,[.8,.78,.74]);
  for(let i=0;i<44;i++){
    const side=i%4,t=(Math.floor(i/4)+hash(i,1)*.6)/11,off=5+hash(i,2)*9;
    const x=side<2?t*(W2+20)-10:side===2?-off:W2+off, z=side<2?(side?-off:H2+off):t*(H2+20)-10;
    const w=2.5+hash(i,3)*3,h=5+hash(i,4)*7,tone=anbar?[.62,.66,.72]:[[1,.9,.72],[.92,.74,.55],[.85,.85,.8]][i%3];
    box(a,x-w,0,z-w,x+w,h,z+w,anbar?4:6,tone);box(a,x-w-.15,h,z-w-.15,x+w+.15,h+.3,z+w+.15,3,mulv(tone,.8));
    for(let y=2.2;y<h-1.4;y+=2.2)for(let k=-w+.8;k<w-.6;k+=1.7){const g=[.16,.2,.28];box(a,x+k,y,z-w-.03,x+k+.7,y+1.1,z+w+.03,5,g);box(a,x-w-.03,y,z+k,x+w+.03,y+1.1,z+k+.7,5,g)}
    if(!anbar&&i%5===0){sphere(a,[x,h+.2,z],w*.75,w*.85,w*.75,[.2,.55,.6],14,8,.5,1);tube(a,[x,h+w*.82,z],[x,h+w*1.25,z],.07,.07,.02,.02,[.9,.75,.3],6)}
    if(!anbar&&i%3===1)palm(a,x+(side===2?w+1.5:side===3?-w-1.5:w),z+(side===0?-w-1.5:side===1?w+1.5:0),6+hash(i,6)*2.5);
  }
  worldMesh=mesh(a);
}

/* ---------- رسم صحنه ---------- */
function drawPlayer(p,now){
  const h=human(p.team),[x,y,z]=p.pos,root=chain(mT(x,y,z),mRY(p.yaw));
  if(!p.alive){
    const d=chain(root,mT(0,.14,.55),mRX(1.5708),mT(0,-.3,0));
    draw(h.torso,d);draw(h.head,d);
    for(const s of[-.1,.1])draw(h.leg,chain(root,mT(s,.14,.55),mRX(-1.5708+s),mS(1,1,1)));
    return;
  }
  const hip=p.crouch?.6:.885, sw=Math.sin(p.walk*4.2)*(p.walk?.6:0), bob=p.walk?Math.abs(Math.cos(p.walk*4.2))*.035:Math.sin(now/600+p.id)*.006;
  for(const[s,sx]of[[sw,-.105],[-sw,.105]])draw(h.leg,p.crouch?chain(root,mT(sx,hip,0),mRX(sx<0?1.15+s*.3:-.1+s*.3),mS(1,.72,1)):chain(root,mT(sx,hip,0),mRX(s)));
  const body=chain(root,mT(0,hip+bob,0),mRY(sw*.1),mRX(p.crouch?-.22:-.04));
  draw(h.torso,body);
  const pit=clamp(p.pitch||0,-1,1);
  draw(h.head,chain(body,mT(0,.62,0),mRX(pit*.5),mT(0,-.62,0)));
  const arms=chain(body,mT(0,.5,0),mRX(pit));
  draw(h.arms,arms);
  const g=W[p.w]?p.w:'knife';draw(gunMesh(g),chain(arms,mT(.11,-.14,-.26)));
}
let bobT=0, swayX=0, swayY=0, lastYaw=0, lastPit=0;
function render(dt){
  const dpr=Math.min(devicePixelRatio||1,2)*[.55,.75,1][opt.quality];
  const w=Math.round(innerWidth*dpr),h=Math.round(innerHeight*dpr);
  if(cv.width!==w||cv.height!==h){cv.width=w;cv.height=h}
  gl.viewport(0,0,w,h);gl.clearColor(...FOG,1);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
  gl.bindTexture(gl.TEXTURE_2D,atlas);
  const wp=W[me.cur]||{},zoom=scoped?wp.zoom:1,asp=w/h,eye=eyePos(),now=performance.now();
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
    if(moved>.003){p.walk=(p.walk||0)+moved*1.3;p.still=0}else if((p.still=(p.still||0)+dt)>.15)p.walk=0;
    list.push(p);drawPlayer(p,now);
  }
  const items=[];
  if(snap){
    for(const[wid,p]of snap.drops)draw(gunMesh(wid),chain(mT(p[0],.06,p[2]),mRY(p[0]*3),mRZ(1.5708),mS(1.15,1.15,1.15)));
    for(const p of snap.sup){const y=.45+Math.sin(now/300)*.08;draw(supplyMesh(),chain(mT(p[0],y,p[2]),mRY(now/900)));items.push(p)}
    const b=snap.bomb;
    if(b){draw(bombMesh(),mT(b.pos[0],0,b.pos[2]));if(now%600<300)draw(ballMesh,chain(mT(b.pos[0]+.1,.2,b.pos[2]),mS(.03,.03,.03)),1,0)}
    for(const[k,p]of snap.nades)draw(gunMesh(k),chain(mT(...p),mRX(now/90),mRZ(now/130),mS(1.3,1.3,1.3)));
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
  if(me.alive&&!(scoped&&wp.zoom>=3))viewModel(dt,asp);
}
let extra={};
function supplyMesh(){if(!extra.s){const a=[];box(a,-.3,-.18,-.22,.3,.18,.22,7,[.25,.55,.3]);box(a,-.31,-.05,-.23,.31,.05,.23,5,[.15,.2,.15]);box(a,-.04,-.12,-.235,.04,.12,.235,5,[.95,.95,.95]);box(a,-.12,-.04,-.24,.12,.04,.24,5,[.95,.95,.95]);extra.s=mesh(a)}return extra.s}
function bombMesh(){if(!extra.b){const a=[];box(a,-.24,0,-.16,.24,.09,.16,7,[.35,.3,.18]);for(const x of[-.14,0,.14])tube(a,[x,.12,-.15],[x,.12,.15],.05,.05,.05,.05,[.6,.45,.25],10);box(a,-.08,.15,-.07,.08,.19,.07,5,DARK);box(a,-.06,.19,-.05,.03,.195,.01,5,[.3,.9,.4]);tube(a,[-.14,.17,.1],[.14,.18,-.1],.008,.008,.008,.008,[.8,.1,.1],5);extra.b=mesh(a)}return extra.b}
function tracerMesh(){if(!extra.t){const a=[];tube(a,[0,0,0],[0,0,-1],.004,.004,.012,.012,[1.5,1.25,.55],5,false);extra.t=mesh(a)}return extra.t}
function glow(m,al){if(!extra.g){const a=[];sphere(a,[0,0,0],1,1,1,[1.6,.85,.15],8,6);extra.g=mesh(a)}draw(extra.g,m,al,0)}
const flatCache={};function setFlat(k){const q=Math.round(k*20)/20;if(!flatCache[q]){const a=[];sphere(a,[0,0,0],1,1,1,[q,q,q*1.02],12,8);flatCache[q]=mesh(a)}ballMesh=flatCache[q]}
const vmCache={};
function handsMesh(team,kind){
  const k=team+kind;if(vmCache[k])return vmCache[k];
  const a=[],L=LOOK[team];
  // دست راست روی دسته
  tube(a,[.16,-.3,.42],[.02,-.085,.07],.075,.075,.038,.036,L.shirt,10,false,7);sphere(a,[.012,-.06,.022],.033,.05,.042,GLOVE,10,7);
  for(let i=0;i<3;i++)tube(a,[.03,-.04-i*.022,.012],[-.02,-.047-i*.022,-.032],.0105,.0105,.01,.01,GLOVE,6);
  if(kind==='long'){tube(a,[-.3,-.3,.18],[-.05,-.07,-.22],.072,.072,.036,.034,L.shirt,10,false,7);sphere(a,[-.022,-.035,-.255],.038,.032,.058,GLOVE,10,7);
    for(let i=0;i<4;i++)tube(a,[-.028,-.03,-.215-i*.024],[.032,-.012,-.22-i*.024],.0105,.0105,.009,.009,GLOVE,6)}
  else if(kind==='pistol'){tube(a,[-.25,-.3,.3],[-.035,-.09,.05],.07,.07,.036,.034,L.shirt,10,false,7);sphere(a,[-.022,-.075,.012],.032,.045,.04,GLOVE,10,7)}
  return vmCache[k]=mesh(a);
}
function viewModel(dt,asp){
  const moving=Math.hypot(input.mx,input.my)>.2&&me.ground;if(moving)bobT+=dt*9;
  const bx=moving?Math.sin(bobT/2)*.011:0,by=moving?Math.abs(Math.cos(bobT/2))*.011:0;
  swayX+=(clamp((me.yaw-lastYaw)*.35,-.03,.03)-swayX)*Math.min(1,dt*10);swayY+=(clamp((me.pitch-lastPit)*-.3,-.02,.02)-swayY)*Math.min(1,dt*10);lastYaw=me.yaw;lastPit=me.pitch;
  const rl=reloadT>0?Math.sin(Math.min(1,1-reloadT/W[me.cur].rel)*Math.PI):0;
  const knife=me.cur==='knife',nade=isNade(me.cur),cat=(W[me.cur]||{}).cat;
  const sw=knife?kick:0, draw0=clamp(shotCd>0&&!kick?shotCd*2:0,0,.5);
  const x=(scoped?.02:cat==='pistol'?.13:.155)+bx+swayX-sw*.08, y=(scoped?-.12:-.155)-by-rl*.14+swayY-draw0*.2, z=(cat==='pistol'||knife||nade?-.42:-.34)+(knife?-sw*.22:kick*.045);
  const M=chain(mT(x,y,z),mRY(scoped?0:.07+sw*.7),mRX(rl*.55+(knife?-sw*.5:kick*.07)),mRZ(rl*.35+(knife?.35:0)));
  gl.clear(gl.DEPTH_BUFFER_BIT);
  const keep=VP;VP=perspective(1.0,asp);
  // نور دست و تفنگ همراه دوربین است
  draw(gunMesh(me.cur),M);
  draw(handsMesh(me.team,knife||nade?'one':cat==='pistol'?'pistol':'long'),M);
  if(kick>.55&&!knife&&!nade){gl.enable(gl.BLEND);draw(muzzleMesh,chain(M,mT(0,cat==='pistol'?.035:.035,gunMesh(me.cur).muzzle),mRZ(Math.random()*6)),.95,0);gl.disable(gl.BLEND)}
  VP=keep;
}
