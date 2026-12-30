{
const $=id=>document.getElementById(id), cv=$('cv'), ctx=cv.getContext('2d'), TAU=Math.PI*2;
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v)), rnd=(a=1,b=0)=>b+Math.random()*(a-b), lerp=(a,b,t)=>a+(b-a)*t;
const calm=matchMedia('(prefers-reduced-motion:reduce)');
const MAX=1000, KEY='bulls-v1';
const SAMPLE='Rocco,Tess,Big Lou,Marisol,Dutch,Ivy,Bruno,Joanie,Sonny,Pepper,Duke,Lucille'.split(',').join('\n');
// saved: text = the name box, dur = seconds, log = finished rounds
const st={text:SAMPLE,dur:30,log:[],sound:true,vol:.8,drums:true,action:true,above:false};

/* ---------- names ---------- */
function parse(t){
  let a=t.split(/\r?\n/).map(x=>x.replace(/\s+/g,' ').trim()).filter(Boolean);
  if(a.length===1&&/[,;]/.test(a[0]))a=a[0].split(/[,;]/).map(x=>x.trim()).filter(Boolean);
  return a;
}
const names=()=>parse(st.text);
// unbiased random integer below n
function pick(n){const lim=Math.floor(2**32/n)*n,b=new Uint32Array(1);do crypto.getRandomValues(b);while(b[0]>=lim);return b[0]%n}
function shuffle(a){for(let i=a.length-1;i>0;i--){const j=pick(i+1);[a[i],a[j]]=[a[j],a[i]]}return a}

/* ---------- sound: short recordings from bulls-sounds.js, which loads on its own so it never holds up the game ---------- */
let ac,master,clips=null,beatSrc=null,lastTick=99,duelled=false;const gate={},beds={},lastOf={};
const every=(k,ms)=>{const n=performance.now();if(n-(gate[k]||0)<ms)return false;gate[k]=n;return true}; // stops busy moments piling up
const level=()=>st.sound?Math.pow(st.vol,1.5)*1.1:0;
const on=()=>ac&&st.sound&&st.vol>0;
function audio(){
  if(ac){if(ac.state!=='running')ac.resume?.();return}
  try{
    ac=new (window.AudioContext||window.webkitAudioContext)();
    master=ac.createGain();master.gain.value=level();const lim=ac.createDynamicsCompressor();lim.threshold.value=-12;lim.ratio.value=8;lim.attack.value=.003;lim.release.value=.18;const out=ac.createGain();out.gain.value=.78;master.connect(lim).connect(out).connect(ac.destination);
    unpack();
  }catch{ac=null}
}
function unpack(){
  if(clips||!ac||!window.SOUNDS)return;clips={};
  for(const [k,s] of Object.entries(window.SOUNDS))s.data.forEach((d,i)=>{const t=atob(d),b=new Uint8Array(t.length);for(let j=0;j<t.length;j++)b[j]=t.charCodeAt(j);
    ac.decodeAudioData(b.buffer,a=>{const c=a.getChannelData(0);let o=0;while(!s.loop&&o<c.length&&Math.abs(c[o])<.012)o++;(clips[k]??=[])[i]={a,o:o/a.sampleRate,loop:s.loop}},()=>{})}); // o skips the silence mp3 puts first
}
// play one recording, never the same take twice in a row, with a touch of pitch change so repeats don't sound mechanical
function play(k,v=1,at=0,rate=1,vary=.05){
  if(!on())return;const set=clips?.[k]?.filter(Boolean);if(!set?.length)return;let i=Math.random()*set.length|0;if(set.length>1&&i===lastOf[k])i=(i+1)%set.length;lastOf[k]=i;
  const c=set[i],s=ac.createBufferSource(),g=ac.createGain();s.buffer=c.a;s.playbackRate.value=rate*(1+rnd(vary,-vary));g.gain.value=v;s.connect(g).connect(master);s.start(ac.currentTime+at,c.o);
}
function looped(k){const c=clips?.[k]?.[0];if(!c)return null;const s=ac.createBufferSource(),g=ac.createGain();s.buffer=c.a;s.loop=true;s.loopStart=.1;s.loopEnd=.1+c.loop;g.gain.value=0;s.connect(g).connect(master);s.start(0,.1);return{s,g:g.gain}}
function bed(k,v){const b=beds[k]??=looped(k);b?.g.setTargetAtTime(v,ac.currentTime,.15)}
// the beat starts fresh each round and hurries up near the end
function rhythm(run,v,left){
  if(run&&st.drums){beatSrc??=looped('beat');beatSrc?.g.setTargetAtTime(v,ac.currentTime,.05);beatSrc?.s.playbackRate.setTargetAtTime(left<5?1.16:left<10?1.08:1,ac.currentTime,.3)}
  else if(beatSrc){const b=beatSrc;beatSrc=null;b.g.setTargetAtTime(0,ac.currentTime,.12);b.s.stop(ac.currentTime+1)}
}
document.addEventListener('visibilitychange',()=>{if(ac)document.hidden?ac.suspend():ac.resume()});
const whoosh=(v=.2)=>{if(every('whoosh',90))play('whoosh',v*1.3)};
const paper=(v=.4,at=0)=>{if(every('paper',60))play('paper',v,at)};
const bonk=()=>{play('snip',.75);play('bonk',.35,.03);if(every('boing',500))play('boing',.4,.05);paper(.55,.02)};
const yelp=(v=.3)=>{if(every('yelp',1600))play('yelp',v,.05,1,.12)};
const snort=(v=.5)=>{if(every('snort',900))play('snort',v)};
const horn=()=>{play('moo',.6,0,1,.03);drum(0,.6)};
const cheer=(len,v)=>play('cheer',v*1.6);
function fanfare(){play('ole',.8);play('cheer',.7,.4);play('clap',.55,.9)}
const drum=(at=0,v=.8)=>play('thud',v,at);
const tick=n=>play('tick',.55,0,n===1?1.25:1,0);
const farewell=()=>play('away',.45),welcome=()=>play('chime',.4,0,1,0);
function music(){
  if(!ac)return;unpack();const run=mode==='hunt'&&!paused,n=alive.length,left=T-elp,k=Math.ceil(left);
  bed('crowd',paused?0:run?.22:.12);bed('hooves',paused?0:.5*clamp(speed/600,0,1));rhythm(run,.5,left);if(!run)return;
  if(Math.random()<.004&&every('huff',4000))snort(.3);
  if(rate===1&&k<=3&&k>0&&k!==lastTick&&T>6){lastTick=k;tick(k)}
  if(n===2&&F.length>2&&!duelled){duelled=true;play('ole',.5)}
}

/* ---------- rendering. Quality q: 2 high, 1 medium (phones), 0 basic ---------- */
const phone=matchMedia('(pointer:coarse)').matches;
// tiling procedural noise
function noise2(per,seed){const g=new Float32Array(per*per);let s=seed*7919+17;for(let i=0;i<g.length;i++){s=(s*16807)%2147483647;g[i]=s/2147483647}
  return(u,v)=>{const x=u*per,y=v*per,i=Math.floor(x),j=Math.floor(y),f=x-i,h=y-j,a=f*f*(3-2*f),b=h*h*(3-2*h),m=n=>((n%per)+per)%per,p=(q,r)=>g[m(r)*per+m(q)];return lerp(lerp(p(i,j),p(i+1,j),a),lerp(p(i,j+1),p(i+1,j+1),a),b)}}
function fbm2(per,oct,seed){const n=[...Array(oct)].map((_,i)=>noise2(per<<i,seed+i));return(u,v)=>{let s=0,a=.5,t=0;for(const f of n){s+=a*f(u,v);t+=a;a*=.5}return s/t}}
function cells(per,seed){const a=noise2(per,seed),b=noise2(per,seed+5);return(u,v)=>{const x=u*per,y=v*per,i=Math.floor(x),j=Math.floor(y);let d1=9,d2=9;for(let q=-1;q<2;q++)for(let r=-1;r<2;r++){const m=(i+q+.001)/per,n=(j+r+.001)/per,dx=i+q+a(m,n)-x,dy=j+r+b(m,n)-y,d=Math.hypot(dx,dy);if(d<d1){d2=d1;d1=d}else if(d<d2)d2=d}return d2-d1}}
// paper grain: fine fibres plus the faint dents of a sheet that has been handled. Slope in RG, shade in A.
function paperMap(n){
  const f1=fbm2(4,4,3),f2=fbm2(48,2,11),c=cells(5,5),H=new Float32Array(n*n);
  for(let y=0;y<n;y++)for(let x=0;x<n;x++){const u=x/n,v=y/n;H[y*n+x]=f2(u,v)*.42+f1(u,v)*.38+Math.min(1,c(u,v)*2.2)*.2}
  const at=(x,y)=>H[((y+n)%n)*n+(x+n)%n],d=new Uint8Array(n*n*4),k=3*n/256;
  for(let y=0;y<n;y++)for(let x=0;x<n;x++){const i=(y*n+x)*4,a=(at(x-1,y)-at(x+1,y))*k,b=(at(x,y-1)-at(x,y+1))*k,l=1/Math.hypot(a,b,1);d[i]=(a*l*.5+.5)*255;d[i+1]=(b*l*.5+.5)*255;d[i+2]=255;d[i+3]=clamp(at(x,y),0,1)*255}
  const t=new THREE.DataTexture(d,n,n);t.wrapS=t.wrapT=THREE.RepeatWrapping;t.minFilter=THREE.LinearMipmapLinearFilter;t.magFilter=THREE.LinearFilter;t.generateMipmaps=true;t.anisotropy=4;t.needsUpdate=true;return t;
}
// Coloured paper: grain on every face and a soft pencil line along each fold
function paperMat(map,{size=190,grain=.5,crease=.3,...o}={}){
  const m=new THREE.MeshLambertMaterial({vertexColors:true,side:THREE.DoubleSide,...o});
  m.onBeforeCompile=s=>{
    Object.assign(s.uniforms,{uS:{value:map},uK:{value:1/size},uG:{value:grain},uC:{value:crease}});
    s.vertexShader='attribute vec3 ed;varying vec3 vE,vOP,vON;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nvE=ed;vOP=position;vON=normal;');
    s.fragmentShader='uniform sampler2D uS;uniform float uK,uG,uC;varying vec3 vE,vOP,vON;\n'+s.fragmentShader
      .replace('#include <color_fragment>',`#include <color_fragment>
      vec3 bw=abs(vON);vec2 pu=bw.x>max(bw.y,bw.z)?vOP.zy:bw.y>bw.z?vOP.xz:vOP.xy;vec4 pg=texture2D(uS,pu*uK),pw=texture2D(uS,pu*uK*.27);
      float fe=min(vE.x,min(vE.y,vE.z)),fw=max(fwidth(fe),.001),ln=(1.-smoothstep(.35,.35+max(fw*1.4,.6),fe))*clamp(1.5/fw,0.,1.);
      diffuseColor.rgb*=(.8+.3*pg.a+.18*pw.a)*mix(.9,1.,smoothstep(0.,9.,fe));diffuseColor.rgb*=1.-ln*uC;`)
      .replace('#include <normal_fragment_maps>','normal=normalize(normal+vec3(pg.rg-.5,0.)*uG);')};
  m.customProgramCacheKey=()=>'paper';return m;
}
// Painted cut-outs: the picture comes from a sheet drawn at start-up, with the same paper grain on top. Windows and lanterns glow through the second sheet.
function cardMat(grain,map,glow,o={}){
  const m=new THREE.MeshLambertMaterial({map,vertexColors:true,side:THREE.DoubleSide,alphaTest:.5,...(glow?{emissive:'#ffc25a',emissiveMap:glow,emissiveIntensity:0}:{}),...o});
  m.onBeforeCompile=s=>{s.uniforms.uS={value:grain};s.vertexShader='varying vec3 vOP;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nvOP=position;');
    s.fragmentShader='uniform sampler2D uS;varying vec3 vOP;\n'+s.fragmentShader.replace('#include <color_fragment>','#include <color_fragment>\nvec2 pu=vOP.xy+vOP.z*vec2(.7,.6);diffuseColor.rgb*=.8+.26*texture2D(uS,pu/170.).a+.2*texture2D(uS,pu/610.).a;')};
  m.customProgramCacheKey=()=>'card'+!!glow;return m;
}
// contact-hardening soft shadows: sharp where feet touch the table, blurrier further away
const REACH=2400; // depth covered by the sun's shadow camera
function softShadows(q){
  const C=THREE.ShaderChunk,k='shadowmap_pars_fragment';C._sm??=C[k];const a='#if defined( SHADOWMAP_TYPE_PCF )',b='#elif defined( SHADOWMAP_TYPE_PCF_SOFT )',i=C._sm.indexOf(a),j=C._sm.indexOf(b,i),n=q>1?16:9,m=q>1?10:6;
  if(i<0||j<0)return;
  C[k]=C._sm.slice(0,i)+a+`
    vec2 px1=1./shadowMapSize;float an=6.2831853*fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715)))),bz=0.,bn=0.;
    for(int i=0;i<${m};i++){float g=float(i)*2.39996+an;float z=unpackRGBAToDepth(texture2D(shadowMap,shadowCoord.xy+vec2(cos(g),sin(g))*sqrt((float(i)+.5)/${m}.)*shadowRadius*px1));if(z<shadowCoord.z){bz+=z;bn+=1.;}}
    if(bn>.5){float zr=shadowCoord.z*${REACH}.,zb=bz/bn*${REACH}.,w=clamp((zr-zb)*.085*shadowRadius/20.,1.1,shadowRadius);shadow=0.;
      for(int i=0;i<${n};i++){float g=float(i)*2.39996+an;shadow+=texture2DCompare(shadowMap,shadowCoord.xy+vec2(cos(g),sin(g))*sqrt((float(i)+.5)/${n}.)*w*px1,shadowCoord.z);}
      shadow/=${n}.;}
  `+C._sm.slice(j);
}
/* ---------- the street. The bull stays at z=0 and the paper world slides past; x is across the street, runners are ahead at -z ---------- */
const COL=['#e2453c','#2f74e0','#f2b90f','#1fa564','#8f4cc4','#f07f22','#14aeb8','#ee6fa4','#8bc53f','#a9714a'];
const SKIN=['#ffdcbf','#f7c69d','#dda272','#b87b50','#8a5737'],HAIR=['#2b1c18','#5a3420','#a8642c','#e0b04c','#8d8a88'];
const SUN=[.52,.6,.6].map((v,i,a)=>v/Math.hypot(...a)),ROAD=285,WALL=360,PITCH=370,RIVER=700;
let W=800,H=600,D=1,G=null; // G holds everything three.js; stays null if 3D can't start
const V=(x,y,z)=>new THREE.Vector3(x,y,z),step=(a,b,x)=>{const t=clamp((x-a)/(b-a),0,1);return t*t*(3-2*t)};
const fract=v=>v-Math.floor(v),hash=(a,b=0)=>fract(Math.sin(a*127.1+b*311.7)*43758.5453);
// the round starts on a golden afternoon and ends on a blue night. [ground, haze, top of the sky, sun, sun strength, fill, fill strength, lamps]
const DAY=[[0,'#c6bd66','#ecdca0','#8cc4bd','#fff0cc',3.7,'#f7f0da',2.5,.12],[.4,'#d58f6c','#f0ab7c','#d9776a','#ffcb96',3.5,'#ffdfc4',2.3,.6],[.7,'#a35d88','#98548e','#51357e','#ffab98',2.7,'#d6b4ea',2.4,1.15],[1,'#3157bb','#2448a8','#0f1e5a','#a9c2ff',1.7,'#93acff',2.5,1.7]];
function daylight(p){
  const D0=G.day??=DAY.map(r=>r.map(v=>typeof v==='string'?new THREE.Color(v):v));let i=0;while(i<2&&p>D0[i+1][0])i++;const a=D0[i],b=D0[i+1],k=clamp((p-a[0])/(b[0]-a[0]),0,1),L=G.light,c=(o,j)=>o.lerpColors(a[j],b[j],k),n=j=>lerp(a[j],b[j],k),E=G.env,glow=n(8);
  c(E.ground.color,1);c(G.S.fog.color,2);c(G.sky.cA.value,2);c(G.sky.cB.value,3);G.sky.night.value=step(.6,1,p);c(L.key.color,4);L.key.intensity=n(5);c(L.hemi.color,6);c(L.hemi.groundColor,1);L.hemi.intensity=n(7);
  E.card.emissiveIntensity=glow;E.far.emissiveIntensity=.25+glow*.5;L.lamp.intensity=glow*1.25;E.poolMat.opacity=clamp(glow*.42,0,.6);E.path.color.set('#ffffff').lerp(G.S.fog.color,.22+.2*p);E.river.color.set('#ffffff').lerp(G.S.fog.color,.25);
  E.sun.position.y=lerp(2300,-900,step(0,.62,p));E.moon.position.y=lerp(-900,2350,step(.55,1,p));
}
function skyDome(map){const u=G.sky={tS:{value:map},cA:{value:new THREE.Color()},cB:{value:new THREE.Color()},night:{value:0}},m=new THREE.Mesh(new THREE.SphereGeometry(12500,48,32),new THREE.ShaderMaterial({side:THREE.BackSide,depthWrite:false,uniforms:u,vertexShader:'varying vec3 d;void main(){d=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
  fragmentShader:`varying vec3 d;uniform sampler2D tS;uniform vec3 cA,cB;uniform float night;void main(){vec3 n=normalize(d);float a=atan(n.x,-n.z),h=n.y;vec3 c=cA;
    for(int i=0;i<4;i++){float f=float(i),y=.06+f*.11+.02*sin(a*(6.+f*2.)+f*2.1)+.008*sin(a*(21.-f*3.)+f)+.004*texture2D(tS,vec2(a*3.,f*.3)).a,k=h-y;vec3 b=mix(cA,cB,(f+1.)/4.);
      c*=1.-.22*smoothstep(-.035,0.,k)*step(k,0.);c=mix(c,mix(mix(b,vec3(1.),.45),b,smoothstep(.004,.007,k)),step(0.,k));}
    vec2 g=vec2(a*34.,h*34.),ce=floor(g);float r=fract(sin(dot(ce,vec2(127.1,311.7)))*43758.5);vec2 q=fract(g)-.5-(vec2(fract(r*17.),fract(r*37.))-.5)*.6;
    c+=vec3(1.,.86,.55)*night*step(.72,r)*(1.-smoothstep(.05,.09,length(q)))*1.1;
    c*=.8+.24*texture2D(tS,vec2(a*2.2,h*2.2)).a+.2*texture2D(tS,vec2(a*.6,h*.6)).a;gl_FragColor=vec4(c,1.);
    #include <colorspace_fragment>
  }`}));m.renderOrder=-9;m.frustumCulled=false;return m}
// lens and film: glow, motion blur, tone mapping, colour grade, vignette and grain
function cinePost(q){
  const T=THREE,half=T.HalfFloatType,mk=o=>new T.WebGLRenderTarget(4,4,o),rt=mk({type:half,samples:4,depthTexture:new T.DepthTexture(4,4)}),b1=mk({type:half,depthBuffer:false}),b2=mk({type:half,depthBuffer:false}),vs='varying vec2 q;void main(){q=uv;gl_Position=vec4(position.xy,0.,1.);}',taps=q>1?12:7;
  const u={tD:{value:rt.texture},tB:{value:b1.texture},inv:{value:new T.Matrix4()},prev:{value:new T.Matrix4()},eye:{value:V(0,0,0)},foc:{value:900},mb:{value:0},time:{value:0},blur:{value:0},tZ:{value:rt.depthTexture},px:{value:new T.Vector2(.001,.001)}};
  const frag=`varying vec2 q;uniform sampler2D tD,tB,tZ;uniform vec2 px;uniform mat4 inv,prev;uniform vec3 eye;uniform float foc,mb,time,blur;
    float coc(vec2 p){float z=texture2D(tZ,p).r*2.-1.,d=2.*12.*16000./(16012.-z*15988.);return clamp((d-foc*1.45)/(foc*2.2),0.,1.);}
    vec3 aces(vec3 v){v=mat3(.59719,.076,.0284,.35458,.90834,.13383,.04823,.01566,.83777)*v;vec3 a=v*(v+.0245786)-.000090537,b=v*(.983729*v+.432951)+.238081;return clamp(mat3(1.60475,-.10208,-.00327,-.53108,1.10813,-.07276,-.07367,-.00605,1.07602)*(a/b),0.,1.);}
    vec3 grade(vec3 x){float l=dot(x,vec3(.2126,.7152,.0722));x=mix(vec3(l),x,1.2);x=mix(x,x*x*(3.-2.*x),.24);x+=mix(vec3(-.006,.004,.018),vec3(.016,.006,-.014),smoothstep(.05,.7,l))*(1.-l);return max(x,0.);}
    void main(){vec4 wp=inv*vec4(q*2.-1.,1.,1.),pp=prev*vec4(eye+normalize(wp.xyz/wp.w-eye)*foc,1.);vec2 vel=(q-(pp.xy/pp.w*.5+.5))*mb;float vl=length(vel);vel*=min(1.,.06/max(vl,1e-5));
      float jt=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))));vec3 col=vec3(0.);
      if(vl>.0008||blur>.012){for(int i=0;i<${taps};i++){float t=(float(i)+jt)/${taps}.;col+=min(texture2D(tD,q+vel*(t-.5)+(.5-q)*blur*.22*t).rgb,vec3(10.));}col/=${taps}.;}else col=texture2D(tD,q).rgb;
      float cz=coc(q);if(cz>.02){vec3 s=col;float w=1.;for(int i=0;i<${q>1?26:14};i++){float g=float(i)*2.39996+jt*6.28;vec2 o=q+vec2(cos(g),sin(g))*sqrt((float(i)+.5)/${q>1?26:14}.)*px*15.*cz;float k=coc(o)>.02?1.:0.;s+=min(texture2D(tD,o).rgb,vec3(5.))*k;w+=k;}col=s/w;}
      vec2 ca=(q-.5)*dot(q-.5,q-.5)*.007;col.r=mix(col.r,texture2D(tD,q+ca).r,.6);col.b=mix(col.b,texture2D(tD,q-ca).b,.6);
      col+=texture2D(tB,q).rgb*.32;vec2 vg=(q-.5)*vec2(1.,.9);col*=1.-.5*dot(vg,vg);col=grade(aces(col*1.17));
      col+=(fract(sin(dot(q*vec2(913.7,717.3)+fract(time)*71.,vec2(12.9898,78.233)))*43758.5453)-.5)*.009;gl_FragColor=vec4(max(col,0.),1.);
      #include <colorspace_fragment>
    }`;
  const pass=(f,un)=>{const s=new T.Scene(),m=new T.Mesh(new T.PlaneGeometry(2,2),new T.ShaderMaterial({uniforms:un,vertexShader:vs,fragmentShader:f,depthTest:false,depthWrite:false}));m.frustumCulled=false;s.add(m);return s},cam=new T.Camera();
  const uB={t:{value:rt.texture},d:{value:new T.Vector2()}},uG={t:{value:null},d:{value:new T.Vector2()}};
  const bright=pass('varying vec2 q;uniform sampler2D t;uniform vec2 d;void main(){vec3 s=vec3(0.);for(int i=0;i<4;i++){vec2 o=vec2(i<2?-1.:1.,(i==0||i==2)?-1.:1.)*d;vec3 c=min(texture2D(t,q+o).rgb,vec3(8.));float l=max(c.r,max(c.g,c.b));s+=c*smoothstep(1.5,3.4,l);}gl_FragColor=vec4(s*.25,1.);}',uB);
  const gauss=pass('varying vec2 q;uniform sampler2D t;uniform vec2 d;void main(){vec3 s=texture2D(t,q).rgb*.227;s+=(texture2D(t,q+d*1.385).rgb+texture2D(t,q-d*1.385).rgb)*.316;s+=(texture2D(t,q+d*3.231).rgb+texture2D(t,q-d*3.231).rgb)*.0703;gl_FragColor=vec4(s,1.);}',uG);
  return{rt,u,sc:pass(frag,u),cam,scenes:[bright,gauss],
    size(w,h){rt.setSize(w,h);u.px.value.set(h/760/w,h/760/h);const k=q>1?4:5,a=Math.max(8,w/k|0),b=Math.max(8,h/k|0);b1.setSize(a,b);b2.setSize(a,b);uB.d.value.set(1.2/w,1.2/h);this.a=a;this.b=b},
    glow(R){R.setRenderTarget(b1);R.render(bright,cam);for(let i=0;i<(q>1?3:2);i++){const s=1+i*1.6;uG.t.value=b1.texture;uG.d.value.set(s/this.a,0);R.setRenderTarget(b2);R.render(gauss,cam);uG.t.value=b2.texture;uG.d.value.set(0,s/this.b);R.setRenderTarget(b1);R.render(gauss,cam)}}};
}
/* ---------- folding paper ---------- */
// Join sheets [colour, corner, corner, corner…] into one mesh. Each face knows how far it is from its own edges, which is where the creases are drawn.
function fold(sheets){
  const pos=[],nor=[],col=[],ed=[],c=new THREE.Color(),sub=(a,b)=>[a[0]-b[0],a[1]-b[1],a[2]-b[2]],len=v=>Math.hypot(...v)||1e-6;
  for(const [k,...p] of sheets){c.set(k);for(let i=1;i<p.length-1;i++){
    const t=[p[0],p[i],p[i+1]],u=sub(t[1],t[0]),v=sub(t[2],t[0]),n=[u[1]*v[2]-u[2]*v[1],u[2]*v[0]-u[0]*v[2],u[0]*v[1]-u[1]*v[0]],A=len(n);if(A<1e-3)continue;
    const real=[true,i===p.length-2,i===1],hi=[A/len(sub(t[2],t[1])),A/len(v),A/len(u)];
    t.forEach((q,j)=>{pos.push(...q);nor.push(n[0]/A,n[1]/A,n[2]/A);col.push(c.r,c.g,c.b);for(let e=0;e<3;e++)ed.push(!real[e]?999:(e===j?hi[e]:0))})}}
  const sum={},key=i=>[0,1,2].map(e=>Math.round(pos[i+e]*4)).join(),sn=[];for(let i=0;i<pos.length;i+=3){const q=sum[key(i)]??=[0,0,0];for(let e=0;e<3;e++)q[e]+=nor[i+e]}for(let i=0;i<pos.length;i+=3){const q=sum[key(i)],l=len(q);sn.push(q[0]/l,q[1]/l,q[2]/l)}
  const g=new THREE.BufferGeometry();for(const [n,a] of[['position',pos],['normal',nor],['color',col],['ed',ed],['sn',sn]])g.setAttribute(n,new THREE.Float32BufferAttribute(a,3));return g;
}
const move=(s,x=0,y=0,z=0,k=1)=>s.map(([c,...p])=>[c,...p.map(q=>[q[0]*k+x,q[1]*k+y,q[2]*k+z])]),mirror=s=>s.map(([c,...p])=>[c,...p.map(q=>[-q[0],q[1],q[2]]).reverse()]);
// skin a stack of rings, creasing every panel corner to corner
function loft(c,R,caps=true){
  const o=[],n=R[0].length,k=(i,j)=>typeof c==='function'?c(i,j):c,mid=q=>q.reduce((a,p)=>[a[0]+p[0]/n,a[1]+p[1]/n,a[2]+p[2]/n],[0,0,0]),M=R.map(mid);
  for(let i=0;i<R.length-1;i++)for(let j=0;j<n;j++){const h=(j+1)%n,m=M[i].map((v,a)=>(v+M[i+1][a])/2);o.push(outward([k(i,j),R[i][j],R[i][h],R[i+1][h],R[i+1][j]],m))}
  if(caps)o.push(outward([k(0,0),...R[0]],M[1]),outward([k(R.length-2,0),...R.at(-1)],M.at(-2)));return o;
}
// turn a sheet over if it faces the middle of its shape
function outward(s,m){const [,a,b,c]=s,d=s.at(-1),u=[c[0]-a[0],c[1]-a[1],c[2]-a[2]],v=[d[0]-b[0],d[1]-b[1],d[2]-b[2]],w=s.length===4?[b[0]-a[0],b[1]-a[1],b[2]-a[2]]:u,z=s.length===4?u:v,n=[w[1]*z[2]-w[2]*z[1],w[2]*z[0]-w[0]*z[2],w[0]*z[1]-w[1]*z[0]];
  return n[0]*(a[0]+c[0]-2*m[0])+n[1]*(a[1]+c[1]-2*m[1])+n[2]*(a[2]+c[2]-2*m[2])<0?[s[0],...s.slice(1).reverse()]:s}
const ring=(y,rx,rz=rx,n=6,x=0,z=0,turn=.5)=>[...Array(n)].map((_,i)=>{const a=-(i+turn)/n*TAU;return[x+Math.sin(a)*rx,y,z+Math.cos(a)*rz]}); // level ring, for things that stand up
const hoop=(z,rx,ry=rx,n=8,y=0,x=0)=>[...Array(n)].map((_,i)=>{const a=(i+.5)/n*TAU;return[x+Math.sin(a)*rx,y+Math.cos(a)*ry,z]}); // upright ring, for things that point ahead
// a folded tube through [x,y,z,radius] points
function tube(c,P,n=5){
  const R=P.map((p,i)=>{const a=P[Math.max(0,i-1)],b=P[Math.min(P.length-1,i+1)],d=V(b[0]-a[0],b[1]-a[1],b[2]-a[2]).normalize(),u=V(0,0,1).addScaledVector(d,-d.z);if(u.lengthSq()<.05)u.set(0,1,0).addScaledVector(d,-d.y);u.normalize();const w=V(0,0,0).crossVectors(d,u);
    return[...Array(n)].map((_,j)=>{const t=(j+.5)/n*TAU,s=Math.sin(t)*p[3],q=Math.cos(t)*p[3];return[p[0]+u.x*s+w.x*q,p[1]+u.y*s+w.y*q,p[2]+u.z*s+w.z*q]})});return loft(c,R);
}
const card=(c,x,y,w,h,z)=>[c,[x-w/2,y,z],[x+w/2,y,z],[x+w/2,y+h,z],[x-w/2,y+h,z]]; // one flat sheet facing the street, y is its foot
const crate=(c,x,y,z,w,h,d)=>{const a=x-w/2,b=x+w/2,e=y-h/2,f=y+h/2,g=z-d/2,k=z+d/2;return[[c,[a,e,k],[b,e,k],[b,f,k],[a,f,k]],[c,[b,e,g],[a,e,g],[a,f,g],[b,f,g]],[c,[b,e,k],[b,e,g],[b,f,g],[b,f,k]],[c,[a,e,g],[a,e,k],[a,f,k],[a,f,g]],[c,[a,f,k],[b,f,k],[b,f,g],[a,f,g]],[c,[a,e,g],[b,e,g],[b,e,k],[a,e,k]]]};
const disc=(c,x,y,z,r,n=8,s=1)=>[c,...[...Array(n)].map((_,i)=>{const a=(i+.5)/n*TAU;return[x+Math.cos(a)*r,y+Math.sin(a)*r*s,z]})];
// A shape shared by many characters, drawn in one go
const inkMat=w=>{const m=new THREE.MeshBasicMaterial({color:'#2b1b22',side:THREE.BackSide});m.onBeforeCompile=s=>{s.vertexShader='attribute vec3 sn;\n'+s.vertexShader.replace('#include <begin_vertex>',`#include <begin_vertex>\ntransformed+=sn*${w.toFixed(2)};`)};m.customProgramCacheKey=()=>'ink'+w;return m};
function part(scene,geo,mat,cap,shadow=true,ink=0){
  const m=new THREE.InstancedMesh(geo,mat,cap);m.frustumCulled=false;m.castShadow=shadow;m.receiveShadow=true;m.count=0;m.instanceColor=new THREE.InstancedBufferAttribute(new Float32Array(cap*3).fill(1),3);scene.add(m);let i=0,o=null;if(ink){o=new THREE.InstancedMesh(geo,G0.ink??=inkMat(ink),1);o.instanceMatrix=m.instanceMatrix;o.frustumCulled=false;scene.add(o)}
  return{add(mx,c){if(i>=cap)return;m.setMatrixAt(i,mx);if(c)m.setColorAt(i,c);else m.instanceColor.array.fill(1,i*3,i*3+3);i++},
    flush(){m.count=i;m.visible=i>0;if(o){o.count=i;o.visible=i>0&&(F.length<=90||alive.length<=90)}for(const [a,n] of[[m.instanceMatrix,16],[m.instanceColor,3]]){a.clearUpdateRanges();a.addUpdateRange(0,i*n);a.needsUpdate=true}i=0}};
}
function paintTex(w,h,fn){const c=document.createElement('canvas');c.width=w;c.height=h;fn(c.getContext('2d'));const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;t.anisotropy=8;return t}
/* ---------- runners: flat paper puppets about 170 tall, facing +z, every piece hangs from its own joint ---------- */
const INKY='#2a1a16';
function runnerParts(S,mat,card,cell,cap){
  // each piece is a flat card; -z layers are what you see from behind
  const flatOf=(...L)=>pasted(cell,L.map(([n,z])=>{const [a,b,c,d]=PIECES[n];return[n,[a,c,z],[b,c,z],[b,d,z],[a,d,z]]})),C=(n,...L)=>part(S,flatOf(...L),card,n),P=(s,n=cap)=>part(S,fold(s),mat,n,true,1.15),W='#ffffff';
  return{torso:C(cap,['torso',.7],['torso',-.7]),trim:C(cap,['trimF',1.9],['trimB',-1.9]),head:C(cap,['head',.7],['head',-.7]),fringe:C(cap,['fringe',2.1]),hair:[0,1,2].map(i=>C(cap,['cut'+i,-1.5])),hat:C(cap,['hat',2.7],['hat',-2.2]),crown:C(1,['crown',2.7],['crown',-2.2]),scared:C(cap,['scared',1.4]),happy:C(1,['happy',1.4]),
    thigh:C(cap*2,['thigh',0]),shin:C(cap*2,['shin',0]),upper:C(cap*2,['upper',0]),fore:C(cap*2,['fore',0]),
    plane:P([[W,[0,2,52],[-40,8,-38],[-6,5,-42]],[W,[0,2,52],[-6,5,-42],[0,-16,-40]],[W,[0,2,52],[0,-16,-40],[6,5,-42]],[W,[0,2,52],[6,5,-42],[40,8,-38]]],220),
    ball:part(S,(()=>{const g=new THREE.IcosahedronGeometry(1,2),p=g.attributes.position,o=[];for(let i=0;i<p.count;i+=3)o.push([W,...[0,1,2].map(j=>{const v=[p.getX(i+j),p.getY(i+j),p.getZ(i+j)],h=hash(Math.round(v[0]*90)+Math.round(v[1]*70)*3,Math.round(v[2]*80));return v.map(q=>q*31*(.62+.6*h))})]);return fold(o)})(),mat,220)};
}
/* ---------- the paint box: every tree, house front and spectator is drawn here once, in ink and watercolour, then cut out ---------- */
const INK='#2b1b22';
// the paper pieces of a runner: [left, right, bottom, top], measured from the joint each one hangs on
const PIECES={torso:[-26,26,-12,59],trimF:[-28,28,-16,60],trimB:[-28,28,-16,60],head:[-27,27,-5,42],scared:[-20,20,-3,36],happy:[-20,20,-3,36],fringe:[-25,25,14,44],cut0:[-25,25,2,44],cut1:[-25,25,-22,44],cut2:[-30,30,-7,44],hat:[-44,44,25,66],crown:[-30,30,26,66],thigh:[-13,13,-43,6],shin:[-13,13,-47,6],upper:[-12,12,-29,6],fore:[-9,13,-42,5]};
function paintSheet(q){
  const A=2048,K=q>1?1:.75,mk=()=>{const c=document.createElement('canvas');c.width=c.height=A*K;const x=c.getContext('2d');x.scale(K,K);x.lineJoin=x.lineCap='round';return x},x=mk(),g=mk();g.fillStyle='#000';g.fillRect(0,0,A,A);
  let cx=4,cy=4,row=0,sd=1;const cell={},R=(a=1,b=0)=>b+hash(sd++,7.3)*(a-b);
  const trace=(c,P,soft)=>{c.beginPath();const n=P.length;if(soft){const m=(i,j)=>[(P[i][0]+P[j][0])/2,(P[i][1]+P[j][1])/2];c.moveTo(...m(n-1,0));for(let i=0;i<n;i++)c.quadraticCurveTo(...P[i],...m(i,(i+1)%n))}else P.forEach((p,i)=>c[i?'lineTo':'moveTo'](...p));c.closePath()};
  // ink outline outside, a paler cut edge inside it, uneven colour in the middle
  const cut=(P,fill,{soft=false,edge=null,ew=9,lw=3.4,wash=.13}={})=>{x.save();trace(x,P,soft);x.fillStyle=fill;x.fill();x.save();x.clip();const X=P.map(p=>p[0]),Y=P.map(p=>p[1]),a=Math.min(...X),b=Math.max(...X),c=Math.min(...Y),d=Math.max(...Y);
    for(let i=0;i<16;i++){x.globalAlpha=wash*R(1,.4);x.fillStyle=i&1?'#fff':'#20102a';x.beginPath();x.ellipse(R(b,a),R(d,c),R(.4,.1)*(b-a),R(.35,.08)*(d-c),R(3),0,TAU);x.fill()}x.globalAlpha=1;
    if(edge){x.strokeStyle=edge;x.lineWidth=ew*2;trace(x,P,soft);x.stroke()}x.restore();if(lw){x.strokeStyle=INK;x.lineWidth=lw;trace(x,P,soft);x.stroke()}x.restore()};
  const lit=(P,soft)=>{g.save();g.fillStyle='#fff';trace(g,P,soft);g.fill();g.restore()},rect=(a,b,w,h,j=1.5)=>[[a+R(j,-j),b+R(j,-j)],[a+w+R(j,-j),b+R(j,-j)],[a+w+R(j,-j),b+h+R(j,-j)],[a+R(j,-j),b+h+R(j,-j)]],oval=(a,b,r,s=r,n=12)=>[...Array(n)].map((_,i)=>[a+Math.cos(i/n*TAU)*r,b+Math.sin(i/n*TAU)*s]),line=(P,c,w)=>{x.strokeStyle=c;x.lineWidth=w;x.beginPath();P.forEach((p,i)=>x[i?'lineTo':'moveTo'](...p));x.stroke()};
  const add=(name,w,h,draw)=>{if(cx+w+8>A){cx=4;cy+=row+8;row=0}for(const c of[x,g]){c.save();c.translate(cx,cy);c.beginPath();c.rect(0,0,w,h);c.clip()}draw(w,h);for(const c of[x,g])c.restore();cell[name]=[cx/A,1-(cy+h)/A,(cx+w)/A,1-cy/A,w,h];cx+=w+8;row=Math.max(row,h)};
  const windowAt=(a,b,w,h,frame)=>{cut(rect(a-6,b-6,w+12,h+12),frame,{lw:3});cut(rect(a,b,w,h),'#ffe08a',{lw:2,wash:.08});lit(rect(a,b,w,h));for(const c of[x,g]){c.strokeStyle=c===g?'#000':INK;c.lineWidth=3.4;c.beginPath();c.moveTo(a+w/2,b);c.lineTo(a+w/2,b+h);c.moveTo(a,b+h*.45);c.lineTo(a+w,b+h*.45);c.stroke()}};
  // house fronts
  const front=(wall,frame,door,o={})=>(w,h)=>{cut(rect(4,4,w-8,h-6,0),wall,{edge:'#ffffff30',ew:5,lw:5});for(let i=0;i<9;i++){const a=R(w-40,14),b=R(h*.7,16);line([[a,b],[a+R(26,12),b+R(2,-2)]],'#2b1b2230',2.5)}
    cut(rect(4,h-50,w-8,46,0),o.base||'#7a4634',{lw:3.5});for(let i=1;i<9;i++)line([[4+i*(w-8)/9,h-48],[4+i*(w-8)/9+R(2,-2),h-6]],'#2b1b2290',2.4);
    if(o.beams){for(const a of[8,w/2-6,w-20])cut(rect(a,6,12,h-54),frame,{lw:2.5});cut(rect(6,h*.44,w-12,11),frame,{lw:2.5})}
    const n=o.n||3,ww=o.ww||44;for(let i=0;i<n;i++){const a=w*(i+.5)/n-ww/2;windowAt(a,24,ww,h*.26,frame);cut(rect(a-9,30+h*.26,ww+18,9),'#4f7d42',{lw:2.2});for(let k=0;k<5;k++)cut(oval(a+k*(ww+6)/4-3,29+h*.26+R(3,-3),5.4,5.4,7),['#e2453c','#ffd23c','#ee6fa4'][(k+i)%3],{lw:1.5})}
    const dx=w*(o.dx||.5),dw=58,top=h*.56,arch=(m,t)=>[[dx-dw/2-m,h-4],[dx-dw/2-m,top+26],...[...Array(7)].map((_,i)=>[dx-Math.cos(i/6*Math.PI)*(dw/2+m),top+26-Math.sin(i/6*Math.PI)*(30+m)]),[dx+dw/2+m,top+26],[dx+dw/2+m,h-4]];cut(arch(8),'#f3dfb6',{lw:3});cut(arch(0),door,{lw:3});line([[dx,top+2],[dx,h-6]],INK,2.6);cut(oval(dx+10,h*.8,3.6),'#ffcf3a',{lw:1.5});
    for(const e of[-1,1]){const a=dx+e*w*.3;if(a>36&&a<w-36)windowAt(a-22,h*.6,44,h*.17,frame)}
    if(o.awn){for(let i=0;i<8;i++){const a=w*.06+i*w*.11;cut([[a,h*.47],[a+w*.11,h*.47],[a+w*.11+3,h*.565],[a+w*.055,h*.6],[a-3,h*.565]],i&1?'#fff2d8':o.awn,{lw:2.6})}}
    if(o.sign){cut(rect(w/2-52,h*.37,104,28),'#b3392c',{edge:'#ffcf6a',ew:3,lw:3});for(let k=0;k<5;k++)cut(oval(w/2-34+k*17,h*.37+14,4.6),'#ffcf6a',{lw:0});}};
  add('f0',300,300,front('#d9503f','#8c2b26','#6b3524',{awn:'#e9b23c',beams:1,base:'#5b3230'}));add('f1',300,300,front('#f1d9a6','#2f7f7c','#2f6f6c',{sign:1,base:'#a8633d'}));add('f2',300,300,front('#e79a52','#8c3a2c','#3f6f58',{n:2,ww:54,dx:.3,base:'#7a4330'}));add('f3',300,300,front('#7fb5a4','#fff0cf','#8c3a2c',{awn:'#d9503f',base:'#3f6a66'}));add('f4',300,300,front('#f5ead2','#3558a0','#3558a0',{beams:1,dx:.7,base:'#c08a55'}));add('f5',300,300,front('#c9637a','#ffe9c4','#4d3a7c',{n:4,ww:34,base:'#6d2f48',sign:1}));
  // scalloped roof tiles
  const tiles=(c,c2,rim)=>(w,h)=>{x.fillStyle=c2;x.fillRect(0,0,w,h);const n=8,r=w/n/2,m=7;for(let j=m;j>=-1;j--)for(let i=-1;i<=n;i++){const a=(i+.5+(j&1)*.5)*r*2,b=j*h/m;x.save();x.beginPath();x.arc(a,b,r*1.04,0,Math.PI);x.lineTo(a-r,b-h/m);x.lineTo(a+r,b-h/m);x.closePath();x.fillStyle=R()<.5?c:c2;x.fill();x.fillStyle='#ffffff14';if(R()<.4)x.fill();x.strokeStyle=INK;x.lineWidth=5.5;x.beginPath();x.arc(a,b,r*.98,0,Math.PI);x.stroke();x.strokeStyle=rim;x.lineWidth=2.6;x.beginPath();x.arc(a,b-2.5,r*.9,.1,Math.PI-.1);x.stroke();x.restore()}x.strokeStyle=INK;x.lineWidth=7;x.strokeRect(2,2,w-4,h-4)};
  add('tR',256,256,tiles('#b8452f','#a33a28','#ffc9a0'));add('tG',256,256,tiles('#2f7f78','#286c69','#b9e8d8'));add('tP',256,256,tiles('#574a74','#4a3f66','#c9bde8'));add('tO',256,256,tiles('#cf7434','#ba632b','#ffe0ac'));
  add('wall',128,128,(w,h)=>{cut(rect(-4,-4,w+8,h+8,0),'#ffffff',{lw:0,wash:.1});x.strokeStyle='#2b1b2288';x.lineWidth=4;x.strokeRect(1,1,w-2,h-2)});
  add('church',300,430,(w,h)=>{cut([[6,h-4],[6,150],[40,140],[60,90],[110,70],[w/2,8],[w-110,70],[w-60,90],[w-40,140],[w-6,150],[w-6,h-4]],'#f3e2ba',{edge:'#fff8e4',ew:7,lw:5});cut(oval(w/2,150,40,40,16),'#c9503c',{lw:4});cut(oval(w/2,150,29,29,16),'#ffe08a',{lw:3});lit(oval(w/2,150,29,29,16));for(let i=0;i<4;i++){const a=i*Math.PI/4;for(const c of[x,g]){c.strokeStyle=c===g?'#000':INK;c.lineWidth=4;c.beginPath();c.moveTo(w/2+Math.cos(a)*30,150+Math.sin(a)*30);c.lineTo(w/2-Math.cos(a)*30,150-Math.sin(a)*30);c.stroke()}}
    const ar=(a,b,r,t)=>[[a-r,b],[a-r,t],...[...Array(7)].map((_,i)=>[a-Math.cos(i/6*Math.PI)*r,t-Math.sin(i/6*Math.PI)*r]),[a+r,t],[a+r,b]];cut(ar(w/2,h-4,50,300),'#c79352',{lw:4});cut(ar(w/2,h-4,36,304),'#6b3524',{lw:4});line([[w/2,268],[w/2,h-6]],INK,3.5);for(const a of[56,w-56]){cut(ar(a,340,24,262),'#c79352',{lw:3});cut(ar(a,332,16,264),'#ffe08a',{lw:3});lit(ar(a,332,16,264))}});
  // trees and plants
  add('pine',210,310,(w,h)=>{cut(rect(w/2-9,h-46,18,44),'#7a4a30');for(let i=4;i>=0;i--){const t=8+i*48,b=t+92,r=26+i*17,P=[[w/2,t]];for(let k=1;k<=3;k++)P.push([w/2+r*k/3.2,t+(b-t)*k/3.4],[w/2+r*k/3.2-6,t+(b-t)*k/3.4+3]);P.push([w/2+r,b],[w/2+r*.6,b-9],[w/2+r*.3,b+3],[w/2,b-8],[w/2-r*.3,b+3],[w/2-r*.6,b-9],[w/2-r,b]);for(let k=3;k>0;k--)P.push([w/2-r*k/3.2+6,t+(b-t)*k/3.4+3],[w/2-r*k/3.2,t+(b-t)*k/3.4]);cut(P,['#3f7f5a','#38745a','#326a54','#2d614e','#295848'][i],{lw:3.4});line([[w/2-r*.86,b-6],[w/2-r*.55,b-15],[w/2-r*.28,b-4],[w/2,b-15],[w/2+r*.28,b-4],[w/2+r*.55,b-15],[w/2+r*.86,b-6]],'#cfe8c0',2.4)}});
  add('orange',260,280,(w,h)=>{cut([[w/2-12,h-3],[w/2-8,170],[w/2-52,120],[w/2-42,112],[w/2,146],[w/2+44,108],[w/2+54,116],[w/2+10,172],[w/2+14,h-3]],'#7a4a30');const L=[[64,120,50],[196,118,50],[92,66,52],[172,62,52],[130,46,44],[130,108,58]];for(const [a,b,r] of L){const P=[...Array(18)].map((_,i)=>{const t=i/18*TAU,q=r*(i&1?1:.86);return[a+Math.cos(t)*q,b+Math.sin(t)*q*.86]});cut(P,['#5f8f3f','#6f9d45','#557f3c'][a%3],{soft:true,edge:'#ffffff26',ew:4,lw:3.2})}for(let i=0;i<9;i++){const a=R(210,46),b=R(150,34);line([[a-10,b],[a,b-5],[a+10,b]],'#d6e8a0',2.2)}for(let i=0;i<17;i++)cut(oval(R(220,40),R(152,26),8,8,9),'#f59a23',{lw:2.4})});
  add('cypress',110,310,(w,h)=>{cut(rect(w/2-7,h-34,14,32),'#7a4a30');cut([[w/2,4],[w/2+22,70],[w/2+38,160],[w/2+40,230],[w/2+24,h-26],[w/2-24,h-26],[w/2-40,230],[w/2-38,160],[w/2-22,70]],'#3c7050',{soft:true,edge:'#ffffff22',ew:5});for(let i=0;i<13;i++){const b=54+i*17,r=8+Math.min(18,i*3);line([[w/2-r+R(8,-8),b],[w/2+R(6,-6),b+9],[w/2+r,b-2]],'#bfe0b0',2.2)}});
  const bush=(c,f)=>(w,h)=>{for(const [a,r] of[[44,36],[w-44,36],[w/2,50]])cut([...Array(16)].map((_,i)=>{const t=i/16*TAU,q=r*(i&1?1:.84);return[a+Math.cos(t)*q*1.15,h-r*.72+Math.sin(t)*q*.8]}).map(([a,b])=>[a,Math.min(b,h-3)]),c,{soft:true,edge:'#ffffff24',ew:4,lw:3});for(let i=0;i<11;i++)cut(oval(R(w-26,26),R(h-14,h-62),6.4,6.4,7),f[i%f.length],{lw:2})};
  add('bushA',210,112,bush('#5f8f3f',['#e2453c','#ffd23c']));add('bushB',210,112,bush('#4a7f56',['#ee6fa4','#fff2d8']));add('rock',170,96,(w,h)=>{cut([[4,h-3],[24,46],[60,34],[84,8],[120,20],[140,54],[w-4,h-3]],'#8a7d86',{edge:'#ffffff40',ew:6});line([[60,34],[72,58],[58,84]],INK,2.4);line([[120,20],[112,52],[126,80]],INK,2.4)});
  const hill=(c,e,P)=>(w,h)=>{P.forEach((q,i)=>cut([[4,h],...q.map(([a,b])=>[a*w,b*h]),[w-4,h]],i?e[2]:c,{soft:true,edge:i?e[1]:e[0],ew:13,lw:3.6}))};
  add('hillA',620,290,hill('#5f8544',['#8fb060','#a3bf6c','#6f9850'],[[[.02,.9],[.1,.5],[.2,.42],[.3,.12],[.38,.05],[.47,.3],[.58,.42],[.68,.2],[.76,.18],[.86,.52],[.98,.9]],[[.1,1],[.18,.7],[.32,.52],[.44,.66],[.56,.62],[.7,.5],[.82,.74],[.94,1]]]));
  add('hillB',620,250,hill('#7d9450',['#b3c070','#c3cc80','#93a85c'],[[[.02,.95],[.14,.4],[.26,.1],[.4,.16],[.52,.5],[.66,.3],[.8,.26],[.92,.6],[.98,.95]],[[.2,1],[.34,.6],[.5,.72],[.64,.56],[.8,.8],[.9,1]]]));
  add('peak',620,330,hill('#6d7fa8',['#a5b4d8','#b8c4e4','#8391bb'],[[[.02,.96],[.12,.5],[.2,.44],[.3,.03],[.36,.05],[.46,.44],[.56,.36],[.7,.12],[.78,.16],[.9,.6],[.98,.96]],[[.12,1],[.24,.56],[.34,.66],[.5,.6],[.64,.46],[.78,.74],[.9,1]]]));
  add('lamp',120,290,(w,h)=>{cut([[48,h-3],[50,22],[60,22],[62,h-3]],'#6b4030',{lw:3});cut(rect(40,14,70,10),'#6b4030',{lw:3});line([[96,24],[96,46]],INK,3.5);cut([[80,46],[112,46],[116,58],[108,98],[84,98],[76,58]],'#ffd873',{lw:3.4});lit([[80,48],[112,48],[116,58],[108,96],[84,96],[76,58]]);for(const a of[88,104])line([[a,48],[a,96]],INK,2);cut(rect(78,42,36,7),'#b3392c',{lw:2.4});cut(rect(82,97,28,6),'#b3392c',{lw:2.4});cut([[36,h-3],[44,h-22],[66,h-22],[74,h-3]],'#8a7d86',{lw:3})});
  add('stall',270,250,(w,h)=>{cut(rect(36,110,10,136),'#6b4030');cut(rect(w-46,110,10,136),'#6b4030');cut(rect(24,166,w-48,76),'#b9774a',{lw:4});for(let i=1;i<7;i++)line([[24+i*(w-48)/7,168],[24+i*(w-48)/7,240]],'#2b1b2299',2.4);for(let i=0;i<15;i++)cut(oval(44+i*13,160-(i%3)*7,10,10,9),['#f59a23','#e2453c','#8bc53f'][(i/5)|0],{lw:2.4});for(let i=0;i<8;i++){const a=8+i*(w-16)/8,b=a+(w-16)/8,t=.62;cut([[w/2+(a-w/2)*t,28],[w/2+(b-w/2)*t,28],[b,96],[(a+b)/2,116],[a,96]],i&1?'#fff2d8':'#d9503f',{lw:3})}});
  add('boat',300,190,(w,h)=>{cut([[10,118],[w-10,118],[w-40,h-10],[40,h-10]],'#a24a30',{edge:'#ffffff30',ew:5,lw:4});line([[22,140],[w-22,140]],INK,2.6);cut(rect(80,66,140,54),'#f1d9a6',{lw:3.4});for(const a of[94,138,182]){cut(rect(a,78,26,26),'#ffe08a',{lw:2.6});lit(rect(a,78,26,26))}cut([[62,70],[92,24],[208,24],[238,70]],'#2f7f78',{lw:4});for(let r=0;r<2;r++)for(let i=0;i<8;i++){x.strokeStyle='#b9e8d8';x.lineWidth=2.4;x.beginPath();x.arc(84+i*19-r*4,36+r*17,9,.1,Math.PI-.1);x.stroke()}});
  // villagers cheering behind the ropes
  const fan=(skin,hair,top,low,k)=>(w,h)=>{const m=w/2;cut([[m-30,h-3],[m-26,h-78],[m+26,h-78],[m+30,h-3],[m+5,h-3],[m,h-46],[m-5,h-3]],low);if(k&1)cut([[m-44,h-24],[m-24,h-104],[m+24,h-104],[m+44,h-24]],low,{edge:'#ffffff30',ew:4});for(const e of[-1,1]){cut([[m+e*20,h-122],[m+e*34,h-126],[m+e*58,h-176],[m+e*48,h-182]],top);cut(oval(m+e*55,h-184,9.5),skin)}cut([[m-26,h-74],[m-28,h-126],[m-14,h-136],[m+14,h-136],[m+28,h-126],[m+26,h-74]],top,{edge:'#ffffff24',ew:3});cut(rect(m-27,h-84,54,11),'#c9382f',{lw:2.6});cut([[m-16,h-134],[m,h-112],[m+16,h-134]],'#c9382f',{lw:2.6});
    if(k&1)cut(oval(m,h-166,40,38,14),hair,{soft:true});cut(oval(m,h-164,33,31,16),skin,{soft:true});cut([[m-34,h-166],[m-32,h-190],[m-10,h-203],[m+14,h-202],[m+33,h-188],[m+34,h-166],[m+20,h-180],[m-4,h-176],[m-22,h-182]],hair,{soft:true});if(k===2)cut([[m-44,h-184],[m-20,h-190],[m-16,h-212],[m+16,h-212],[m+20,h-190],[m+44,h-184]],'#e9b23c',{lw:3});
    for(const e of[-1,1]){x.fillStyle=INK;x.beginPath();x.ellipse(m+e*12,h-164,4,5.4,0,0,TAU);x.fill();x.fillStyle='#f0705a88';x.beginPath();x.arc(m+e*20,h-153,6,0,TAU);x.fill()}cut([[m-9,h-153],[m+9,h-153],[m+5,h-143],[m-5,h-143]],'#8c2320',{soft:true,lw:2.4})};
  add('fan0',150,240,fan('#f7cfa8','#3a2620','#3f7fb8','#f1e4c8',0));add('fan1',150,240,fan('#d79a68','#2b1b22','#e9b23c','#a83a4c',1));add('fan2',150,240,fan('#a8704a','#2b1b22','#4f8f5a','#6b4a7c',2));add('fan3',150,240,fan('#ffdcbf','#b8622c','#8f5ab0','#2f7f78',3));
  add('puff',120,120,(w,h)=>{cut(oval(60,60,54,54,18),'#fff6e6',{soft:true,lw:0,wash:.05});x.strokeStyle='#cdbfd8';x.lineWidth=5;x.beginPath();for(let i=0;i<60;i++){const a=i*.2,r=4+i*.72;x[i?'lineTo':'moveTo'](60+Math.cos(a)*r,60+Math.sin(a)*r)}x.stroke()});
  add('cloud',400,180,(w,h)=>{cut([[10,150],[20,110],[70,96],[90,48],[150,20],[210,44],[250,30],[310,56],[326,98],[384,112],[390,150],[300,168],[100,168]],'#fbf3e4',{soft:true,edge:'#ffffff',ew:9,lw:3})});
  add('sun',300,300,(w,h)=>{for(let i=0;i<16;i++){const a=i/16*TAU,p=(t,r)=>[150+Math.cos(t)*r,150+Math.sin(t)*r];cut([p(a-.15,94),p(a+.15,94),p(a,i&1?126:146)],i&1?'#f59a3c':'#ffc24a',{lw:3})}cut(oval(150,150,92,92,24),'#ffd86a',{soft:true,edge:'#fff0b8',ew:8,lw:3.4});lit(oval(150,150,92,92,24),true)});
  add('moon',280,280,(w,h)=>{cut(oval(140,140,132,132,26),'#ffe9a8',{soft:true,edge:'#fff8dc',ew:10,lw:4});lit(oval(140,140,130,130,26),true);for(const [a,b,r] of[[100,100,26],[172,92,17],[180,168,30],[104,182,15],[140,136,11]])cut(oval(a,b,r,r*.8,12),'#f0c65c',{soft:true,lw:0})});
  // runners, in pieces. White areas are tinted later with each person's own colours
  const piece=(name,draw)=>{const [x0,x1,y0,y1]=PIECES[name],k=2.5;add(name,(x1-x0)*k,(y1-y0)*k,()=>draw((P,c,o)=>cut(P.map(([a,b])=>[(a-x0)*k,(y1-b)*k]),c,{lw:3.6,wash:.09,...o}),(P,c=INK,w=3)=>line(P.map(([a,b])=>[(a-x0)*k,(y1-b)*k]),c,w)))},ov=(a,b,r,q=r,n=14)=>oval(a,b,r,q,n),W='#ffffff',CL='#fbf4e2';
  piece('torso',(c,l)=>{c([[-17,-9],[-19,16],[-22,44],[-15,55],[15,55],[22,44],[19,16],[17,-9],[2,-9],[0,-3],[-2,-9]],CL);l([[0,50],[0,20]],'#2b1b2255',2.4);for(const y of[44,36,28])c(ov(3,y,1.3,1.3,7),INK,{lw:0});l([[-15,40],[-12,24]],'#2b1b2233',2.4);l([[15,40],[12,24]],'#2b1b2233',2.4)});
  piece('trimF',c=>{c([[-19,18],[19,18],[19.5,7],[-19.5,7]],W);c([[-17,12],[-24,-10],[-16,-13],[-11,9]],W);c([[-16,56],[16,56],[8,45],[-8,45]],W);c([[-2,47],[-11,31],[-3,33],[1,45]],W);c([[2,47],[11,32],[4,33],[0,45]],W);c(ov(0,47,4,3.6,9),W)});
  piece('trimB',c=>{c([[-19,18],[19,18],[19.5,7],[-19.5,7]],W);c([[12,13],[21,-10],[13,-13],[7,9]],W);c([[-17,56],[17,56],[0,25]],W)});
  piece('head',c=>{for(const e of[-1,1])c(ov(e*20,17,5,6.5,10),W);c([[-20,18],[-18,30],[-9,38],[9,38],[18,30],[20,18],[17,6],[8,-2],[-8,-2],[-17,6]],W,{soft:true,lw:3.8})});
  const eyes=(c,l,happy)=>{for(const e of[-1,1]){c(ov(e*7.6,20,6.4,7.6),'#ffffff',{lw:3,wash:0});c(ov(e*7,19.4,2.9,3.4,10),INK,{lw:0,wash:0});c(ov(e*7-1,21,1,1,7),'#ffffff',{lw:0,wash:0});c(ov(e*14,10.5,3.6,2.6,10),'#f0806e',{lw:0});l(happy?[[e*3,30],[e*8,32],[e*13,30]]:[[e*2.5,32],[e*12.5,28.5]],INK,3.8)}};
  piece('scared',(c,l)=>{eyes(c,l);c([[-6,7],[0,10],[6,7],[5,0],[-5,0]],'#7c1f26',{soft:true,lw:2.8});c([[-3,1.6],[3,1.6],[2,4],[-2,4]],'#ee7f78',{soft:true,lw:0})});
  piece('happy',(c,l)=>{eyes(c,l,true);c([[-9,9],[9,9],[6,1],[-6,1]],'#7c1f26',{soft:true,lw:2.8});c([[-7,8.6],[7,8.6],[6,5.6],[-6,5.6]],'#ffffff',{lw:0,wash:0})});
  piece('fringe',(c,l)=>{c([[-21,17],[-22,30],[-12,41],[12,41],[22,30],[21,17],[17,26],[9,30],[2,26],[-6,31],[-15,26]],W);l([[-9,38],[-8,32]],'#2b1b2266',2.2);l([[6,38],[5,30]],'#2b1b2266',2.2)});
  const lock=(l,P)=>P.forEach(p=>l(p,'#2b1b2277',2.4));
  piece('cut0',(c,l)=>{c([[-22,16],[-22,30],[-12,41],[12,41],[22,30],[22,16],[15,8],[8,11],[0,6],[-8,11],[-15,8]],W);lock(l,[[[-12,34],[-13,16]],[[0,37],[0,14]],[[12,34],[13,16]]])});
  piece('cut1',(c,l)=>{c([[-22,17],[-22,30],[-12,41],[12,41],[22,30],[22,17],[12,8],[-12,8]],W,{soft:true});c([[-6,24],[6,24],[10,6],[6,-10],[0,-19],[-6,-10],[-10,6]],W,{soft:true});c([[-7,25],[7,25],[6,20],[-6,20]],'#d2452f',{lw:2.6});lock(l,[[[-3,14],[-3,-6]],[[4,14],[3,-8]]])});
  piece('cut2',(c,l)=>{c([[-24,14],[-27,24],[-22,33],[-12,41],[12,41],[22,33],[27,24],[24,14],[27,4],[16,2],[8,-4],[0,1],[-8,-4],[-16,2],[-27,4]],W,{soft:true});lock(l,[[[-15,30],[-18,20],[-14,9]],[[-4,34],[-7,22],[-3,8]],[[7,34],[4,22],[8,8]],[[17,30],[15,20],[18,9]]])});
  // a cordobés: low flat crown, dark band, wide straight brim
  piece('hat',(c,l)=>{c([[-21,36],[-19.500,60],[-17,62],[17,62],[19.500,60],[21,36]],W);l([[-15,58],[15,58]],'#2b1b2233',2);c([[-20.800,37],[-20.300,45],[20.300,45],[20.800,37]],'#2b2030');c([[-41,33],[-39,36.500],[-24,38],[24,38],[39,36.500],[41,33],[37,30],[22,28.500],[-22,28.500],[-37,30]],W);l([[-33,32.500],[33,32.500]],'#2b1b2244',2)});
  piece('crown',c=>{c([[-22,29],[-25,55],[-12,43],[0,61],[12,43],[25,55],[22,29]],'#f9c22e',{edge:'#ffe58a',ew:5});c(ov(0,37,3.8,4.2),'#e2453c',{lw:2.6});for(const e of[-1,1])c(ov(e*12,36,3,3.4),'#2f74e0',{lw:2.4});for(const [a,b] of[[-25,55],[0,61],[25,55]])c(ov(a*.96,b-1,3,3),'#ffe58a',{lw:2.4})});
  piece('thigh',c=>c([[-10,3],[10,3],[8.6,-40],[-8.6,-40]],CL));
  piece('shin',(c,l)=>{c([[-8.6,3],[8.6,3],[7.6,-30],[-7.6,-30]],CL);c([[-5,-29],[5,-29],[5,-36],[-5,-36]],'#f3c9a0',{lw:2.8});c([[-10,-44],[-8,-35],[8,-35],[10,-44]],'#fffdf4',{soft:false});l([[-6,-31],[6,-35]],'#d2452f',3.4);l([[6,-31],[-6,-35]],'#d2452f',3.4)});
  piece('upper',c=>c([[-8,3],[8,3],[8.6,-26],[-8.6,-26]],CL));
  piece('fore',c=>c([[-4.6,2],[4.6,2],[4.4,-18],[9.6,-25],[7.4,-28],[5.6,-27],[5,-36],[1,-39],[-3,-38],[-6,-33],[-5.6,-24],[-4.4,-18]],W));
  const tex=(c,srgb)=>{const t=new THREE.CanvasTexture(c.canvas);if(srgb)t.colorSpace=THREE.SRGBColorSpace;t.anisotropy=8;return t};return{cell,map:tex(x,true),glow:tex(g,true)};
}
// textured sheets: [picture, foot-left, foot-right, top-right, top-left, tint]
function pasted(cell,rows){
  const pos=[],nor=[],uv=[],col=[],c=new THREE.Color();
  for(const [n,a,b,d,e,t='#ffffff',sub] of rows){const [u0,v0,u1,v1]=cell[n],U=sub?[u0+(u1-u0)*sub[0],v0+(v1-v0)*sub[1],u0+(u1-u0)*sub[2],v0+(v1-v0)*sub[3]]:[u0,v0,u1,v1],p=V(b[0]-a[0],b[1]-a[1],b[2]-a[2]).cross(V(e[0]-a[0],e[1]-a[1],e[2]-a[2])).normalize();c.set(t);
    for(const [q,s,r] of[[a,0,1],[b,2,1],[d,2,3],[a,0,1],[d,2,3],[e,0,3]]){pos.push(...q);nor.push(p.x,p.y,p.z);uv.push(U[s],U[r]);col.push(c.r,c.g,c.b)}}
  const g=new THREE.BufferGeometry();for(const [n,a,k] of[['position',pos,3],['normal',nor,3],['uv',uv,2],['color',col,3]])g.setAttribute(n,new THREE.Float32BufferAttribute(a,k));return g;
}
// one standing cut-out, a few sheets thick so the edge reads as card
const stand=(n,w,h,turn=0,z=0,x=0)=>[0,1.6,3.2].map((o,i)=>{const s=Math.sin(turn),c=Math.cos(turn),p=(a,b)=>[x+a*c-(o)*s,b,z-a*s-o*c];return[n,p(-w/2,0),p(w/2,0),p(w/2,h),p(-w/2,h),i?'#d9b98c':'#ffffff']});
/* ---------- the pop-up village ---------- */
// a house: painted front at z=0 facing +z, tiled roof with its ridge along x
function house(cell,f,roof,w,h,wall,o={}){
  const d=-w*.62,x=w/2,r=h*(o.pitch||.62),e=20,R=[],m=d/2;
  R.push([f,[-x,0,0],[x,0,0],[x,h,0],[-x,h,0]],['wall',[x,0,0],[x,0,d],[x,h,d],[x,h,0],wall],['wall',[-x,0,d],[-x,0,0],[-x,h,0],[-x,h,d],wall],['wall',[x,0,d],[-x,0,d],[-x,h,d],[x,h,d],wall]);
  for(const s of[-1,1])R.push(['wall',[s*x,h,0],[s*x,h,d],[s*x,h+r,m],[s*x,h+r,m],wall]);
  R.push([roof,[-x-e,h-12,e],[x+e,h-12,e],[x+e,h+r,m],[-x-e,h+r,m]],[roof,[x+e,h-12,d-e],[-x-e,h-12,d-e],[-x-e,h+r,m],[x+e,h+r,m]]);
  const box=(a,b,c,ww,hh,dd,t)=>{const p=a-ww/2,q=a+ww/2,k=c+dd/2,l=c-dd/2,y=b+hh;R.push(['wall',[p,b,k],[q,b,k],[q,y,k],[p,y,k],t],['wall',[q,b,k],[q,b,l],[q,y,l],[q,y,k],t],['wall',[p,b,l],[p,b,k],[p,y,k],[p,y,l],t],['wall',[p,y,k],[q,y,k],[q,y,l],[p,y,l],t])};
  box(0,h+r-7,m,w+e*2+8,13,16,'#e9b84a');if(o.chimney)box(x*.5,h+r*.35,m*.55,34,r*.9+26,34,'#b3503a');
  return pasted(cell,R);
}
const conic=(n,y0,r0,y1,r1,k=8,x=0,z=0,t='#ffffff',rep=.5)=>[...Array(k)].map((_,i)=>{const p=(j,r,y)=>{const a=(j+.5)/k*TAU;return[x+Math.sin(a)*r,y,z+Math.cos(a)*r]};return[n,p(i,r0,y0),p(i+1,r0,y0),p(i+1,r1,y1),p(i,r1,y1),t,[0,0,rep,1]]});
function chapel(cell){const w=330,h=470,d=-380,x=w/2,R=[['church',[-x,0,0],[x,0,0],[x,h,0],[-x,h,0]]],H=300,W='#f0dcb0';
  R.push(['wall',[x-8,0,-4],[x-8,0,d],[x-8,H,d],[x-8,H,-4],W],['wall',[-x+8,0,d],[-x+8,0,-4],[-x+8,H,-4],[-x+8,H,d],W],['tG',[-x-10,H-10,-6],[-x-10,H-10,d],[0,H+130,d],[0,H+130,-6]].slice(0,5),['tG',[x+10,H-10,d],[x+10,H-10,-6],[0,H+130,-6],[0,H+130,d]]);
  R.push(...conic('wall',300,74,560,70,8,0,-230,W,1),...conic('tG',548,96,640,74,8,0,-230),...conic('tG',640,74,710,10,8,0,-230),...conic('wall',705,8,760,1,5,0,-230,'#ffcf3a'));return pasted(cell,R)}
function mill(cell){const R=[...conic('wall',0,112,300,78,8,0,0,'#fff6e2',1),...conic('tP',290,104,420,4,8,0,0)];for(const [y,w,h,z] of[[190,46,54,95],[96,42,50,104]])R.push(['f2',[-w/2,y,z],[w/2,y,z],[w/2,y+h,z],[-w/2,y+h,z],'#ffffff',[.16,.66,.34,.92]]);R.push(['f4',[-34,0,113],[34,0,113],[34,106,109],[-34,106,109],'#ffffff',[.58,.01,.82,.46]]);return pasted(cell,R)}
const sails=()=>[0,1,2,3].flatMap(i=>{const a=i*TAU/4+.35,p=(u,v,z=0)=>[Math.cos(a)*u-Math.sin(a)*v,Math.sin(a)*u+Math.cos(a)*v,z],o=[['#6b4030',p(0,-4,3),p(226,-3,3),p(226,3,3),p(0,4,3)]];for(let k=0;k<4;k++)o.push([k&1?'#f7ead0':'#e9d5b0',p(40+k*46,4),p(84+k*46,4),p(84+k*46,52),p(40+k*46,52)]);return o}).concat([disc('#e9b84a',0,0,6,15,10)]);
function street(S,q,mat){
  const T=THREE,P=(s,n,sh)=>part(S,Array.isArray(s)?fold(s):s,mat,n,sh),rough=(n,s,a)=>[...Array(n)].map((_,i)=>a*(Math.sin(i/n*TAU*3+s)*.35+Math.sin(i/n*TAU*7+s*2)*.3+(hash(i%n,s)-.5)*.9));
  const {cell,map,glow}=paintSheet(q),card=cardMat(G0.map,map,glow);G.p=runnerParts(S,mat,card,cell,MAX);const C=(g,n,sh)=>part(S,g,card,n,sh),cut=(n,w,h,cap,sh)=>C(pasted(cell,stand(n,w,h)),cap,sh),cross=(n,w,h,cap)=>C(pasted(cell,[...stand(n,w,h),...stand(n,w*.96,h,Math.PI/2)]),cap);
  const wash=(w,h,fn,o)=>{const t=paintTex(w,h,fn);t.wrapS=t.wrapT=T.RepeatWrapping;return t},flat=(w,l,m,y)=>{const g=new T.PlaneGeometry(w,l),o=new T.Mesh(g,m);g.setAttribute('color',new T.Float32BufferAttribute(new Float32Array(12).fill(1),3));o.rotation.x=-Math.PI/2;o.position.set(0,y,600-l/2);o.receiveShadow=true;S.add(o);return o};
  // meadow: big soft pools of watercolour, tiling
  const gt=wash(1024,1024,x=>{x.fillStyle='#e9e4dc';x.fillRect(0,0,1024,1024);for(let i=0;i<46;i++){const a=hash(i,1)*1024,b=hash(i,2)*1024,r=60+hash(i,3)*190;x.fillStyle=['#ffffff','#b7a9b8','#f6e8c8','#9f9aa8'][i%4];x.globalAlpha=.16;for(const u of[-1024,0,1024])for(const v of[-1024,0,1024]){x.beginPath();x.ellipse(a+u,b+v,r,r*.8,i,0,TAU);x.fill()}}x.globalAlpha=.5;x.strokeStyle='#fffbe8';x.lineWidth=2.2;x.lineCap='round';for(let i=0;i<70;i++){const a=hash(i,5)*1000+10,b=hash(i,6)*1000+10;x.beginPath();x.moveTo(a-5,b-7);x.lineTo(a,b);x.lineTo(a+4,b-9);x.stroke()}});gt.repeat.set(26000/1500,14000/1500);
  const ground=new T.MeshLambertMaterial({map:gt});flat(26000,14000,ground,-7);
  // the path: a torn strip of cream paper with painted cobbles
  const pt=wash(1024,1024,x=>{const N=64,L=rough(N,1.3,13),R=rough(N,4.1,13),edge=(m,c)=>{x.fillStyle=c;x.beginPath();for(let i=-1;i<=N+1;i++)x.lineTo(32+m+L[(i+N)%N]*(m?.8:1),i*1024/N);for(let i=N+1;i>=-1;i--)x.lineTo(992-m-R[(i+N)%N]*(m?.8:1),i*1024/N);x.closePath();x.fill()};edge(0,'#fff7e6');edge(17,'#e3c698');
    x.save();x.globalCompositeOperation='source-atop';for(let i=0;i<60;i++){x.globalAlpha=.1;x.fillStyle=i&1?'#fff6dd':'#a5774c';const a=hash(i,8)*900+60,b=hash(i,9)*1024;for(const v of[-1024,0,1024]){x.beginPath();x.ellipse(a,b+v,40+hash(i,4)*110,30+hash(i,5)*70,i,0,TAU);x.fill()}}x.restore();
    x.lineJoin='round';const R2=13,n=9;for(let r=0;r<R2;r++)for(let c=0;c<n;c++){const w=880/n,h=1024/R2,X=72+(c+(r%2)*.5-.25)*w,Y=r*h,j=k=>(hash(c*17+r*31,k)-.5)*9;if(hash(c*7+r*3,3)<.2||X+w>968)continue;x.beginPath();[[X+7+j(1),Y+7+j(2)],[X+w-7+j(3),Y+6+j(4)],[X+w-6+j(5),Y+h-7+j(6)],[X+6+j(7),Y+h-6+j(8)]].forEach((p,k)=>x[k?'lineTo':'moveTo'](...p));x.closePath();x.globalAlpha=.75;x.fillStyle=x.strokeStyle=['#c99f6e','#d6ae7c','#bd9264','#dcb888'][hash(c+r*9,6)*4|0];x.lineWidth=7;x.fill();x.stroke();x.globalAlpha=.55;x.strokeStyle='#7d5238';x.lineWidth=2.4;x.stroke();x.globalAlpha=1}});pt.repeat.set(1,12600/620);
  const path=cardMat(G0.map,pt,null);flat(ROAD*2+40,12600,path,0);
  // river: painted water with torn white banks
  const rt=wash(1024,512,x=>{const N=48,A=rough(N,2.2,15),B=rough(N,5.7,15),band=(m,c)=>{x.fillStyle=c;x.beginPath();for(let i=-1;i<=N+1;i++)x.lineTo(i*1024/N,26+m+A[(i+N)%N]);for(let i=N+1;i>=-1;i--)x.lineTo(i*1024/N,486-m-B[(i+N)%N]);x.closePath();x.fill()};band(0,'#fffaf0');band(22,'#5b9fc0');band(66,'#3a7fae');band(130,'#2c6799');x.lineCap='round';for(let i=0;i<60;i++){const a=hash(i,2)*1024,b=80+hash(i,3)*350,w=18+hash(i,4)*46;x.strokeStyle=i%4?'#d9f0f4aa':'#ffd98acc';x.lineWidth=3;x.beginPath();x.moveTo(a,b);x.lineTo(a+w,b+2);x.stroke()}});
  const river=cardMat(G0.map,rt,null),rg=new T.PlaneGeometry(9000,RIVER);rg.rotateX(-Math.PI/2);{const u=rg.attributes.uv;for(let i=0;i<u.count;i++)u.setX(i,u.getX(i)*7);rg.setAttribute('color',new T.Float32BufferAttribute(new Float32Array(u.count*3).fill(1),3))}
  const deck=[],n=24;for(let i=0;i<n;i++){const z=RIVER/2-(i+.5)*RIVER/n*1.04+14;deck.push(...crate(['#b5482f','#a63f2a','#c1543a'][i%3],0,3,z,ROAD*2+34+(hash(i)-.5)*12,8,RIVER/n-3))}
  for(const e of[-1,1])for(let i=0;i<14;i++){const Y=t=>56+Math.sin(t*Math.PI)*62,a=i/14,b=(i+1)/14,z=t=>(RIVER/2+20)*(1-2*t),X=e*(ROAD+12);for(const [o,k,c] of[[0,13,'#d2452f'],[-34,8,'#b93a28']])deck.push([c,[X,Y(a)+o,z(a)],[X,Y(b)+o,z(b)],[X,Y(b)+o+k,z(b)],[X,Y(a)+o+k,z(a)]],[c,[X-7,Y(a)+o+k,z(a)],[X+7,Y(a)+o+k,z(a)],[X+7,Y(b)+o+k,z(b)],[X-7,Y(b)+o+k,z(b)]]);if(i%2===0)deck.push(...crate('#8f2d22',X,Y(a)/2,z(a),11,Y(a),11));if(i===0||i===13)deck.push(...crate('#e9b84a',X,Y(a)+22,z(i?1:0),20,26,20))}
  const fence=[];for(const y of[30,60])fence.push(...crate(y===60?'#d2452f':'#f3e2c0',0,y,0,PITCH-6,11,5));for(let i=0;i<4;i++)fence.push(...crate('#8a5638',-PITCH/2+24+i*(PITCH-48)/3,38,-6,12,76,9));
  const flags=k=>{const s=[],n=15,Y=t=>-70*(1-(2*t-1)**2);for(let i=0;i<n;i++){const a=i/n,b=(i+1)/n,A=[(a-.5)*2*WALL,Y(a),0],B=[(b-.5)*2*WALL,Y(b),0],c=COL[(i*3+k)%8];s.push(['#fbf5e6',A,B,[B[0],B[1]-4,0],[A[0],A[1]-4,0]],[c,[A[0]+5,A[1]-3,0],[B[0]-5,B[1]-3,0],[(A[0]+B[0])/2,(A[1]+B[1])/2-50,(i%3-1)*9]])}for(const e of[-1,1])s.push(...crate('#8a5638',e*(WALL+6),-215,0,13,450,13),...crate('#e9b84a',e*(WALL+6),16,0,22,18,22));return s};
  const pool=new T.MeshBasicMaterial({color:'#ffae4a',transparent:true,depthWrite:false,blending:T.AdditiveBlending,opacity:0,fog:false,map:paintTex(128,128,x=>{const g=x.createRadialGradient(64,64,2,64,64,64);g.addColorStop(0,'#fff');g.addColorStop(.35,'#777');g.addColorStop(1,'#000');x.fillStyle=g;x.fillRect(0,0,128,128)})}),pg=new T.PlaneGeometry(1,1);pg.rotateX(-Math.PI/2);
  // far scenery, moon and sun
  const far=cardMat(G0.map,map,glow,{fog:false}),fm=(n,w,h,x,y,z)=>{const o=new T.Mesh(pasted(cell,[[n,[-w/2,0,0],[w/2,0,0],[w/2,h,0],[-w/2,h,0]]]),far);o.position.set(x,y,z);S.add(o);return o},hz=cardMat(G0.map,map,null),ridge=(n,w,h,x,z)=>{const o=new T.Mesh(pasted(cell,[[n,[-w/2,0,0],[w/2,0,0],[w/2,h,0],[-w/2,h,0]]]),hz);o.position.set(x,-30,z);S.add(o)};
  for(let i=-3;i<=3;i++){ridge('peak',2700,1150+hash(i,2)*350,i*2000+hash(i)*500,-7600-(i&1)*260);ridge(i&1?'hillA':'hillB',2300,680,i*1700+300,-6600-(i&1)*200)}
  const sun=fm('sun',1500,1500,-1500,2300,-8600),moon=fm('moon',1500,1500,1250,-900,-8500),clouds=[...Array(6)].map((_,i)=>fm('cloud',1300+hash(i)*700,620,(i-2.5)*1900+hash(i,3)*600,1500+hash(i,1)*900,-8200+i*30));
  return{ground,path,river,card,far,poolMat:pool,sun,moon,clouds,gt,pt,
    house:[['f0','tP',330,250,'#c9503f',{chimney:1}],['f1','tG',330,270,'#ead3a0'],['f2','tR',310,240,'#dd9150',{chimney:1,pitch:.75}],['f3','tO',330,260,'#7bb09f'],['f4','tR',340,280,'#efe3c8',{chimney:1}],['f5','tP',320,265,'#c05d73',{pitch:.7}]].map(a=>C(house(cell,...a),14)),
    chapel:C(chapel(cell),4),mill:C(mill(cell),4),sails:P(sails(),4),water:part(S,rg,river,6,false),deck:P(deck,6),fence:P(fence,44),flags:[P(flags(0),10),P(flags(4),10)],
    pine:cross('pine',190,290,90),orange:cross('orange',250,270,60),cypress:cross('cypress',105,300,50),bushA:cut('bushA',170,90,60),bushB:cut('bushB',170,90,60),rock:cut('rock',130,74,50),hillA:cut('hillA',760,350,16),hillB:cut('hillB',760,310,16),lamp:cut('lamp',92,222,40),stall:cut('stall',230,214,16),boat:cut('boat',330,208,8),fan:[0,1,2,3].map(i=>cut('fan'+i,112,180,34)),puff:part(S,pasted(cell,[['puff',[-.5,-.5,0],[.5,-.5,0],[.5,.5,0],[-.5,.5,0]]]),card,60,false),pool:part(S,pg,pool,60,false),
    fly:part(S,new T.IcosahedronGeometry(1,0),new T.MeshBasicMaterial({color:'#ffe08a',fog:false}),90,false)};
}
let G0={};
// a flat outline given some thickness, z0 to z1
function slab(c,P,z0,z1){let A=0;P.forEach((p,i)=>{const q=P[(i+1)%P.length];A+=p[0]*q[1]-q[0]*p[1]});const Q=A<0?P.slice().reverse():P;return[[c,...Q.map(p=>[...p,z1])],[c,...Q.map(p=>[...p,z0]).reverse()],...Q.map((p,i)=>{const q=Q[(i+1)%Q.length];return[c,[...p,z0],[...q,z0],[...q,z1],[...p,z1]]})]}
/* ---------- you: a bull folded from brown card, with scissor blades for horns, seen from just behind them. Points at -z ---------- */
function bullParts(S,mat){
  const T=THREE,B='#7a4630',B2='#8b553b',DK='#41231a',PINK='#e0a78e',mesh=(s,p)=>{const g=fold(s),o=new T.Mesh(g,mat),l=new T.Mesh(g,ink);o.castShadow=true;o.frustumCulled=l.frustumCulled=false;p.add(o,l);return o},ink=inkMat(1.3),neck=new T.Group(),legs=[-1,1].map(()=>new T.Group());
  const s=loft((i,j)=>i>3?PINK:(j===0||j===7)?B2:B,[hoop(16,25,20),hoop(-8,28,22),hoop(-34,24,19,8,-7),hoop(-60,17,14,8,-19),hoop(-68,19,15,8,-23),hoop(-86,17,14,8,-27),hoop(-93,10,8,8,-28)]);
  const mop=[];for(let i=0;i<7;i++){const x=(i-3)*5,z=4-(i%2)*9,y=25-Math.abs(i-3)*1.6;const w=5,c=i&1?'#59321f':'#6a3d28',c2=i&1?'#6a3d28':'#4d2a1b',q=hash(i,3)*2-2;mop.push([c,[x-w,y-3,z+12],[x+w,y-3,z+12],[x,y+4+q,z]],[c2,[x+w,y-3,z+12],[x+w*.8,y-1,z-6],[x,y+4+q,z]],[c2,[x-w*.8,y-1,z-6],[x-w,y-3,z+12],[x,y+4+q,z]],[c,[x+w*.8,y-1,z-6],[x-w*.8,y-1,z-6],[x,y+4+q,z]],[c2,[x-w*.8,y-1,z-6],[x+w*.8,y-1,z-6],[x+(i-3)*.8,y-5,z-20]])}
  const nose=[];for(const e of[-1,1])nose.push([DK,[e*4,-16,-83],[e*11,-17,-81],[e*10,-15,-77],[e*5,-14.5,-78]]);for(let i=0;i<8;i++){const a=i/8*TAU,b=(i+1)/8*TAU,p=(t,r,z)=>[Math.sin(t)*r,-34+Math.cos(t)*r,z];nose.push(['#ffc933',p(a,8,-95),p(b,8,-95),p(b,11,-95),p(a,11,-95)])}
  for(const e of[-1,1])nose.push(disc('#ffffff',0,0,0,6.5,8).map((v,j)=>j?[e*(25.5-v[0]*.25),2+v[1],-22+v[0]]:v),disc(INKY,0,0,0,3.4,6).map((v,j)=>j?[e*(26.4-v[0]*.25),2+v[1],-24+v[0]]:v));
  // horns: bone at the root, then a curved steel blade with its cutting edge on the inside. Each turns at its root, so the pair snips
  // The hinge: two brown plates grow out of the skull, the round end of the horn sits between them, and a gold pin goes through all three
  const round=(R,n=12)=>[...Array(n)].map((_,i)=>[Math.cos(i/n*TAU)*R,Math.sin(i/n*TAU)*R]),plate=[[-17,-13],[-4,-11.5],[5,-9.6],[9.6,-5],[11,0],[9.6,5],[5,9.6],[-4,9.5],[-17,4]],
    hinge=[...slab(B,plate,7.6,11.5),...slab(B,plate,-11.5,-7.6),...slab('#8d9bab',round(4.6,8),11.5,13.4),...slab('#d5dee8',round(2.6,8),13.4,14.4)];
  const STEEL='#a9b8ca',HI='#c6d2df',EDGE='#f6fafd',BONE='#fbe9c2',L=[[30,3,10],[42,11,10.5],[51,25,10],[54,42,9],[51,60,7.4],[43,77,5],[31,93,.3]],horn=()=>{
    const o=[...slab('#efd6a4',round(9.6),-7,7),...tube(BONE,[[3,0,0,8.4],[13,0,0,9.8],[24,1.5,0,10],[33,5,0,9.6]],7),...tube('#ffc933',[[28,2,0,11.6],[34,6,0,11.6]],7)];
    const row=L.map(([x,y,w],k)=>{const a=L[Math.max(0,k-1)],b=L[Math.min(L.length-1,k+1)],dx=b[0]-a[0],dy=b[1]-a[1],l=Math.hypot(dx,dy),nx=dy/l,ny=-dx/l,t=.35*w,p=(u,z)=>[x+nx*u*w,y+ny*u*w,z];return{s:p(1,t),S:p(1,-t),m:p(-.25,t*.9),M:p(-.25,-t*.9),e:p(-1,.2),E:p(-1,-.2)}});
    for(let k=1;k<row.length;k++){const a=row[k-1],b=row[k];o.push([k&1?STEEL:HI,a.s,b.s,b.m,a.m],[EDGE,a.m,b.m,b.e,a.e],[STEEL,a.M,b.M,b.S,a.S],[EDGE,a.E,b.E,b.M,a.M],['#8494a8',a.S,b.S,b.s,a.s])}return o},
    blade=[1,-1].map(e=>{const h=new T.Group(),g=new T.Group();mesh(e>0?horn():mirror(horn()),g);mesh(e>0?hinge:mirror(hinge),h);h.position.set(e*28,13,-19+e*.8);h.rotation.x=-.62;h.scale.setScalar(1.12);h.add(g);neck.add(h);return g});
  // ears, below the horns and turned back so you can see them from here
  const ears=[1,-1].map(e=>{const g=new T.Group(),f=[...slab(B2,[[-4,-5],[14,-14],[36,-15],[58,-3],[40,9],[16,10],[-4,6]],-1.6,1.6),...slab(PINK,[[10,-7],[34,-9.5],[49,-3],[36,3.5],[14,4.5]],1.6,2.6)];mesh(e>0?f:mirror(f),g);g.position.set(e*22,7,4);g.rotation.x=-.35;neck.add(g);return g});
  mesh([...s,...tube(B,[[-27,10,-18,9.5],[-13,14,-19,12],[13,14,-19,12],[27,10,-18,9.5]],8),...mop,...nose],neck);S.add(neck);
  legs.forEach((g,i)=>{mesh([...tube(B,[[0,10,0,17],[0,-32,-4,12],[0,-58,-2,8.5],[0,-92,0,7.5]],6),...loft(DK,[ring(-108,13,14,6,0,-4),ring(-90,8.5,9,6)])],g);S.add(g)});
  // the back half: only seen from above, where the whole animal is in view
  const rear=new T.Group(),hind=[-1,1].map(()=>new T.Group()),tail=new T.Group(),coat=(i,j)=>j===0||j===7?B2:i%2?'#744029':B;
  mesh([...loft(coat,[hoop(226,12,14,8,6),hoop(208,38,40,8,2),hoop(150,47,46),hoop(70,44,44),hoop(5,52,52,8,6),hoop(-42,51,54,8,12),hoop(-82,37,38,8,8),hoop(-106,24,24)])],rear);
  hind.forEach((g,i)=>{mesh([...tube(B,[[0,16,0,24],[0,-26,12,15],[0,-58,20,9],[0,-92,8,7.5]],6),...loft(DK,[ring(-108,13,14,6,0,4),ring(-90,8.5,9,6,0,8)])],g);g.position.set(i?30:-30,2,178);rear.add(g)});
  mesh([...tube(B2,[[0,0,0,5],[0,-6,26,4],[0,-26,52,3.2]],5),...tube(DK,[[0,-24,50,4],[0,-40,64,9],[0,-60,72,1]],5)],tail);tail.position.set(0,24,218);rear.add(tail);
  const body=new T.Group();mesh(loft(B,[hoop(30,42,44),hoop(70,52,56),hoop(150,50,52),hoop(250,46,48),hoop(290,26,30)]),body);const all=new T.Group();all.add(neck,...legs,body,rear);S.add(all);return{neck,legs,body,blade,ears,all,rear,hind,tail};
}
function world(q){
  const T=THREE,R=new T.WebGLRenderer({canvas:$('gl'),antialias:!q,powerPreference:'high-performance'}),S=new T.Scene();
  R.shadowMap.enabled=true;R.shadowMap.type=T.PCFSoftShadowMap;S.fog=new T.Fog('#ecdca0',1500,8600);
  if(q){R.shadowMap.type=T.PCFShadowMap;softShadows(q)}
  const map=paperMap(q>1?512:256),mat=paperMat(map);G0={map};
  const hemi=new T.HemisphereLight('#f7f0da','#c6bd66',1.9),lamp=new T.PointLight('#ffbe74',0,1700,0);lamp.position.set(60,330,-60);S.add(hemi,lamp);
  const key=new T.DirectionalLight('#fff0d6',q?3.3:2.5),c=key.shadow.camera;key.position.set(...SUN.map((v,i)=>v*1350+(i===2?-700:0)));key.target.position.set(0,0,-700);key.castShadow=true;key.shadow.mapSize.set(q===1?1024:2048,q===1?1024:2048);if(q)key.shadow.radius=q>1?9:6;c.near=100;c.far=100+REACH;c.left=c.bottom=-1000;c.right=c.top=1000;key.shadow.normalBias=1.2;key.shadow.bias=-.0006;S.add(key,key.target);
  const cam=new T.PerspectiveCamera(60,1,12,16000);cam.rotation.order='YXZ';
  G={R,S,cam,q,key,fx:q?cinePost(q):null,yaw:0,lift:0,held:false,ratio:Math.min(q===1?1.75:2,devicePixelRatio||1),slow:0,col:COL.map(c=>new T.Color(c)),skin:SKIN.map(c=>new T.Color(c)),hair:HAIR.map(c=>new T.Color(c))};
  G.light={key,hemi,lamp};G.chalk=mat;G.env=street(S,q,mat);G.bull=bullParts(S,mat);G.chip=part(S,fold([[ '#ffffff',[-1,-1,0],[1,-1,0],[1,1,0]],['#ffffff',[-1,-1,0],[1,1,0],[-1,1,.5]]]),new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide,emissive:'#333333'}),700,false);
  G.star=part(S,fold([...Array(5)].flatMap((_,i)=>{const p=(k,r,z)=>[Math.sin(k*TAU/10)*r,Math.cos(k*TAU/10)*r,z];return[['#ffd23c',[0,0,2.5],p(i*2,10,0),p(i*2+1,4.2,0)],['#ffb81f',[0,0,2.5],p(i*2-1,4.2,0),p(i*2,10,0)]]})),mat,160,false,1.15);
  S.add(skyDome(map));
  // drag to look around; the view swings back by itself. Vertical swipes still scroll the page on a phone
  const g=$('gl');let last=null;
  g.addEventListener('pointerdown',e=>{last=[e.clientX,e.clientY];G.held=true;g.setPointerCapture(e.pointerId)});
  g.addEventListener('pointermove',e=>{if(!last)return;G.yaw=clamp(G.yaw+(e.clientX-last[0])*.004,-1.1,1.1);if(e.pointerType==='mouse')G.lift=clamp(G.lift+(e.clientY-last[1])*.003,-.35,.5);last=[e.clientX,e.clientY]});
  for(const n of['pointerup','pointercancel'])g.addEventListener(n,()=>{last=null;if(G)G.held=false});
}
function resize(){
  const b=$('stage').getBoundingClientRect();if(b.width<2)return;W=b.width;H=b.height;D=Math.min(2,devicePixelRatio||1);cv.width=W*D;cv.height=H*D;
  if(G){G.R.setPixelRatio(G.ratio);G.R.setSize(W,H,false);G.fx?.size(Math.round(W*G.ratio),Math.round(H*G.ratio));G.cam.aspect=W/H;G.near=W/H<1.3;G.cam.fov=G.near?66:58;G.cam.updateProjectionMatrix()}
}
/* ---------- posing. Paper characters move twelve times a second, like stop motion; the camera and the street stay smooth ---------- */
const POSES=12,pool=[];let pi=0,eu,qu,va,vb;
function J(p,x,y,z,a=0,b=0,c=0,s=1,sy=s,sz=s){const m=pool[pi++]??=new THREE.Matrix4();m.compose(va.set(x,y,z),qu.setFromEuler(eu.set(a,b,c,'YXZ')),vb.set(s,sy,sz));if(p)m.premultiply(p);return m}
function pose(f,t){
  const Q=G.p,o=f.out,a=o?t-o.t:0,k=f.big,col=G.col[f.col],tp=Math.floor(t*POSES+f.seed)/POSES,j=hash(Math.floor(t*POSES+f.seed),f.seed)-.5,z=-f.d;
  if(z<-5600||o&&(a>4||z>260))return;
  if(o&&o.fold>=1&&o.kind!=='flat'){
    if(o.kind==='plane')Q.plane.add(J(null,f.x,f.y,z,o.pitch,o.yaw,o.roll,1.5*o.grow),col);
    else Q.ball.add(J(null,f.x,f.y,z,f.rx,0,f.rz,k*o.grow),col);return}
  const sh=o&&o.kind!=='flat'?1-.75*o.fold:1,run=f.run,ph=tp*(10.5+f.seed%1.5)+f.seed*7,s=Math.sin(ph),c=Math.cos(ph),air=!!o||f.y>6;
  const hop=f.cheer?Math.abs(Math.sin(tp*6))*26:o?0:Math.abs(c)*(3+8*run);
  // seen edge-on a sheet of paper disappears, so turns are quick flips and the running wobble stays small
  const B=J(null,f.x,f.y+80*k+hop,z,o?f.rx:.04+.14*run,f.yaw+j*.07+(air?0:s*.36*run),o?f.rz:j*.05+(air?0:s*.05*run),k*sh,k*sh,k*sh);
  const look=o||f.cheer?0:run*step(.35,.6,Math.sin(tp*.9+f.seed*5));
  Q.torso.add(B);Q.trim.add(B,col);
  const Hm=J(B,0,53,0,f.cheer?-.08:0,look*Math.PI*f.side*.94+(run<.5?Math.sin(tp*1.3+f.seed*4)*.3:0),j*.12+(o||f.cheer?0:-s*.09*run),1.22),hair=G.hair[f.hue];
  Q.head.add(Hm,G.skin[f.skin]);Q.hair[f.cut].add(Hm,hair);Q.fringe.add(Hm,hair);(f.crown?Q.happy:Q.scared).add(Hm);f.crown?Q.crown.add(Hm):Q.hat.add(Hm,col);
  for(const e of[-1,1]){const q=e*s,v=e*c,fl=Math.sin(tp*17+e*1.4+f.seed);
    const th=o?-.3+fl*.5:f.cheer?0:-q*lerp(.16,.85,run)-.08*run,kn=o?.5+fl*.4:f.cheer?.05:.06+Math.max(0,v)*lerp(.3,1.15,run);
    const L=J(B,e*8.6,-3,e*1.1-3,th,0,e*(o?.35+fl*.2:.05));Q.thigh.add(L);Q.shin.add(J(L,0,-37,-1,kn));
    // arms pump out to the sides, where a flat sheet shows
    const up=f.cheer||f.panic||o,az=o?2.2+fl*.5:up?2.55+Math.sin(tp*13+e*2)*.28:lerp(.16,.62,run)+q*.42*run,el=up?.3+fl*.15:lerp(.15,1.25,run)+q*.5*run;
    const A=J(B,e*20,47,3.2,up||o?0:q*.35*run,0,e*az);Q.upper.add(A);Q.fore.add(J(A,0,-23,1,0,e<0?0:Math.PI,e*el),G.skin[f.skin])}
}
const lively=()=>!!G&&st.action&&!calm.matches;
let frameDt=.016,rt=0,dist=0,speed=0,bx=0,bv=0,toss=-9,duck=0,step0=0;
// what stands where: village, river, open country, town, river, then round again
const LAP=26,zoneOf=id=>{const k=((id%LAP)+LAP)%LAP;return k<8?'village':k<10?'river':k<16?'country':k<24?'village':'river'};
function scenery(t){
  const E=G.env,i0=Math.floor(dist/PITCH),tp=Math.floor(t*8)/8,want=mode==='idle'||mode==='intro'?0:mode==='won'?1:clamp(elp/T,0,1);G.tod=G.tod===undefined||mode==='idle'&&G.tod>.9?want:G.tod+(want-G.tod)*Math.min(1,frameDt*1.4);daylight(G.tod);
  E.pt.offset.y=(dist/620)%1;E.gt.offset.y=(dist/1500)%1;
  const up=z=>{const p=clamp((z+4300)/1500,0,1);return p<=0?0:1+2.2*(p-1)**3+1.2*(p-1)**2},put=(o,x,z,yaw=0,k=1,y=0)=>{const u=up(z);if(u<=0||z>420)return;o.add(J(null,x,y,z,-(1-u)*Math.PI/2,yaw,0,k,k*Math.max(.04,u),k))};
  for(let k=-1;k<20;k++){const id=i0+k,z=dist-id*PITCH-PITCH/2,zone=zoneOf(id),h=(a,b=0)=>hash(id*7+a,b+3),first=zoneOf(id-1)!=='river';
    if(zone==='river'){if(first){const c=z-PITCH/2;if(c>-6200){E.water.add(J(null,0,-3,c));E.deck.add(J(null,0,1,c));for(const e of[-1,1]){put(E.boat,e*(620+h(1)*260),c+Math.sin(t*.4+id)*20,e*.25,1,Math.sin(tp*1.7+e)*4-8);for(const s of[-1,1]){put(E.lamp,e*(ROAD+66),c+s*(RIVER/2+40),0,1.05);E.pool.add(J(null,e*(ROAD+60),1.6,c+s*(RIVER/2+40)+20,0,0,0,560,1,420))}}}}continue}
    for(const e of[-1,1]){const r=h(e+2),vill=zone==='village';
      if(vill){
        const big=((id%13)+13)%13===(e>0?4:10),x=e*(big?690:590+r*70),yaw=-e*(big?.5:.62+r*.2);put(big?E.chapel:E.house[((id*(e>0?3:5)+(e>0?1:4))%6+6)%6],x,z-20,yaw,big?1.1:1);
        if(z<300&&z>-3600)E.fence.add(J(null,e*(ROAD+34),0,z,0,Math.PI/2,0,1,Math.max(.05,up(z)),1));
        if((id+(e>0))%2===0){put(E.lamp,e*(ROAD+58),z+PITCH*.42,e>0?Math.PI:0,1);E.pool.add(J(null,e*(ROAD+20),1.8,z+PITCH*.42+16,0,0,0,620,1,460))}else if(r>.45)put(E.stall,e*(ROAD+175),z+PITCH*.5,-e*.45);
        E.pool.add(J(null,x-e*150,-5,z+90,0,0,0,760,1,560));
        if(z>-3300)for(let i=0;i<4;i++){const w=h(i*5+e,6),b=h(i+e*3,8);if(w<.14)continue;const y=Math.abs(Math.sin(tp*(5+b*3)+w*20))*(mode==='idle'?3:14);put(E.fan[(w*97|0)%4],e*(ROAD+70+b*36),z-PITCH*(.36-i*.24+(b-.5)*.1),-e*.5+Math.sin(tp*7+w*30)*.08,.94+b*.16,y)}
        const c=h(e,20);if(!big&&c>.4&&z>-2600)for(let i=0;i<3;i++){const a=(t*.22+c+i/3)%1;E.puff.add(J(null,x+e*60+Math.sin(a*5+c*9)*26,400+a*230,z-90,0,0,0,(26+a*46)*Math.min(1,(1-a)*4)))}
        put(E.pine,e*(960+r*160),z+80,r,1.1+r*.3);put(r>.5?E.cypress:E.orange,e*(860+h(9)*60),z-150,r*2,1.05);if(id%4===0)put(E.hillA,e*1420,z,-e*.25,1.2);
      }else{
        put((id&1)?E.hillA:E.hillB,e*(1010+r*240),z-60,-e*.22,1.05);if(((id%LAP)+LAP)%LAP===12&&e>0){put(E.mill,700,z,-.35,1.15);const u=up(z);if(u>.9)E.sails.add(J(null,700-Math.sin(.35)*122,330*1.15,z+Math.cos(.35)*122,0,-.35,tp*.7,1.15))}
        for(let i=0;i<4;i++){const w=h(i*3+e,11),b=h(i*4+e,12);put([E.pine,E.orange,E.orange,E.cypress][(w*89|0)%4],e*(ROAD+130+i*150+w*70),z+(b-.5)*PITCH*.9,w*3,.85+b*.4)}
        if(r>.4)put(E.fan[(r*77|0)%4],e*(ROAD+62),z+60,-e*.5,1,Math.abs(Math.sin(tp*6+r*9))*12);if(id%3===0)put(E.lamp,e*(ROAD+58),z,e>0?Math.PI:0,1),E.pool.add(J(null,e*(ROAD+20),1.8,z+16,0,0,0,620,1,460));
      }
      for(let i=0;i<2;i++){const w=h(i+e*2,14),b=h(i+e*2,15);put([E.bushA,E.bushB,E.rock][(w*53|0)%3],e*(ROAD+(vill?150:52)+w*260),z+(b-.5)*PITCH,-e*.2,.8+b*.5)}}
    const fl=1-clamp(above,0,1);if(fl>.03&&((id%2)+2)%2===0&&zone==='village'&&z<250)E.flags[((id/2)%2+2)%2].add(J(null,0,Math.max(5,435*Math.min(1.04,up(z))*fl),z,0,0,Math.sin(tp*1.4+id)*.005,1,Math.max(.02,Math.min(1,up(z))*fl),1))}
  // fireflies come out at dusk
  const nf=Math.round(80*step(.45,.85,G.tod));for(let i=0;i<nf;i++){const z=-(((hash(i,1)*2600-dist*.9)%2600+2600)%2600)-120;E.fly.add(J(null,(hash(i,2)-.5)*1500+Math.sin(t*.7+i)*50,60+hash(i,3)*330+Math.sin(t*1.1+i*2)*26,z,0,0,0,(2.2+hash(i,4)*2.6)*(.7+.3*Math.sin(t*1.6+i))))}
  E.clouds.forEach((c,i)=>c.rotation.z=Math.sin(tp*.5+i)*.02);
}
const CAM=262;
// 0 = through the bull's eyes, 1 = from above. The camera swoops between the two and can be turned back halfway.
let above=0,aboveV=0;
function rise(dt){const want=st.above?1:0;if(calm.matches){above=want;aboveV=0;return}const w=9;for(let n=Math.max(1,Math.ceil(dt/.012)),h=dt/n;n--;){aboveV+=(w*w*(want-above)-2*w*aboveV)*h;above+=aboveV*h}if(Math.abs(want-above)<.0005&&Math.abs(aboveV)<.005){above=want;aboveV=0}}
function camera(dt){
  rise(dt);
  const c=G.cam,B=G.bull,g=lively(),k=clamp(speed/600,0,1),ph=step0,a=now-toss;
  if(!G.held){const r=Math.exp(-dt*2.2);G.yaw*=r;G.lift*=r}
  const bob=g?Math.sin(ph)*7*k:0,sway=g?Math.sin(ph*.5)*.012*k:0,sx=g?rnd(shake,-shake)*.5:0,sy=g?rnd(shake,-shake)*.5:0,idle=calm.matches?0:Math.sin(now*1.6)*1.2*(1-k),won=mode==='won'?step(.8,2,phaseT):0;
  c.position.set(bx+sx,CAM+bob+idle+sy-won*52,0);c.rotation.set(-.24+G.lift+(g?Math.cos(ph)*.008*k:0)+won*.12,G.yaw-bv*.00022,sway-bv*.00012);
  const up=clamp(above,0,1);
  if(up>0){
    // circles a point just ahead of the bull, then drops in close for the winner
    const near=G.near?1:0,y=lerp(lerp(1060,1180,near),lerp(430,470,near),won)+sy,back=lerp(lerp(860,900,near),lerp(560,640,near),won),zc=lerp(lerp(-430,-400,near),-560,won),cy=lerp(0,110,won),fx=bx*.55*(1-won)+sx,a=G.yaw,p=[fx+Math.sin(a)*back,y,zc+Math.cos(a)*back];
    c.position.set(lerp(c.position.x,p[0],up),lerp(c.position.y,p[1],up),lerp(c.position.z,p[2],up));
    c.rotation.set(lerp(c.rotation.x,-Math.atan2(y-cy,back)+G.lift*.4,up),lerp(c.rotation.y,a,up),c.rotation.z*(1-up))}
  // seen from above the bull stands on the ground at its full size
  const kb=lerp(1,1.4,up);B.all.scale.setScalar(kb);B.all.position.set(bx*(1-kb),-109*up,130*up);B.body.visible=up<.04;B.rear.visible=!B.body.visible;
  G.key.target.position.z=-700+260*up;G.key.position.z=SUN[2]*1350-700+260*up;c.updateMatrixWorld();
  // head: dips before a hit, flicks up after it
  const flick=a>=0&&a<1?Math.sin(Math.min(1,a/.16)*Math.PI/2)*Math.exp(-Math.max(0,a-.16)*5.5):0,am=calm.matches?.35:1;
  B.neck.position.set(bx*1+bv*.012,CAM-(G.near&&up<.04?104:lerp(G.near?104:90,84,up))-won*34*(1-up)+bob*.55-duck*7*am+flick*10*am,lerp(G.near?-146:-118,-118,up));B.neck.rotation.set(.27+Math.cos(ph)*.035*k*(g?1:.4)-duck*.22*am+flick*.5*am,-bv*.0005+(mode==='idle'?Math.sin(now*.7)*.05:0),-bv*.0004+won*Math.sin(now*2)*.05);
  // the blades swing wide on the way in and snap shut on the catch
  // like a claw: the horns swing wide on the way in, clamp shut on the catch, hold, then ease open
  const shut=a>=0&&a<1?step(0,.06,a)*(1-step(.2,.56,a)):0,fid=mode==='idle'&&!calm.matches?Math.max(0,Math.sin(now*1.3)*Math.sin(now*5.2))*.22:0,open=lerp(.02+duck*.34+won*.12+Math.sin(ph)*.03*k-fid,-.62+(shut>.98?Math.sin(now*60)*.012:0),shut);B.blade[0].rotation.z=-open;B.blade[1].rotation.z=open;
  B.ears.forEach((g,i)=>{const e=i?-1:1,tw=mode==='idle'&&!calm.matches?Math.max(0,Math.sin(now*1.1+i*2)-.8)*Math.sin(now*22)*1.2:0;g.rotation.z=e*(-.08+Math.sin(ph+.6)*.2*k+shut*.35+tw)});
  B.body.position.set(bx,CAM-78-won*90+bob*.4,0);
  B.rear.position.set(bx,CAM-78+bob*.4,0);B.rear.rotation.set(Math.sin(ph)*.03*k,-bv*.0003,0);B.hind.forEach((l,i)=>{l.rotation.x=Math.sin(ph+2.4+i*.7)*.85*k});B.tail.rotation.set(-.25-.5*k+Math.sin(ph)*.12*k,Math.sin(now*(calm.matches?0:3.1))*.35,0);
  B.legs.forEach((l,i)=>{const e=i?1:-1,q=ph+i*.9,paw=mode==='intro'&&i?Math.max(0,Math.sin(now*9))*.55:0;l.position.set(bx+e*36,CAM-76-won*110*(1-up)+Math.max(0,Math.cos(q))*14*k,-28);l.rotation.x=Math.sin(q)*.95*k+paw});
}
function paint(t){
  const {R,S,cam,fx,q}=G;if(!q){R.render(S,cam);return}
  const u=fx.u;G.n=(G.n||0)+1;u.time.value=t;u.eye.value.copy(cam.position);u.foc.value=lerp(mode==='won'?560:760,mode==='won'?900:1500,clamp(above,0,1));u.blur.value=0;
  G.vp??=new THREE.Matrix4();G.vq??=new THREE.Matrix4();G.vp.multiplyMatrices(cam.projectionMatrix,cam.matrixWorldInverse);u.inv.value.copy(G.vp).invert();u.prev.value.copy(G.n>1?G.vq:G.vp);G.vq.copy(G.vp);u.mb.value=0;
  R.setRenderTarget(fx.rt);R.clear();R.render(S,cam);fx.glow(R);R.setRenderTarget(null);R.render(fx.sc,fx.cam);
}
/* ---------- the run ---------- */
let F=[],alive=[],pack=[],P=[],swats=[],si=0,words=[],mode='idle',T=30,elp=0,rate=1,paused=false,phaseT=0,shake=0,now=0,champ=null,winner=null,wonShown=false;const HOLD=1.6; // seconds on the last toss before the winner turns round
// every name gets its own look, always the same one. It never changes the odds.
function look4(name){let h=2166136261;for(const c of name.toLowerCase())h=Math.imul(h^c.charCodeAt(0),16777619)>>>0;h=(h^(h>>>13))>>>0;return{big:.93+(h%7)*.022,skin:(h>>>4)%5,hue:(h>>>8)%5,cut:(h>>>12)%3,panic:(h>>>16)%4===0,side:h>>>20&1?1:-1}}
function muster(list){
  T=st.dur;F=list.map((name,i)=>({name,x:0,y:0,d:900,yaw:0,rx:0,rz:0,run:0,col:i%10,...look4(name),seed:rnd(9),hunt:null,jump:null,out:null}));
  alive=F.slice();pack=shuffle(F.slice());P=[];swats=[];si=0;words=[];champ=null;toss=-9;duck=0;bx=bv=0;shake=0;arrange();for(const f of F){f.x=f.lx;f.d=f.ld}
}
// Places in the pack are random. On long lists whoever is next has to be within reach, so they mix into the front crowd with others who are safe for now.
function arrange(){
  pack=pack.filter(f=>!f.out);const soon=new Set();for(let i=si;i<swats.length&&(soon.size<5||i<si+2);i++)for(const f of swats[i].v)soon.add(f);
  const lim=Math.min(pack.length,Math.max(14,Math.ceil(soon.size*1.25)));let a=0;for(let i=lim;i<pack.length;i++)if(soon.has(pack[i])){while(a<lim&&soon.has(pack[a]))a++;if(a>=lim)break;[pack[a],pack[i]]=[pack[i],pack[a]]}
  const n=pack.length,c=n<4?n:clamp(Math.ceil(Math.sqrt(n)*.85),3,8),gap=n>60?88:n>25?125:165;
  pack.forEach((f,i)=>{const r=Math.floor(i/c),m=Math.min(c,n-r*c),q=i%c;f.lx=(q-(m-1)/2)*(m<3?190:470/c)+(r%2?18:-18)+(hash(f.seed,1)-.5)*30;f.ld=(n<4?560:470)+r*gap+(hash(f.seed,2)-.5)*gap*.7});
}
function puff(x,d,n,s){for(let i=0;i<n&&P.length<520;i++){const a=rnd(TAU),v=rnd(330,90)*s;P.push({x,y:rnd(130,80),z:-d,vx:Math.cos(a)*v,vy:rnd(420,120)*s,vz:Math.sin(a)*v-160,l:rnd(1.5,.8),r:rnd(7,3.2),c:Math.random()<.5?'#fbf5e6':COL[Math.random()*10|0],a:rnd(6),g:1})}}
const GAP=.7; // the quickest the bull can strike twice
// The order is already drawn. Work out when each toss lands, and who is in the way. Long lists go several at a time.
function schedule(order,T){
  const n=order.length,m=Math.max(1,Math.min(n-1,Math.floor((T*.9)/GAP))),t0=Math.min(T,Math.max(.95,T*.08)),left=[];
  if(n-1<=m)for(let i=0;i<m;i++)left.push(n-1-i);
  else{let p=n;for(let j=0;j<m;j++){const g=j===m-1?1:Math.round(n*Math.pow(2/n,(j+1)/(m-1)));p=Math.min(p-1,Math.max(g,m-j));left.push(p)}}
  // singles thin out as the pack shrinks; the last one lands exactly on the timer
  const l=Math.log(n),at=left.map((p,j)=>m===1?T:n-1<=m?lerp(t0,T,.6*(1-Math.log(p)/l)+.4*j/(m-1)):lerp(t0,T,j/(m-1)));at[m-1]=T;
  for(let j=m-2;j>=0;j--)at[j]=Math.min(at[j],at[j+1]-GAP);for(let j=0;j<m-1;j++)at[j]=Math.max(at[j],j?at[j-1]+GAP*.9:Math.min(.75,T*.15));
  let k=0;const hits=left.map((p,j)=>{const v=order.slice(k,n-p);k=n-p;return{t:at[j],v}});
  // charges that miss, to fill the quiet stretches
  swats=[];let last=0;for(const h of hits){let t=last+rnd(3,1.7);while(t<h.t-1.25){swats.push({t,v:[],miss:true});t+=rnd(3.4,1.9)}swats.push(h);last=h.t}si=0;
}
function aimAt(s){
  s.set=true;const near=alive.filter(f=>f.d<1500&&!f.hunt),lead=s.miss?near[pick(near.length||1)]:s.v[0];if(s.miss){s.dodge=lead;if(!lead)return}
  const g=s.v.length;s.x=clamp(lead.x*.75,-165,165);(s.miss?[lead]:s.v).forEach((f,i)=>f.hunt={t:s.t,x:s.miss?s.x*1.05:s.x+(g>1?rnd(150,-150):rnd(26,-26)),d:s.miss?205:g>1?rnd(150+Math.min(330,g*5),150):158,from:elp})
}
const WORDS=['SNIP!','¡OLÉ!','BOING!','¡ZAS!','SNIP!','WHEEE!','¡AY!'];
function strike(s){
  const say=document.createElement('p');
  if(s.miss){const f=s.dodge;whoosh(.3);if(f&&!f.out&&f.hunt){f.jump={t:now,side:f.x>s.x?1:-1,x:f.x};f.hunt=null;say.textContent=`${f.name} jumps clear`}}
  else{const g=s.v.length;toss=now;bonk();yelp();if(lively())shake=Math.min(9,5+g*.4);s.v.forEach((f,i)=>{if(f.hunt){f.x=f.hunt.x;f.d=f.hunt.d}f.hunt=f.jump=null;const kind=['plane','ball','flat'][pick(g>12?2:3)],e=f.x>s.x?1:-1;
      f.out={t:now,kind,fold:0,grow:0,many:g>6,pitch:-.35,yaw:Math.PI,roll:0,e};f.vx=(f.x-s.x)*1.1+rnd(110,20)*e;f.vy=rnd(790,640);f.vd=rnd(330,190);f.wx=rnd(9,5)*(Math.random()<.5?1:-1);f.wz=rnd(5,-5);if(f.li)f.li.className='out'});
    puff(s.x,170,Math.min(60,16+g*4),1);for(let i=0;i<5;i++)stars.push({x:s.x+rnd(50,-50),y:rnd(190,110),d:175,vx:rnd(260,-260),vy:rnd(420,180),t:now,a:rnd(6)});
    alive=alive.filter(f=>!f.out);say.textContent=g===1?`${s.v[0].name} is snipped`:`${g} runners snipped`;
    const ul=$('roster');for(const f of s.v)if(f.li)ul.append(f.li);words.push({x:s.x,t:rt,w:WORDS[pick(WORDS.length)],big:alive.length===1})}
  if(say.textContent){$('feed').append(say);while($('feed').children.length>4)$('feed').firstChild.remove()}
  si++;arrange();si--;
}
let stars=[];
function sim(dt,t){
  const go=mode==='hunt'||mode==='won'&&phaseT<.9,want=go?(lively()?640:calm.matches?240:480):0;speed+=(want-speed)*(1-Math.exp(-dt*(go?2.6:2.2)));dist+=speed*dt;step0+=dt*(2+speed*.0185)*(speed>8?1:0);
  // steer at whoever is next
  const s=swats[si],lead=s?.set?(s.t-elp)/rate:9,tx=mode==='hunt'&&s?.set&&lead<1?s.x:mode==='won'?0:Math.sin(t*.5)*26*clamp(speed/500,0,1),ox=bx;bx+=(tx-bx)*(1-Math.exp(-dt*(lead<1?6.5:1.6)));bv+=((bx-ox)/Math.max(dt,1e-3)-bv)*(1-Math.exp(-dt*8));
  duck+=((lead<.4&&mode==='hunt'?1:0)-duck)*(1-Math.exp(-dt*12));
  for(const f of F){
    if(f.out){const o=f.out,a=t-o.t;if(a>4.2)continue;
      if(a>.42&&o.fold<1){if(!o.fold)paper(.22);o.fold=Math.min(1,o.fold+dt/.28)}
      if(o.fold>=1)o.grow=Math.min(1,o.grow+dt/.16);
      if(o.fold<1||o.kind==='ball'){f.vy-=1050*dt;f.rx+=f.wx*dt;f.rz+=f.wz*dt}
      if(o.kind==='flat'&&o.fold>0){ // a sheet of paper on the breeze
        f.vy+=(Math.min(f.vy,-95)-f.vy)*Math.min(1,dt*2.4);f.vx+=(Math.cos(a*3.4)*230*o.e-f.vx)*Math.min(1,dt*3);f.vd+=(-90-f.vd)*Math.min(1,dt*1.1);f.rx=lerp(f.rx,-1.05+Math.sin(a*3.4)*.35,Math.min(1,dt*4));f.rz=lerp(f.rz,Math.sin(a*3.4)*.6*o.e,Math.min(1,dt*4));if(f.y<-60){f.y=-60;f.vy=0}}
      if(o.kind==='plane'&&o.fold>=1){const b=a-.7;f.vy+=(170-f.vy)*Math.min(1,dt*1.6);f.vd+=(560-f.vd)*Math.min(1,dt*1.5);f.vx+=(o.e*(120+Math.sin(b*1.7)*260)-f.vx)*Math.min(1,dt*1.3);o.yaw=Math.PI-Math.atan2(f.vx,f.vd+240);o.roll=lerp(o.roll,clamp(f.vx*.003,-.8,.8),Math.min(1,dt*4));o.pitch=-Math.atan2(f.vy,560)*.8}
      if(o.kind==='ball'&&f.y<26&&f.vy<0&&o.fold>=1){f.y=26;f.vy*=-.55;f.wx*=.8;f.vd=Math.min(f.vd,-speed*.45);if(a<3)play('paper',.12)}
      f.x+=f.vx*dt;f.y+=f.vy*dt;f.d+=f.vd*dt;continue}
    const going=mode==='hunt'||mode==='won';f.run+=((going&&!f.cheer?1:0)-f.run)*(1-Math.exp(-dt*5));
    let gx=f.lx+Math.sin(t*.7+f.seed*3)*16,gd=f.ld+Math.sin(t*.5+f.seed*5)*34*f.run,k=1-Math.exp(-dt*2.1);
    if(mode==='won'&&f===champ){const q=step(.9,1.6,phaseT);gx=lerp(f.x,0,q);gd=lerp(620,300,step(.7,2,phaseT));k=1-Math.exp(-dt*3.4);f.cheer=phaseT>1.9;f.crown=phaseT>1.75}
    else if(f.hunt){const h=f.hunt,left=Math.max(0,(h.t-elp)/rate);k=1-Math.exp(-dt*clamp(3.4/(left+.03),2,60));gx=h.x;gd=h.d+left*70}
    if(f.jump){const a=(t-f.jump.t)/.75;if(a>=1){f.jump=null;f.y=0}else{f.y=Math.sin(a*Math.PI)*92;gx=clamp(f.jump.x+f.jump.side*230,-255,255);gd=300;k=1-Math.exp(-dt*5)}}else f.y=0;
    f.x+=(gx-f.x)*k;f.d+=(gd-f.d)*k;
    const face=mode==='idle'||mode==='intro'||mode==='won'&&phaseT>1.25?0:Math.PI*f.side;f.yaw+=(face-f.yaw)*(1-Math.exp(-dt*6));
  }
}
function battle(real){
  elp=Math.min(T,elp+real*rate);
  for(let g=0;g<60;g++){const s=swats[si];if(!s)break;const p=swats[si-1];
    if(!s.set&&s.t-elp<Math.max(.95,0)*rate&&(!p||elp-p.t>.12*rate||s.t<=elp))aimAt(s);
    if(s.t>elp)break;if(!s.set)aimAt(s);strike(s);si++}
  const s=swats[si];if(s?.set&&!s.w&&(s.t-elp)/rate<.16){s.w=true;whoosh(.25)}
}
function victory(){
  mode='won';phaseT=0;wonShown=false;champ=winner;$('ctl').hidden=true;fanfare();
  st.log.push({name:champ.name,of:F.length,removed:false});save();
}
function start(){
  let list=names();const er=$('err');er.hidden=true;
  if(list.length<2){er.textContent=list.length?'Only one name left. Add at least one more to play.':'Add at least two names first.';er.hidden=false;if(document.fullscreenElement||!$('win').hidden){$('msg').textContent=er.textContent;$('msg').hidden=false}return}
  list=list.slice(0,MAX);audio();readTime();elp=0;rate=1;paused=false;$('pause').textContent='Pause';muster(list);
  const order=shuffle(F.slice());schedule(order,T);winner=order.at(-1); // the whole order is drawn here, every name with the same chance
  const ul=$('roster');ul.textContent='';for(const f of F){f.li=document.createElement('li');f.li.textContent=f.name;ul.append(f.li)}
  $('feed').textContent='';$('win').hidden=true;$('hud').hidden=false;$('setup').hidden=true;$('fight').hidden=false;$('ctl').hidden=true;
  mode='intro';phaseT=0;lastN=0;lastTick=99;duelled=false;save();
  if(innerWidth<900)(window.frameElement||$('stage')).scrollIntoView({block:'start',behavior:calm.matches?'auto':'smooth'});
}
let lastN=0;
function showWin(){
  wonShown=true;$('hud').hidden=true;$('setup').hidden=false;$('fight').hidden=true;$('feed').textContent='';
  $('win').hidden=false;$('wround').textContent=`Round ${st.log.length} winner`;$('wname').textContent=champ.name;winButtons();draw();
}
function winButtons(){
  const e=st.log.at(-1),n=names().length;if(!e)return;
  $('drop').textContent=e.removed?'Put winner back':'Remove winner';$('drop').className=e.removed?'':'go';$('again').className=e.removed?'go':'';
  $('again').textContent=e.removed?`Start round ${st.log.length+1}`:'Run again';
  $('msg').hidden=!e.removed;$('msg').textContent=`${e.name} is off the list. ${n} ${n===1?'name':'names'} left.`;
}
function toggleOut(e){
  const a=names();
  if(e.removed){a.splice(Math.min(e.at??a.length,a.length),0,e.name);e.removed=false}
  else{const i=a.indexOf(e.name);if(i>=0)a.splice(i,1);e.at=i<0?a.length:i;e.removed=true}
  st.text=a.join('\n');$('names').value=st.text;$('err').hidden=true;save();draw();winButtons();
}

/* ---------- frame ---------- */
const fmt=s=>{s=Math.ceil(s-1e-6);return Math.floor(s/60)+':'+String(s%60).padStart(2,'0')};
function shout(t){const s=$('shout');s.hidden=!t;s.textContent=t||''}
let prev=0,avg=16;
// drop the resolution a notch when a device can't keep up
function tune(real){if(!G||document.hidden||real>.5)return;avg+=(real*1000-avg)*.04;if(avg>30&&G.ratio>.75&&(G.slow+=real)>1.5){G.ratio=Math.max(.75,G.ratio*.75);G.slow=0;avg=20;resize()}}
function frame(ms){
  requestAnimationFrame(frame);const t=ms/1000,real=Math.min(t-prev,3600);prev=t;tune(real);
  const dt=Math.min(real,.05);
  if(!paused){
    rt+=real;phaseT+=real;now+=Math.min(real,.25);
    if(mode==='intro'){const n=3-Math.floor(phaseT/.75);if(n!==lastN){lastN=n;if(n>0){shout(n);drum(0,.5);if(n===3)snort(.6);else paper(.4)}else{mode='hunt';phaseT=0;shout('Run!');horn();$('ctl').hidden=false}}}
    else if(mode==='hunt'){if(phaseT>.8&&!$('shout').hidden)shout('');battle(real)}
    if(mode==='won'){
      if(phaseT>HOLD+.5&&!wonShown)showWin();
      if(phaseT>HOLD&&!calm.matches&&P.length<240)for(let i=0;i<2;i++)P.push({x:rnd(330,-330),y:rnd(520,400),z:-rnd(720,170),vx:rnd(30,-30),vy:rnd(-55,-105),vz:0,l:7,r:rnd(6.5,3.6),c:COL[Math.random()*10|0],a:rnd(6),g:0});
    }
    const n=Math.min(6,Math.ceil(real/.034))||1,h=Math.min(real/n,.04);if(!(mode==='idle'&&calm.matches))for(let i=0;i<n;i++)sim(h,now);
    if(mode==='hunt'&&elp>=T&&alive.length===1)victory();
    for(const p of P){p.l-=dt;if(p.g){p.vy+=(-120-p.vy)*Math.min(1,dt*2.6);p.vx*=1-dt*1.5;p.z+=speed*dt*.5}p.x+=(p.vx+Math.sin(now*3+p.a)*26)*dt;p.y+=p.vy*dt;p.z+=p.vz*dt}
    P=P.filter(p=>p.l>0&&p.y>2&&p.z<-95);words=words.filter(w=>rt-w.t<.75);shake*=1-Math.min(1,dt*9);
  }
  music();
  render(now,dt);hud();
}
const cut=s=>s.length>16?s.slice(0,15)+'…':s;
let m4,co,v3;
function render(t,dt){
  if(!G||!G.live)return;m4??=new THREE.Matrix4();co??=new THREE.Color();v3??=V(0,0,0);eu??=new THREE.Euler();qu??=new THREE.Quaternion();va??=V(0,0,0);vb??=V(0,0,0);pi=0;
  frameDt=dt;camera(dt);scenery(t);
  // from above, runners still lying in the street would cover the winner
  for(const f of F)if(mode!=='won'||f===champ||f.out&&!(above>.5&&phaseT>.8))pose(f,t);
  const tp=Math.floor(t*POSES)/POSES;
  for(const p of P)G.chip.add(J(null,p.x,p.y,p.z,tp*5+p.a,tp*3+p.a,p.a,p.r),co.set(p.c));
  stars=stars.filter(s=>t-s.t<.9);for(const s of stars){const a=t-s.t;G.star.add(J(null,s.x+s.vx*a,s.y+s.vy*a-500*a*a,-s.d-60*a,0,Math.sin(tp*5+s.a)*.6,tp*4+s.a,1.25*(1-(a/.9)**3)))}
  G.all??=(function all(o){return!o?[]:o.flush?[o]:Array.isArray(o)||o.constructor===Object?Object.values(o).flatMap(all):[]})([G.p,G.chip,G.star,...Object.values(G.env).filter(v=>v?.flush||Array.isArray(v)&&v[0]?.flush)]);for(const q of G.all)q.flush();
  paint(t);
  // paper name tags and lettering, drawn flat on top so they stay sharp
  ctx.setTransform(D,0,0,D,0,0);ctx.clearRect(0,0,W,H);ctx.textAlign='center';ctx.lineJoin='round';
  if(mode!=='won'||phaseT<HOLD){const tags=[],lim=F.length<=60||alive.length<=60?3000:900;
    for(const f of F){if(f.d>lim||f.d<60||f.out&&(t-f.out.t>2.6||f.out.many))continue;v3.set(f.x,f.y+(f.out&&f.out.fold>=1?52:212*f.big),-f.d).project(G.cam);if(v3.z>1||Math.abs(v3.x)>1.05||Math.abs(v3.y)>1.15)continue;tags.push([f.d,(v3.x+1)*W/2,(1-v3.y)*H/2,f])}
    tags.sort((a,b)=>a[0]-b[0]);tags.length=Math.min(tags.length,70);const put=[];for(const g of tags){const f=g[3],s=lerp(clamp(H*17/g[0],11,19),clamp(H*.021,11,17),clamp(above,0,1));ctx.font=`700 ${s}px "Barlow",system-ui,sans-serif`;const w=ctx.measureText(cut(f.name)).width+s*.9,h=s*1.42;let y=g[2]-h*.6,n=0;if(lim<3000&&!f.out&&put.some(p=>Math.abs(p[0]-g[1])<(p[2]+w)/2&&Math.abs(p[1]-y)<(p[3]+h)/2)){g[4]=0;continue}if(!f.out)while(n++<7&&put.some(p=>Math.abs(p[0]-g[1])<(p[2]+w)/2+2&&Math.abs(p[1]-y)<(p[3]+h)/2+1))y-=h*.6;put.push([g[1],y,w,h]);const up=g[2]-h*.6-y;f.up=f.out?0:lerp(f.up??up,up,Math.min(1,dt*7));g[2]-=f.up;g.push(s,w,h)}tags.reverse();ctx.textBaseline='middle';
    for(const [,x,y,f,s,w,h] of tags){if(!s)continue;const n=cut(f.name);ctx.font=`700 ${s}px "Barlow",system-ui,sans-serif`;ctx.save();ctx.translate(x,Math.max(h,y-h*.6));ctx.rotate((hash(f.seed,4)-.5)*.09);ctx.fillStyle='#1d254855';ctx.fillRect(-w/2+2,-h/2+3,w,h);ctx.fillStyle=f.out?COL[f.col]:'#fffaf0';ctx.fillRect(-w/2,-h/2,w,h);ctx.fillStyle=COL[f.col];ctx.fillRect(-w/2,h/2-2.5,w,2.5);ctx.fillStyle=f.out&&f.col!==2?'#fff':'#1d2548';ctx.fillText(n,0,.5);ctx.restore()}ctx.textBaseline='alphabetic'}
  if(lively())for(const w of words){const a=rt-w.t;v3.set(w.x,250,-300).project(G.cam);const hi=above>.5,x=hi?W*(G.near?.76:.74):clamp((v3.x+1)*W/2,W*.22,W*.78),y=H*(hi?.66:.34)-a*30,z=Math.min(W*.15,H*.17)*(hi?.72:1)*(w.big?1.2:.85)*(1+.45*Math.exp(-a*20));ctx.save();ctx.globalAlpha=clamp((.75-a)*6,0,1);ctx.translate(x,y);ctx.font=`${z}px Anton,Impact,sans-serif`;ctx.textBaseline='middle';
    // each letter is its own cut-out
    const L=[...w.w],ws=L.map(c=>ctx.measureText(c).width+z*.05),tw=ws.reduce((a,b)=>a+b,0);let q=-tw/2;L.forEach((c,i)=>{ctx.save();ctx.translate(q+ws[i]/2,(i%2?-1:1)*z*.05);ctx.rotate((hash(i,w.w.length)-.5)*.24);ctx.lineWidth=z*.2;ctx.strokeStyle='#1d254866';ctx.strokeText(c,z*.035,z*.06);ctx.strokeStyle='#fffaf0';ctx.strokeText(c,0,0);ctx.fillStyle=['#e2453c','#2f74e0','#f07f22','#1fa564'][i%4];ctx.fillText(c,0,0);ctx.restore();q+=ws[i]});ctx.restore();ctx.textBaseline='alphabetic'}
}
function set(id,v){const e=$(id);if(e.textContent!==v)e.textContent=v}
function hud(){
  const run=mode!=='idle',left=run?T-elp:st.dur;
  set('clock',fmt(left));$('bar').firstChild.style.transform=`scaleX(${run?left/T:1})`;$('hud').classList.toggle('last',mode==='hunt'&&left<=5);
  const n=alive.length;set('left',!run?`${n} ${n===1?'runner':'runners'} ready`:n===2&&mode==='hunt'?'Final two':`${n} still running`);
  if(run)set('rhead',`${n} of ${F.length} still running`);
}

/* ---------- panel ---------- */
const PRE=[[10,'10 s'],[20,'20 s'],[30,'30 s'],[60,'1 min'],[120,'2 min'],[300,'5 min']];
function save(){try{localStorage.setItem(KEY,JSON.stringify(st));localStorage.setItem(SHARED,st.text)}catch{}}
function readTime(){st.dur=clamp(Math.round((+$('mins').value||0)*60+(+$('secs').value||0)),5,3600);showTime()}
function showTime(){$('mins').value=Math.floor(st.dur/60);$('secs').value=st.dur%60;marks()}
function marks(){for(const b of $('pre').children)b.setAttribute('aria-pressed',+b.dataset.s===st.dur)}
function draw(){ // everything in the side panel
  const a=names(),dup=a.length-new Set(a).size;set('count',`Names (${a.length})`);
  set('hint',a.length>MAX?`Only the first ${MAX.toLocaleString()} names will play.`:dup?`${dup} repeated ${dup===1?'name':'names'}. Each copy runs, so repeats have a better chance.`:st.text===SAMPLE?'Sample names. Paste your own list over them.':'One name per line.');
  $('dedupe').hidden=!dup;$('start').textContent=st.log.length?`Start round ${st.log.length+1}`:'Start running';
  $('hist').hidden=!st.log.length;const ol=$('log');ol.textContent='';
  st.log.map((e,i)=>[e,i]).reverse().forEach(([e,i])=>{const li=document.createElement('li'),d=document.createElement('div'),b=document.createElement('b'),s=document.createElement('span');
    b.textContent=e.name;s.textContent=`Round ${i+1}, outran ${e.of-1}${e.removed?', removed from list':''}`;d.append(b,s);li.append(d);
    if(e.removed){const x=document.createElement('button');x.className='link';x.textContent='Put back';x.onclick=()=>toggleOut(e);li.append(x)}ol.append(li)});
}
function preview(){if(mode==='idle'){elp=0;muster(names().slice(0,MAX))}}
function toIdle(){if(mode==='won'&&wonShown){mode='idle';$('win').hidden=true;$('hud').hidden=false;preview()}}
let deb=0;
$('names').addEventListener('input',()=>{st.text=$('names').value.slice(0,LIMIT);$('err').hidden=true;save();draw();clearTimeout(deb);deb=setTimeout(()=>{toIdle();preview()},250)});
$('names').addEventListener('focus',()=>{if(st.text===SAMPLE)$('names').select()});
function setText(t){st.text=t;$('names').value=t;save();draw();toIdle();preview()}
$('clear').onclick=()=>{setText('');$('names').focus()};
$('dedupe').onclick=()=>setText([...new Set(names())].join('\n'));
$('pre').append(...PRE.map(([s,l])=>{const b=document.createElement('button');b.textContent=l;b.dataset.s=s;b.onclick=()=>{st.dur=s;showTime();save()};return b}));
for(const i of['mins','secs']){$(i).addEventListener('input',()=>{st.dur=clamp(Math.round((+$('mins').value||0)*60+(+$('secs').value||0)),5,3600);marks();save()});$(i).addEventListener('change',readTime)}
$('start').onclick=$('again').onclick=start;
$('drop').onclick=()=>{const e=st.log.at(-1);toggleOut(e);e.removed?farewell():welcome()};
function pause(){if(mode!=='hunt')return;paused=!paused;$('pause').textContent=paused?'Resume':'Pause';shout(paused?'Paused':'')}
$('pause').onclick=pause;
$('skip').onclick=()=>{if(mode!=='hunt')return;if(paused)pause();rate=Math.max(1,(T-elp)/2)};
function sound(on){st.sound=on;$('muted').setAttribute('aria-pressed',on);$('vol').value=Math.round((on?st.vol:0)*100);if(ac)master.gain.setTargetAtTime(level(),ac.currentTime,.02);save()}
$('vol').addEventListener('input',()=>{const v=$('vol').value/100;if(v)st.vol=v;audio();sound(v>0)});
$('vol').addEventListener('change',()=>{if(mode!=='hunt')tick(1)});
$('drums').addEventListener('change',()=>{st.drums=$('drums').checked;save()});
if(calm.matches){$('action').disabled=true;$('actionnote').textContent='Off because this device is set to reduce motion.'}
function view(on){st.above=on;$('view').setAttribute('aria-pressed',on);$('above').checked=on;save()}
$('view').onclick=()=>view(!st.above);$('above').addEventListener('change',()=>view($('above').checked));
$('action').addEventListener('change',()=>{st.action=$('action').checked;save()});
$('test').onclick=()=>{audio();if(!st.sound)sound(true);horn();setTimeout(()=>whoosh(.3),1000);setTimeout(bonk,1150)};
$('muted').onclick=()=>{audio();sound(!st.sound)};
const full=()=>{(document.fullscreenElement?document.exitFullscreen():$('stage').requestFullscreen()).catch(()=>{})};
if(document.fullscreenEnabled)$('full').onclick=full;else $('full').hidden=true;
$('copy').onclick=async()=>{const b=$('copy');try{await navigator.clipboard.writeText(st.log.map((e,i)=>`Round ${i+1}: ${e.name}`).join('\n'));b.textContent='Copied'}catch{b.textContent='Copy failed'}setTimeout(()=>b.textContent='Copy',1500)};
$('wipe').onclick=()=>{st.log=[];save();draw();toIdle()};
addEventListener('keydown',e=>{if(e.target.closest('input,textarea,button')||e.metaKey||e.ctrlKey||e.altKey)return;const k=e.key.toLowerCase();if(k===' '){e.preventDefault();pause()}else if(k==='m')sound(!st.sound);else if(k==='v')view(!st.above);else if(k==='f'&&document.fullscreenEnabled)full()});

let booted=false;
// Saved data is checked field by field, so a damaged or tampered value can never reach the game.
const SHARED='lns-names',LIMIT=200000;
function restore(){
  let d={},t=null;try{d=JSON.parse(localStorage.getItem(KEY))||{};t=localStorage.getItem(SHARED)}catch{}
  const own=k=>Object.hasOwn(d,k)?d[k]:undefined,bool=k=>{if(typeof own(k)==='boolean')st[k]=own(k)},num=(k,a,b)=>{if(Number.isFinite(own(k)))st[k]=clamp(own(k),a,b)};
  if(typeof own('text')==='string')st.text=own('text').slice(0,LIMIT);if(t!==null)st.text=t.slice(0,LIMIT);
  num('dur',5,3600);st.dur=Math.round(st.dur);num('vol',.01,1);for(const k of['sound','drums','action','above'])bool(k);if(['auto','0','1','2'].includes(own('gfx')))st.gfx=own('gfx');
  st.log=(Array.isArray(own('log'))?own('log'):[]).slice(-200).filter(e=>e&&typeof e.name==='string').map(e=>({name:e.name.slice(0,200),of:clamp(e.of|0,2,1000),removed:e.removed===true,...(Number.isInteger(e.at)?{at:clamp(e.at,0,100000)}:{})}));
}
function boot(){
  if(booted)return;booted=true;
  restore();
  $('names').value=st.text;showTime();st.vol=clamp(+st.vol||.8,.01,1);$('drums').checked=st.drums!==false;$('action').checked=st.action&&!calm.matches;view(st.above);above=st.above?1:0;sound(st.sound);draw();resize();preview();
  const ro=new ResizeObserver(resize);ro.observe($('stage'));
  requestAnimationFrame(ms=>{prev=ms/1000;frame(ms)});
  $('gfx').value=st.gfx??'auto';load3d();
}
const wait=ms=>new Promise(r=>setTimeout(r,ms)),within=(p,ms)=>Promise.race([p,wait(ms).then(()=>{throw new Error('timed out')})]);
// Only this one file, from this site, can ever be loaded by the game.
const FILES={three:'../vendor/three-0.160.0.min.js'},local=window.trustedTypes?.createPolicy('local-files',{createScriptURL:k=>{if(!Object.hasOwn(FILES,k))throw new TypeError('blocked');return FILES[k]}})??{createScriptURL:k=>FILES[k]};
function script(k){return new Promise((ok,no)=>{const e=document.createElement('script');e.src=local.createScriptURL(k);e.onload=ok;e.onerror=()=>no(new Error('a game file did not load'));document.head.append(e)})}
// The level being tried is written down first, so if the page crashes the next visit starts one level lower.
const GFX='bulls-gfx-1',mem={get(){try{return JSON.parse(localStorage.getItem(GFX))||{}}catch{return{}}},set(v){try{localStorage.setItem(GFX,JSON.stringify(v))}catch{}}};
const say=t=>{$('no3d').hidden=!t;$('no3d').textContent=t};
async function load3d(){
  $('start').disabled=true;say('Unfolding the street…');
  try{
    await wait(60);const was=mem.get();let drop=(was.drop||0)+(was.trying?1:0);
    if(!window.THREE)await within(script('three'),45000);
    const top=st.gfx==null||st.gfx==='auto'?(phone?1:2):+st.gfx;
    for(let q=Math.max(0,top-drop);;q--){
      mem.set({drop:top-q,trying:true});say(q?'Folding the paper…':'Cutting out the runners…');await wait(60);
      try{
        world(q);resize();let bad='';G.R.debug.onShaderError=(gl,p,v,f)=>{bad=gl.getShaderInfoLog(f)||gl.getShaderInfoLog(v)||'shader error'};
        const {R,S,cam,fx}=G,jobs=[];if(R.compileAsync){R.setRenderTarget(q?fx.rt:null);jobs.push(R.compileAsync(S,cam));for(const p of fx?.scenes||[])jobs.push(R.compileAsync(p,fx.cam));R.setRenderTarget(null);if(fx)jobs.push(R.compileAsync(fx.sc,fx.cam))}
        await within(Promise.all(jobs),25000).catch(()=>{});
        G.live=true;render(now,.016);if(bad)throw new Error(bad);
        if(q&&flatPicture())throw new Error('blank picture');
        G.level=q;break;
      }catch(e){console.warn('Graphics level',q,'failed:',e);reset3d();if(!q)throw e}
    }
    say('');const g=G;setTimeout(()=>{if(G===g)mem.set({drop:top-g.level})},5000);
  }catch(e){reset3d();mem.set({});console.warn(e);say(`The 3D street couldn't start (${String(e.message||e).slice(0,120)}). The draw still works: press Start.`)}
  $('start').disabled=false;
}
function flatPicture(){const gl=G.R.getContext(),w=gl.drawingBufferWidth,b=new Uint8Array(w*4);gl.readPixels(0,gl.drawingBufferHeight>>1,w,1,gl.RGBA,gl.UNSIGNED_BYTE,b);for(let i=4;i<b.length;i+=4)if(Math.abs(b[i]-b[0])>12)return false;return true}
function reset3d(){const g=G;G=null;try{g?.R.dispose();g?.R.forceContextLoss()}catch{}const o=$('gl'),n=o.cloneNode();o.replaceWith(n)}
$('gfx').addEventListener('change',()=>{st.gfx=$('gfx').value;save();mem.set({});reset3d();load3d()});
addEventListener('pagehide',()=>{const v=mem.get();if(v.trying)mem.set({drop:v.drop})}); // leaving early is not a crash
boot();
}


