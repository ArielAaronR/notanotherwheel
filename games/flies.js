{
const $=id=>document.getElementById(id), cv=$('cv'), ctx=cv.getContext('2d'), TAU=Math.PI*2;
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v)), rnd=(a=1,b=0)=>b+Math.random()*(a-b), lerp=(a,b,t)=>a+(b-a)*t;
const calm=matchMedia('(prefers-reduced-motion:reduce)');
const MAX=1000, KEY='flies-v1';
const SAMPLE='Rocco,Tess,Big Lou,Marisol,Dutch,Ivy,Bruno,Joanie,Sonny,Pepper,Duke,Lucille'.split(',').join('\n');
// saved: text = the name box, dur = seconds, log = finished rounds
const st={text:SAMPLE,dur:30,log:[],sound:true,vol:.8,drums:true,action:true};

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

/* ---------- sound (all synthesised, no audio files) ---------- */
let ac,master,hall,buzzGain,buzzTone,noise,claps,nextBeat=0,beat=0,lastTick=99,duelled=false;const gate={};
const every=(k,ms)=>{const n=performance.now();if(n-(gate[k]||0)<ms)return false;gate[k]=n;return true}; // stops big fights piling up
const level=()=>st.sound?Math.pow(st.vol,1.5)*1.1:0;
function buffer(sec,fn){const b=ac.createBuffer(1,ac.sampleRate*sec|0,ac.sampleRate);fn(b.getChannelData(0),ac.sampleRate);return b}
function audio(){
  if(ac){if(ac.state!=='running')ac.resume?.();return}
  try{
    ac=new (window.AudioContext||window.webkitAudioContext)();
    master=ac.createGain();master.gain.value=level();const lim=ac.createDynamicsCompressor();lim.threshold.value=-12;lim.ratio.value=8;lim.attack.value=.003;lim.release.value=.18;const out=ac.createGain();out.gain.value=.78;master.connect(lim).connect(out).connect(ac.destination);
    noise=buffer(3,d=>{for(let i=0;i<d.length;i++)d[i]=Math.random()*2-1});
    hall=ac.createConvolver();hall.buffer=buffer(.7,d=>{for(let i=0;i<d.length;i++)d[i]=(Math.random()*2-1)*Math.pow(1-i/d.length,4)});const wet=ac.createGain();wet.gain.value=.14;hall.connect(wet).connect(master);
    claps=buffer(5,(d,r)=>{for(let c=0;c<1500;c++){const at=Math.random()*(d.length-900)|0,v=rnd(.32,.06),l=rnd(.006,.002)*r;for(let i=0;i<900;i++)d[at+i]+=(Math.random()*2-1)*v*Math.exp(-i/l)}});
    // the swarm: a few detuned wings, kept low and soft
    buzzGain=ac.createGain();buzzGain.gain.value=0;const lp=ac.createBiquadFilter();lp.type='bandpass';lp.frequency.value=620;lp.Q.value=.6;lp.connect(buzzGain).connect(master);buzzTone=[172,181,194,233].map(f=>{const o=ac.createOscillator(),g=ac.createGain();o.type='sawtooth';o.frequency.value=f;g.gain.value=.25;o.connect(g).connect(lp);o.start();return o});
  }catch{ac=null}
}
const on=()=>ac&&st.sound&&st.vol>0;
function env(vol,len,at,atk=.004,echo=true){const g=ac.createGain(),t=ac.currentTime+at;g.gain.setValueAtTime(.0001,t);g.gain.linearRampToValueAtTime(vol,t+atk);g.gain.exponentialRampToValueAtTime(.0001,t+Math.max(len,atk+.01));g.connect(master);if(echo)g.connect(hall);return[g,t]}
function tone(type,f0,f1,len,vol,at=0,atk,echo){
  if(!on())return;const [g,t]=env(vol,len,at,atk,echo),o=ac.createOscillator();o.type=type;o.frequency.setValueAtTime(f0,t);o.frequency.exponentialRampToValueAtTime(f1,t+len);o.connect(g);o.start(t);o.stop(t+len+.03);
}
function hiss(type,f0,f1,q,len,vol,at=0,atk,echo,src=noise){
  if(!on())return;const [g,t]=env(vol,len,at,atk,echo),s=ac.createBufferSource(),b=ac.createBiquadFilter();s.buffer=src;b.type=type;b.Q.value=q;b.frequency.setValueAtTime(f0,t);b.frequency.exponentialRampToValueAtTime(f1,t+len);s.connect(b).connect(g);s.start(t,Math.random()*1.2);s.stop(t+len+.03);
}
// a crowd of voices: detuned buzzes shaped by a vowel
function voices(n,lo,hi,bend,len,vol,vowel=700,at=0){
  if(!on())return;const [g,t]=env(vol,len,at,len*.18),b=ac.createBiquadFilter();b.type='bandpass';b.frequency.value=vowel;b.Q.value=.9;b.connect(g);
  for(let i=0;i<n;i++){const o=ac.createOscillator(),f=rnd(hi,lo),d=rnd(.12);o.type='sawtooth';o.frequency.setValueAtTime(f,t+d);o.frequency.linearRampToValueAtTime(f*bend*rnd(1.05,.95),t+len);o.connect(b);o.start(t+d);o.stop(t+len+.03)}
}
const whoosh=(v=.2)=>{if(every('whoosh',90))hiss('bandpass',500,2300,1.3,.16,v,0,.09,false)};
const drum=(at=0,v=.8)=>{tone('sine',140,62,.24,v,at,.002);hiss('lowpass',900,200,.7,.04,v*.35,at,.001)};
const snap=(at,v)=>hiss('bandpass',2300,1700,2.6,.05,v,at,.001);
const bar=(f,at=0,v=.2)=>{tone('sine',f,f*.998,.42,v,at,.002);tone('sine',f*3.93,f*3.9,.09,v*.35,at,.001);tone('triangle',f*2,f*1.99,.12,v*.18,at,.001)};
const pluck=(f,at,v)=>{tone('triangle',f,f*.99,.26,v,at,.003);tone('sine',f*2,f*1.99,.1,v*.3,at,.002)};
const smack=(v=1)=>{hiss('highpass',2600,1500,.6,.05,v*.9,0,.001);hiss('lowpass',2200,260,.8,.12,v*.9,0,.001);tone('sine',190,58,.17,v*.8,0,.001);tone('triangle',330,120,.06,v*.4,0,.001)};
const zip=(v=.1)=>{if(every('zip',200)){tone('sawtooth',300,760,.22,v*.6,0,.02);tone('sawtooth',312,800,.22,v*.5,0,.02)}};
const dizzy=(v=.05)=>{if(every('dizzy',900))for(let i=0;i<5;i++)tone('sine',1500+(i%2)*260,1480+(i%2)*260,.12,v,.3+i*.1,.01)};
const horn=()=>{[392,494,587,784].forEach((f,i)=>pluck(f,i*.07,.2));drum(0,.6)};
const tick=n=>{bar(n===1?1047:784,0,.22);drum(0,.35)};
const cheer=(len,v)=>{voices(12,260,620,1.25,len,v,1200);hiss('bandpass',900,1500,.6,len,v*.6,0,len*.2)};
function fanfare(){
  [[523,.35],[659,.5],[784,.65],[1047,.8],[784,1.05],[880,1.2],[1047,1.35],[1319,1.65]].forEach(([f,a])=>{bar(f,a,.24);bar(f/2,a,.14)});
  for(const a of[.35,.65,.8,1.05,1.35,1.65])drum(a,.45);cheer(2.6,.28);hiss('bandpass',2000,1700,.35,4.2,.6,.6,.5,false,claps);
}
const farewell=()=>[784,659,523].forEach((f,i)=>bar(f,i*.13,.2)),welcome=()=>[523,784].forEach((f,i)=>bar(f,i*.13,.2));
// tiptoe music: plucked bass creeping about, finger snaps, a little faster near the end
const CREEP=[110,0,131,0,147,0,156,165,0,0,131,0,110,0,98,104];
function music(){
  if(!ac)return;const live=mode==='hunt'&&!paused,n=alive.length;
  buzzGain.gain.setTargetAtTime(live?.05+.05*Math.min(1,n/40)+.02*Math.sin(now*3.1):0,ac.currentTime,.12);buzzTone.forEach((o,i)=>o.detune.setTargetAtTime(Math.sin(now*(1.3+i*.7)+i)*130,ac.currentTime,.08));
  if(!live){nextBeat=0;return}
  const left=T-elp,k=Math.ceil(left);
  if(rate===1&&k<=3&&k>0&&k!==lastTick&&T>6){lastTick=k;tick(k)}
  if(n===2&&F.length>2&&!duelled){duelled=true;cheer(1.2,.15)}
  if(!st.drums)return;const c=ac.currentTime,gap=left<8?.15:.19;
  if(!nextBeat||nextBeat<c-.3)nextBeat=c+.05;
  while(nextBeat<c+.1){const b=beat++,i=b%16,a=nextBeat-c,up=(b>>4)%4===3?1.335:1;if(CREEP[i])pluck(CREEP[i]*up,a,.2);if(i%4===2)snap(a,.16);if(i===0||i===8)drum(a,.2);if((b>>4)%2&&(i===6||i===7||i===13))pluck([659,622,523][i%3]*up,a,.06);nextBeat+=gap}
}

/* ---------- cinematic rendering. Quality q: 2 high, 1 medium (phones), 0 basic (the plain cartoon look) ---------- */
const phone=matchMedia('(pointer:coarse)').matches;
// tiling procedural noise
function noise2(per,seed){const g=new Float32Array(per*per);let s=seed*7919+17;for(let i=0;i<g.length;i++){s=(s*16807)%2147483647;g[i]=s/2147483647}
  return(u,v)=>{const x=u*per,y=v*per,i=Math.floor(x),j=Math.floor(y),f=x-i,h=y-j,a=f*f*(3-2*f),b=h*h*(3-2*h),m=n=>((n%per)+per)%per,p=(q,r)=>g[m(r)*per+m(q)];return lerp(lerp(p(i,j),p(i+1,j),a),lerp(p(i,j+1),p(i+1,j+1),a),b)}}
function fbm2(per,oct,seed){const n=[...Array(oct)].map((_,i)=>noise2(per<<i,seed+i));return(u,v)=>{let s=0,a=.5,t=0;for(const f of n){s+=a*f(u,v);t+=a;a*=.5}return s/t}}
function cells(per,seed){const a=noise2(per,seed),b=noise2(per,seed+5);return(u,v)=>{const x=u*per,y=v*per,i=Math.floor(x),j=Math.floor(y);let d1=9,d2=9;for(let q=-1;q<2;q++)for(let r=-1;r<2;r++){const m=(i+q+.001)/per,n=(j+r+.001)/per,dx=i+q+a(m,n)-x,dy=j+r+b(m,n)-y,d=Math.hypot(dx,dy);if(d<d1){d2=d1;d1=d}else if(d<d2)d2=d}return d2-d1}}
// height field -> normal map (RG), roughness (B) and cavity occlusion (A), packed in one texture
function surfaceMaps(kind,n){
  const f1=fbm2(6,4,3),f2=fbm2(32,3,11),c=cells(22,5),H=new Float32Array(n*n),w=TAU*(kind==='canvas'?20:26);
  for(let y=0;y<n;y++)for(let x=0;x<n;x++){const u=x/n,v=y/n;let h;
    if(kind==='leather')h=Math.min(1,c(u,v)*3.2)*.75+f2(u,v)*.25;
    else if(kind==='skin')h=f2(u,v)*.6+Math.min(1,c(u,v)*4)*.4;
    else if(kind==='concrete')h=f1(u,v)*.7+f2(u,v)*.3;
    else{const a=Math.sin(u*w),b=Math.sin(v*w);h=.5+.25*((Math.sin(u*w/2)*Math.sin(v*w/2)>0?Math.abs(a):Math.abs(b)))+.25*f2(u,v)}
    H[y*n+x]=h}
  const at=(x,y)=>H[((y+n)%n)*n+(x+n)%n],k={leather:3.2,skin:2,concrete:4,canvas:3.4,cloth:3.4}[kind]*n/256,full=new Uint8Array(n*n*4),pk=new Uint8Array(n*n*4);
  for(let y=0;y<n;y++)for(let x=0;x<n;x++){const i=(y*n+x)*4,h=at(x,y),dx=(at(x-1,y)-at(x+1,y))*k,dy=(at(x,y-1)-at(x,y+1))*k,l=1/Math.hypot(dx,dy,1),r=clamp(kind==='leather'?1-h*.8+f1(x/n,y/n)*.3:.25+f1(x/n,y/n)*.9-h*.25,0,1);
    pk[i]=full[i]=(dx*l*.5+.5)*255;pk[i+1]=full[i+1]=(dy*l*.5+.5)*255;full[i+2]=(l*.5+.5)*255;full[i+3]=255;pk[i+2]=r*255;pk[i+3]=clamp(.45+h*.75,0,1)*255}
  const tex=d=>{const t=new THREE.DataTexture(d,n,n);t.wrapS=t.wrapT=THREE.RepeatWrapping;t.minFilter=THREE.LinearMipmapLinearFilter;t.magFilter=THREE.LinearFilter;t.generateMipmaps=true;t.anisotropy=4;t.needsUpdate=true;return t};
  return{packed:tex(pk),normal:tex(full)};
}
// Physical material with maps projected from three sides, baked occlusion and, for skin, light bleeding under the surface
function surface(map,{size=22,bump=1,rough=[.4,.8],skin=0,...o}={}){
  const m=new THREE.MeshStandardMaterial({vertexColors:true,...o});
  m.customProgramCacheKey=()=>'hd'+skin;
  m.onBeforeCompile=s=>{
    Object.assign(s.uniforms,{uS:{value:map},uK:{value:1/size},uN:{value:bump},uR:{value:new THREE.Vector2(...rough)}});
    s.vertexShader='attribute float ao;varying float vAo;varying vec3 vOP,vON;varying mat3 vNM;\n'+s.vertexShader.replace('#include <begin_vertex>',`#include <begin_vertex>
      vAo=ao;vOP=position;vON=normal;
      #ifdef USE_INSTANCING
      vNM=normalMatrix*mat3(instanceMatrix);
      #else
      vNM=normalMatrix;
      #endif`);
    let f=s.fragmentShader.replace('#include <roughnessmap_fragment>',`float roughnessFactor=roughness;
      vec3 bw=pow(abs(normalize(vON)),vec3(4.));bw/=bw.x+bw.y+bw.z;
      vec4 tx=texture2D(uS,vOP.zy*uK),ty=texture2D(uS,vOP.xz*uK),tz=texture2D(uS,vOP.xy*uK),ts=tx*bw.x+ty*bw.y+tz*bw.z;
      roughnessFactor=mix(uR.x,uR.y,ts.b);diffuseColor.rgb*=.86+.2*ts.a;`)
      .replace('#include <normal_fragment_maps>',`vec3 dN=vec3(0.,tx.g-.5,tx.r-.5)*bw.x+vec3(ty.r-.5,0.,ty.g-.5)*bw.y+vec3(tz.r-.5,tz.g-.5,0.)*bw.z;
      normal=normalize(normal+vNM*dN/max(length(vNM[0]),1e-4)*uN);`)
      .replace('#include <aomap_fragment>',`float occ=vAo*mix(1.,ts.a,.5);reflectedLight.indirectDiffuse*=occ;reflectedLight.indirectSpecular*=vAo*occ;reflectedLight.directDiffuse*=mix(1.,vAo,.5);reflectedLight.directSpecular*=mix(1.,vAo,.6);`)
      .replace('#include <opaque_fragment>','outgoingLight=(outgoingLight.r+outgoingLight.g+outgoingLight.b<1e4)?clamp(outgoingLight,0.,1.02):diffuseColor.rgb*.3;\n#include <opaque_fragment>');
    if(skin)f=f.replace('#include <lights_physical_pars_fragment>',THREE.ShaderChunk.lights_physical_pars_fragment.replace('vec3 irradiance = dotNL * directLight.color;',`
      vec3 wr=vec3(.22,.24,.12);vec3 irradiance=pow(saturate((vec3(dot(geometryNormal,directLight.direction))+wr)/(1.+wr)),vec3(1.3))*directLight.color;
      irradiance+=directLight.color*vec3(.30,.34,.08)*pow(saturate(dot(geometryViewDir,-normalize(directLight.direction+geometryNormal*.35))),3.)*.7;`));
    s.fragmentShader='uniform sampler2D uS;uniform float uK,uN;uniform vec2 uR;varying float vAo;varying vec3 vOP,vON;varying mat3 vNM;\n'+f};
  return m;
}
function bakeAO(geo){geo.setAttribute('ao',new THREE.BufferAttribute(new Float32Array(geo.attributes.position.count).fill(1),1));return geo}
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
/* ---------- the picnic table. y=0 is the tablecloth, TOP is half its width; the middle is kept clear for the swatter ---------- */
const COL=['#e2453c','#2f74e0','#f2b90f','#1fa564','#8f4cc4','#f07f22','#14aeb8','#ee6fa4','#8bc53f','#a9714a'];
const SUN=[-.42,.66,.5].map((v,i,a)=>v/Math.hypot(...a)),TOP=640,GRASS=-780;
let W=800,H=600,D=1,G=null; // G holds everything three.js; stays null if 3D can't start
const V=(x,y,z)=>new THREE.Vector3(x,y,z),step=(a,b,x)=>{const t=clamp((x-a)/(b-a),0,1);return t*t*(3-2*t)};
// High-dynamic-range summer sky, painted from noise. "studio" is the softer copy used for reflections.
function hdrSky(w,studio){
  const h=w/2,d=new Uint16Array(w*h*4),half=THREE.DataUtils.toHalfFloat,cl=fbm2(5,6,33);
  for(let j=0;j<h;j++){const e=((j+.5)/h-.5)*Math.PI,y=Math.sin(e),c=Math.cos(e);for(let i=0;i<w;i++){
    const a=((i+.5)/w-.5)*TAU,x=Math.cos(a)*c,z=Math.sin(a)*c,up=Math.max(0,y),m=Math.max(0,x*SUN[0]+y*SUN[1]+z*SUN[2]),hz=Math.pow(1-up,4);
    let r=lerp(.10,.70,hz),g=lerp(.34,.86,hz),b=lerp(.90,1.02,hz);
    if(y>.01){const s=.22/(y+.18),k=clamp((cl(((x*s*.6+.5)%1+1)%1,((z*s*.6+.5)%1+1)%1)-.5)*4,0,1)*step(.01,.1,y);r=lerp(r,1.15,k*.85);g=lerp(g,1.13,k*.85);b=lerp(b,1.1,k*.85)}
    const glow=Math.pow(m,12)*.3+Math.pow(m,120)*1.2;r+=glow*1.1;g+=glow;b+=glow*.8;if(m>.9985){const f=studio?18:10;r+=f;g+=f*.95;b+=f*.8}
    if(y<0){const k=clamp(-y*5,0,1);r=lerp(r,.34,k);g=lerp(g,.44,k);b=lerp(b,.22,k)}
    const o=(j*w+i)*4;d[o]=half(r);d[o+1]=half(g);d[o+2]=half(b);d[o+3]=half(1)}}
  const t=new THREE.DataTexture(d,w,h,THREE.RGBAFormat,THREE.HalfFloatType);t.mapping=THREE.EquirectangularReflectionMapping;t.wrapS=THREE.RepeatWrapping;t.minFilter=t.magFilter=THREE.LinearFilter;t.needsUpdate=true;return t;
}
const SKYAT='vec3 skyAt(vec3 n){return texture2D(tS,vec2(atan(n.z,n.x)*.15915494+.5,asin(clamp(n.y,-1.,1.))*.31830989+.5)).rgb;}';
function skyDome(tex){const m=new THREE.Mesh(new THREE.SphereGeometry(8000,40,24),new THREE.ShaderMaterial({side:THREE.BackSide,depthWrite:false,uniforms:{tS:{value:tex}},vertexShader:'varying vec3 d;void main(){d=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
  fragmentShader:'varying vec3 d;uniform sampler2D tS;'+SKYAT+'void main(){gl_FragColor=vec4(skyAt(normalize(d)),1.);\n#include <colorspace_fragment>\n}'}));m.renderOrder=-9;m.frustumCulled=false;return m}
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
/* ---------- 3D world (three.js) ---------- */
// Join [geometry, colour, x,y,z, rotX,rotY,rotZ, scaleX,scaleY,scaleZ] rows into one coloured mesh
function build(rows){
  const pos=[],nor=[],col=[];
  for(const [g0,c,x=0,y=0,z=0,a=0,b=0,d=0,sx=1,sy=1,sz=1] of rows){
    const g=g0.index?g0.toNonIndexed():g0.clone();
    g.applyMatrix4(new THREE.Matrix4().compose(V(x,y,z),new THREE.Quaternion().setFromEuler(new THREE.Euler(a,b,d)),V(sx,sy,sz)));
    const p=g.attributes.position.array,n=g.attributes.normal.array,k=new THREE.Color(c||'#fff');
    for(let i=0;i<p.length;i+=3){pos.push(p[i],p[i+1],p[i+2]);nor.push(n[i],n[i+1],n[i+2]);col.push(k.r,k.g,k.b)}
  }
  const o=new THREE.BufferGeometry();for(const [n,a] of[['position',pos],['normal',nor],['color',col]])o.setAttribute(n,new THREE.Float32BufferAttribute(a,3));return o;
}
// A shape shared by many characters, drawn in one go
function part(scene,geo,mat,cap,shadow=true){
  const m=new THREE.InstancedMesh(geo,mat,cap);m.frustumCulled=false;m.castShadow=shadow;m.count=0;m.instanceColor=new THREE.InstancedBufferAttribute(new Float32Array(cap*3).fill(1),3);scene.add(m);let i=0,o=null;
  if(mat.isMeshToonMaterial){ // the same shape again, slightly swollen and inside out: an ink line
    const k=part.ink??=(()=>{const q=new THREE.MeshBasicMaterial({color:'#120c0b',side:THREE.BackSide});q.onBeforeCompile=z=>{z.vertexShader=z.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\ntransformed+=normal*.6;')};return q})();
    o=new THREE.InstancedMesh(geo,k,1);o.instanceMatrix=m.instanceMatrix;o.frustumCulled=false;scene.add(o)}
  return{add(mx,c){if(i>=cap)return;m.setMatrixAt(i,mx);if(c)m.setColorAt(i,c);i++},
    flush(){m.count=i;m.visible=i>0;if(o){o.count=i;o.visible=i>0&&F.length<=80}for(const [a,n] of[[m.instanceMatrix,16],[m.instanceColor,3]]){a.clearUpdateRanges();a.addUpdateRange(0,i*n);a.needsUpdate=true}i=0}};
}
function meshOf(name){
  const m=window.FLIES[name],raw=(t,A)=>{const b=atob(t),u=new Uint8Array(b.length);for(let i=0;i<b.length;i++)u[i]=b.charCodeAt(i);return new A(u.buffer)},g=new THREE.BufferGeometry(),f=(t,A,k,n)=>new THREE.BufferAttribute(Float32Array.from(raw(t,A),x=>x/k),n);
  g.setAttribute('position',f(m.v,Int16Array,300,3));g.setAttribute('normal',f(m.n,Int8Array,127,3));g.setAttribute('color',f(m.c,Uint8Array,255,3));g.setAttribute('ao',f(m.a,Uint8Array,255,1));g.setIndex(new THREE.BufferAttribute(raw(m.i,Uint16Array),1));return g;
}
// the same part for the other side of the body
function flip(g0){const g=g0.clone(),p=g.attributes.position,n=g.attributes.normal,i=g.index.array.slice();for(let k=0;k<p.count;k++){p.setX(k,-p.getX(k));n.setX(k,-n.getX(k))}for(let k=0;k<i.length;k+=3){const t=i[k];i[k]=i[k+1];i[k+1]=t}g.setIndex(new THREE.BufferAttribute(i,1));return g}
function flatPart(S,rgb,a,cap){const g=new THREE.PlaneGeometry(2,2);g.rotateX(-Math.PI/2);const [r,gg,b]=rgb.split(',').map(v=>v/255);
  return part(S,g,new THREE.MeshBasicMaterial({color:new THREE.Color().setRGB(r,gg,b,THREE.SRGBColorSpace),transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-3,polygonOffsetUnits:-3,map:paintTex(128,128,x=>{const g=x.createRadialGradient(64,64,4,64,64,64);g.addColorStop(0,`rgba(255,255,255,${a})`);g.addColorStop(.5,`rgba(255,255,255,${a*.45})`);g.addColorStop(1,'rgba(255,255,255,0)');x.fillStyle=g;x.fillRect(0,0,128,128)})}),cap,false)}
function strips(fn){const pos=[],col=[],c=new THREE.Color(),quad=(a,b,d,e,k)=>{for(const p of[a,b,d,a,d,e])pos.push(...p);c.set(k);for(let i=0;i<6;i++)col.push(c.r,c.g,c.b)};fn(quad);const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));g.setAttribute('color',new THREE.Float32BufferAttribute(col,3));g.computeVertexNormals();return bakeAO(g)}
const grassGeo=()=>strips(q=>{for(let i=0;i<15;i++){const a=i*2.4,r=3+i*.7,x=Math.cos(a)*r,z=Math.sin(a)*r,h=30+((i*37)%19),lx=Math.cos(a)*(8+i%5*3),lz=Math.sin(a)*(8+i%4*3),n=[-Math.sin(a)*2,0,Math.cos(a)*2],m=[x+lx*.35,h*.6,z+lz*.35],tip=[x+lx,h,z+lz];q([x-n[0],-4,z-n[2]],[m[0]-n[0]*.7,m[1],m[2]-n[2]*.7],[m[0]+n[0]*.7,m[1],m[2]+n[2]*.7],[x+n[0],-4,z+n[2]],'#7d9a4a');q([m[0]-n[0]*.7,m[1],m[2]-n[2]*.7],tip,tip,[m[0]+n[0]*.7,m[1],m[2]+n[2]*.7],'#b5bd62')}});
function paintTex(w,h,fn){const c=document.createElement('canvas');c.width=w;c.height=h;fn(c.getContext('2d'));const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;t.anisotropy=8;return t}
const EYES=[-1,1];
function actors(S,q,maps){
  const T=THREE,sph=(r,...a)=>new T.SphereGeometry(r,20,14,...a),box=(x,y,z)=>new T.BoxGeometry(x,y,z);let mats;
  if(q)mats={body:surface(maps.leather.packed,{size:26,bump:.3,rough:[.2,.42],metalness:.18,envMapIntensity:1.05}),dark:surface(maps.leather.packed,{size:14,bump:.3,rough:[.35,.6]}),eye:surface(maps.skin.packed,{size:60,bump:0,rough:[.04,.1]}),wing:surface(maps.skin.packed,{size:60,bump:.1,rough:[.1,.25],transparent:true,opacity:.62,depthWrite:false,side:T.DoubleSide}),gold:surface(maps.leather.packed,{size:12,bump:.2,rough:[.16,.3],metalness:.55,emissive:'#4a2c00'}),leaf:surface(maps.cloth.packed,{size:30,bump:.4,rough:[.4,.7],side:T.DoubleSide})};
  else{const g=new T.DataTexture(new Uint8Array([120,120,200,255]),4,1,T.RedFormat);g.minFilter=g.magFilter=T.NearestFilter;g.needsUpdate=true;const m=new T.MeshToonMaterial({vertexColors:true,gradientMap:g,side:T.DoubleSide}),w=new T.MeshLambertMaterial({vertexColors:true,transparent:true,opacity:.6,side:T.DoubleSide,depthWrite:false});mats=new Proxy({},{get:(_,k)=>k==='wing'?w:m})}
  const P=(n,m,cap,sh)=>part(S,meshOf(n),mats[m],cap,sh),pair=(n,m,cap,sh)=>{const g=meshOf(n);return[part(S,flip(g),mats[m],cap,sh),part(S,g,mats[m],cap,sh)]},solid=(rows,m,cap)=>part(S,bakeAO(build(rows)),mats[m],cap);
  const set=(l,cap)=>({body:P(l+'.body','body',cap),legs:P(l+'.legs','dark',cap),arm:pair(l+'.arm','dark',cap),wing:pair(l+'.wing','wing',cap,false)});
  return{hi:set('hi',16),lo:set('lo',MAX),
    eye:solid(EYES.flatMap(s=>[[sph(10.8),'#b3122c',s*11.5,34,28,0,0,0,.92,1.05,1],[sph(6),'#17070b',s*12.6,34.6,33.8,0,0,0,.95,1.1,1],[sph(2.3),'#ffffff',s*11,38.8,38.4],[sph(1.1),'#ffffff',s*15.4,31.6,38.2]]),'eye',MAX),
    daze:solid(EYES.flatMap(s=>[[sph(10.8),'#fff6ee',s*11.5,34,28],...[-1,1].map(d=>[box(13,3,3),'#17070b',s*12,34.4,38.4,0,s*.15,d*.785])]),'eye',MAX),
    crown:P('crown','gold',1),grass:part(S,grassGeo(),mats.leaf,1500,false),
    puff:part(S,build([[new T.IcosahedronGeometry(1,1),'#ffffff']]),new T.MeshLambertMaterial({vertexColors:true,emissive:'#4a4a4a'}),420),
    chip:part(S,build([[box(1,1,1),0]]),new T.MeshBasicMaterial({vertexColors:true}),900,false),
    blob:q?flatPart(S,'30,24,40',.5,MAX):null};
}
// where each snack sits: [model, x, z, turn, size, lift]
const SNACKS=[['melon',-345,-330,.75,1.55],['cupcake',30,-455,.4,1.25,9],['donut',395,-315,0,1.35],['cheese',-478,70,1.25,1.25,9],['apple',480,60,.5,1.3],['cookie',365,395,0,1.25],['cookie',352,408,1,1.2,27],['cookie',372,388,2.2,1.12,53],['berry',-330,400,.3,1],['berry',-430,335,1.8,1.08],['berry',-250,470,2.6,.86]];
function picnic(S,q,maps,sky){
  const T=THREE,std=(c,o={})=>q?new T.MeshStandardMaterial({color:c,roughness:.7,...o}):new T.MeshLambertMaterial({color:c,map:o.map||null,side:o.side??T.FrontSide}),add=(o,x=0,y=0,z=0)=>{o.position.set(x,y,z);S.add(o);return o},snack=[];
  // gingham cloth: flat on top, then hanging in soft folds over the edge
  const ging=paintTex(256,256,x=>{x.fillStyle='#fdfaf2';x.fillRect(0,0,256,256);x.fillStyle='rgba(38,104,196,.55)';x.fillRect(0,0,128,256);x.fillRect(0,0,256,128)});ging.wrapS=ging.wrapT=T.RepeatWrapping;ging.repeat.set(17,17);
  const n=150,R=TOP+210,g=new T.PlaneGeometry(2*R,2*R,n,n);g.rotateX(-Math.PI/2);const p=g.attributes.position;
  for(let i=0;i<p.count;i++){let x=p.getX(i),z=p.getZ(i);const ox=Math.max(0,Math.abs(x)-TOP),oz=Math.max(0,Math.abs(z)-TOP),d=Math.max(ox,oz);if(d>0){const along=ox>oz?z:x,w=Math.min(1,d/90),out=10*w+(Math.sin(along*.034)+.5*Math.sin(along*.071+1))*13*w+Math.min(ox,oz)*.45;x=Math.sign(x)*(ox>0?TOP+(ox>=oz?out:Math.min(ox,out)):Math.abs(x));z=Math.sign(z)*(oz>0?TOP+(oz>=ox?out:Math.min(oz,out)):Math.abs(z));p.setXYZ(i,x,-d*.97,z)}}
  g.computeVertexNormals();let nm;if(q){nm=maps.cloth.normal;nm.repeat.set(60,60)}
  const cloth=add(new T.Mesh(g,std('#fff',{map:ging,roughness:.88,side:T.DoubleSide,...(q?{normalMap:nm,normalScale:new T.Vector2(.6,.6)}:{})})));cloth.receiveShadow=true;
  for(const [x,z] of[[-1,-1],[-1,1],[1,-1],[1,1]])add(new T.Mesh(new T.BoxGeometry(70,760,70),std('#8a5a34')),x*520,-400,z*520);
  // plates under the cupcake and the cheese
  const plate=new T.LatheGeometry([[0,0],[88,0],[96,3],[128,14],[131,17],[127,18],[94,8],[0,7]].map(a=>new T.Vector2(...a)),56);for(const [x,z,s] of[[30,-455,.98],[-478,70,1.12]]){const o=add(new T.Mesh(plate,std('#fbfbf7',{roughness:.22,side:T.DoubleSide})),x,1,z);o.scale.setScalar(s);o.castShadow=o.receiveShadow=true}
  const food={melon:[.18,.4],donut:[.2,.55],cupcake:[.35,.7],cheese:[.3,.5],apple:[.1,.25],cookie:[.6,.9],berry:[.16,.35]},fm={};
  const toon=q?null:new T.MeshLambertMaterial({vertexColors:true});
  for(const [k,x,z,r,s,y=0] of SNACKS){const o=add(new T.Mesh(meshOf(k),q?fm[k]??=surface(maps[k==='cookie'?'concrete':'skin'].packed,{size:30,bump:.35,rough:food[k]}):toon),x,y,z);o.rotation.y=r;o.scale.setScalar(s);if(k==='berry'&&s!==1){o.rotation.z=1.25;o.position.y=27*s}o.castShadow=o.receiveShadow=true;snack.push(o)}
  // spots on the food where a fly can sit
  S.updateMatrixWorld(true);const ray=new T.Raycaster(),perch=[];for(const o of snack){let k=0;for(let i=0;i<60&&k<12;i++){ray.set(V(o.position.x+rnd(95,-95),420,o.position.z+rnd(95,-95)),V(0,-1,0));const h=ray.intersectObject(o)[0];if(h&&h.face.normal.y>.55){perch.push([h.point.x,h.point.y,h.point.z]);k++}}}
  // lawn, trees and hills, far enough away to melt into the background
  const lawn=paintTex(512,512,x=>{x.fillStyle='#6fa83c';x.fillRect(0,0,512,512);for(let i=0;i<5200;i++){x.fillStyle=['#5b9432','#86bb4a','#79b042','#4f8730','#a5cb5c'][Math.random()*5|0]+'99';x.fillRect(rnd(512),rnd(512),rnd(3,1),rnd(13,4))}for(let i=0;i<60;i++){x.fillStyle=i%3?'#fff':'#ffe14a';x.beginPath();x.arc(rnd(512),rnd(512),2.4,0,TAU);x.fill()}});lawn.wrapS=lawn.wrapT=T.RepeatWrapping;lawn.repeat.set(16,16);
  const gr=add(new T.Mesh(new T.CircleGeometry(9000,48),std('#fff',{map:lawn,roughness:.95})),0,GRASS,0);gr.rotation.x=-Math.PI/2;gr.receiveShadow=false;
  const shade=add(new T.Mesh(new T.PlaneGeometry(2600,2600),new T.MeshBasicMaterial({color:'#16260c',transparent:true,depthWrite:false,map:paintTex(128,128,x=>{const g=x.createRadialGradient(64,64,10,64,64,64);g.addColorStop(0,'rgba(255,255,255,.75)');g.addColorStop(.5,'rgba(255,255,255,.5)');g.addColorStop(1,'rgba(255,255,255,0)');x.fillStyle=g;x.fillRect(0,0,128,128)})})),250,GRASS+4,-250);shade.rotation.x=-Math.PI/2;
  let sd=11;const r=(a=1,b=0)=>{sd=(sd*16807)%2147483647;return b+sd/2147483647*(a-b)},rows=[],trunks=[];
  for(let i=0;i<34;i++){const a=i/34*TAU+r(.12),d=r(5600,3100),x=Math.sin(a)*d,z=Math.cos(a)*d,s=r(1.5,.85);trunks.push([new T.CylinderGeometry(60*s,95*s,900*s,8),'#7a5638',x,GRASS+430*s,z]);for(let k=0;k<6;k++)rows.push([new T.IcosahedronGeometry(1,2),['#4c8a35','#5f9f3f','#3f7a34','#76b04a'][r(4)|0],x+r(330,-330)*s,GRASS+r(1550,950)*s,z+r(330,-330)*s,r(3),r(3),0,r(470,330)*s,r(430,300)*s,r(470,330)*s])}
  for(let i=0;i<14;i++){const a=i/14*TAU;rows.push([new T.IcosahedronGeometry(1,3),i%2?'#8fbf6a':'#7fb26a',Math.sin(a)*8200,GRASS-500,Math.cos(a)*8200,0,0,0,2600,r(1700,1000),2600])}
  add(new T.Mesh(build([...rows,...trunks]),q?new T.MeshStandardMaterial({vertexColors:true,roughness:.95}):new T.MeshLambertMaterial({vertexColors:true})));
  const tufts=[];for(let i=0;i<1100;i++){const a=r(TAU),d=700+Math.sqrt(r())*2300,s=r(3,1.6);tufts.push(new T.Matrix4().compose(V(Math.sin(a)*d,GRASS,Math.cos(a)*d),new T.Quaternion().setFromAxisAngle(V(0,1,0),r(TAU)),V(s,s,s)))}
  return{perch,snack,tufts};
}
// the swatter, the rubber glove holding it, and a sleeve that runs off out of shot
const ARM=430,RISE=205;
function swatterRig(S,q,maps){
  const T=THREE,g=new T.Group(),mat=(c,o)=>q?new T.MeshStandardMaterial({color:c,...o}):new T.MeshLambertMaterial({color:c}),mesh=(geo,m,par=g)=>{const o=new T.Mesh(geo,m);o.castShadow=true;o.receiveShadow=true;par.add(o);return o};
  const w=92,h=112,sh=new T.Shape(),k=20;sh.moveTo(-w+k,-h);sh.lineTo(w-k,-h);sh.quadraticCurveTo(w,-h,w,-h+k);sh.lineTo(w,h-k);sh.quadraticCurveTo(w,h,w-k,h);sh.lineTo(-w+k,h);sh.quadraticCurveTo(-w,h,-w,h-k);sh.lineTo(-w,-h+k);sh.quadraticCurveTo(-w,-h,-w+k,-h);
  for(let i=0;i<8;i++)for(let j=0;j<10;j++){const x=-70+i*20,y=-90+j*20,p=new T.Path(),c=6.4;p.moveTo(x-c,y-c);p.lineTo(x-c,y+c);p.lineTo(x+c,y+c);p.lineTo(x+c,y-c);p.closePath();sh.holes.push(p)}
  const hg=new T.ExtrudeGeometry(sh,{depth:5,bevelEnabled:true,bevelSize:1.4,bevelThickness:1.4,bevelSegments:2});hg.rotateX(Math.PI/2);
  const red=mat('#f0443a',{roughness:.32}),head=new T.Group();head.position.set(0,-RISE+8,ARM);g.add(head);mesh(hg,red,head);mesh(new T.BoxGeometry(46,12,34),red,head).position.set(0,1,-h-6);
  const tilt=Math.atan2(RISE-14,ARM-128),wire=new T.CatmullRomCurve3([V(0,-RISE+10,ARM-114),V(0,-RISE+17,ARM-146),V(0,-RISE*.62,ARM*.44),V(0,0,0),V(0,28,-58)]);mesh(new T.TubeGeometry(wire,40,6.5,10),mat('#f7f5ee',{roughness:.3}));
  const a=new T.Group();a.rotation.x=tilt*.94;g.add(a);const grip=mesh(new T.CylinderGeometry(12,12,150,16),red,a);grip.rotation.x=Math.PI/2;
  const gl=mesh(meshOf('glove'),q?surface(maps.leather.packed,{size:30,bump:.35,rough:[.2,.42]}):new T.MeshLambertMaterial({vertexColors:true}),a);gl.scale.setScalar(1.5);
  const stripe=paintTex(64,64,x=>{x.fillStyle='#fff';x.fillRect(0,0,64,64);x.fillStyle='#2e8f7f';x.fillRect(0,0,64,34)});stripe.wrapS=stripe.wrapT=T.RepeatWrapping;stripe.repeat.set(1,16);
  const sl=mesh(new T.CylinderGeometry(36,82,1500,28,1,true),q?new T.MeshStandardMaterial({map:stripe,roughness:.85,side:T.DoubleSide}):new T.MeshLambertMaterial({map:stripe,side:T.DoubleSide}),a);sl.rotation.x=Math.PI/2;sl.position.set(-6,2,-885);
  g.traverse(o=>o.frustumCulled=false);S.add(g);return{g,head};
}
function world(q){
  const T=THREE,R=new T.WebGLRenderer({canvas:$('gl'),antialias:!q,powerPreference:'high-performance'}),S=new T.Scene();
  R.shadowMap.enabled=true;R.shadowMap.type=T.PCFSoftShadowMap;S.fog=new T.Fog('#cfe6f2',3500,14000);
  let maps;const sky=hdrSky(1024);
  if(q){
    R.shadowMap.type=T.PCFShadowMap;softShadows(q);
    const n=q>1?256:128;maps={skin:surfaceMaps('skin',n),leather:surfaceMaps('leather',n),cloth:surfaceMaps('cloth',n),concrete:surfaceMaps('concrete',n)};
    const pm=new T.PMREMGenerator(R),e=hdrSky(256,true);S.environment=pm.fromEquirectangular(e).texture;e.dispose();pm.dispose();
  }
  S.add(new T.HemisphereLight('#d8ebff','#c9d8a0',q?.3:1.5));
  const key=new T.DirectionalLight('#fff0d2',q?3.2:2.2),c=key.shadow.camera;key.position.set(...SUN.map(v=>v*1350));key.castShadow=true;key.shadow.mapSize.set(q===1?1024:2048,q===1?1024:2048);if(q)key.shadow.radius=q>1?14:8;c.near=100;c.far=100+REACH;c.left=c.bottom=-900;c.right=c.top=900;key.shadow.normalBias=1.3;key.shadow.bias=-.0005;S.add(key,key.target);
  const cam=new T.PerspectiveCamera(38,1,12,16000);
  G={R,S,cam,q,key,fx:q?cinePost(q):null,p:actors(S,q,maps),yaw:.4,tx:0,tz:0,ty:40,d:1500,pitch:.55,grab:0,ratio:Math.min(q===1?1.75:2,devicePixelRatio||1),slow:0,col:COL.map(c=>new T.Color(c))};
  G.env=picnic(S,q,maps,sky);G.rig=swatterRig(S,q,maps);G.dome=skyDome(sky);G.dome.scale.setScalar(1.6);S.add(G.dome);
  if(q){G.fill=new T.DirectionalLight('#eaf4ff',.55);S.add(G.fill,G.fill.target)}
  // drag to look around; vertical swipes still scroll the page on a phone
  const g=$('gl');let last=null;
  g.addEventListener('pointerdown',e=>{last=[e.clientX,e.clientY];g.setPointerCapture(e.pointerId)});
  g.addEventListener('pointermove',e=>{if(!last)return;G.yaw-=(e.clientX-last[0])*.006;if(e.pointerType==='mouse')G.lift=clamp((G.lift||0)+(e.clientY-last[1])*.004,-.35,.6);last=[e.clientX,e.clientY];G.grab=now+4});
  for(const n of['pointerup','pointercancel'])g.addEventListener(n,()=>last=null);
}
function resize(){
  const b=$('stage').getBoundingClientRect();if(b.width<2)return;W=b.width;H=b.height;D=Math.min(2,devicePixelRatio||1);cv.width=W*D;cv.height=H*D;
  if(G){G.R.setPixelRatio(G.ratio);G.R.setSize(W,H,false);G.fx?.size(Math.round(W*G.ratio),Math.round(H*G.ratio));G.cam.aspect=W/H;G.cam.updateProjectionMatrix()}
}
/* one fly: work out each joint, then hand its matrix to the shared parts */
let M;
function pose(f,t){
  if(!M){M={};for(const k of['r','b','j','a'])M[k]=new THREE.Matrix4()}
  const {r,b,j,a}=M,A=G.p,near=f===champ||F.length<=(G.q===1?6:14),P=near?A.hi:A.lo,k=f.s/100,o=f.out,oa=o?t-o.t:0;if(oa>4.4)return;
  const T=(m,x,y,z)=>m.multiply(a.makeTranslation(x,y,z)),X=(m,v)=>m.multiply(a.makeRotationX(v)),Y=(m,v)=>m.multiply(a.makeRotationY(v)),Z=(m,v)=>m.multiply(a.makeRotationZ(v)),Sc=(m,x,y=x,z=x)=>m.multiply(a.makeScale(x,y,z));
  // flattened by the swat, slowly springing back into shape, then up and away home
  const flatT=o?oa<.3?.1:oa<2.4?.1+.3*step(.3,2.1,oa)+.03*Math.sin(oa*9):lerp(.4,1,step(2.4,2.7,oa)):1,wide=o?lerp(1.32,1,step(2.3,2.7,oa)):1,down=!!o&&oa<2.45,sit=f.sit&&!o;
  if(A.blob&&Math.max(Math.abs(f.x),Math.abs(f.z))<TOP&&!(sit&&f.y>4)){const h=clamp(1-f.y/330,.25,1),z=k*(34+f.y*.05)*(down?1.3:1);r.makeScale(z*(.5+h*.5),1,z*(.5+h*.5));r.setPosition(f.x,.8,f.z);if(h>.3)A.blob.add(r)}
  r.makeTranslation(f.x,f.y+(sit?0:Math.sin(t*9+f.seed*7)*4*k),f.z);Y(r,f.yaw);if(!sit&&!down){X(r,clamp(f.pitch,-.5,.6));Z(r,clamp(f.bank,-.7,.7))}
  Sc(r,k*wide,k*flatT,k*wide);if(f.cheer)Z(r,Math.sin(t*6)*.12);
  P.body.add(r,G.col[f.col]);P.legs.add(r);(down?A.daze:A.eye).add(r);
  if(f===champ&&f.crown){b.copy(r);T(b,0,43,13);X(b,-.2);Sc(b,.74);A.crown.add(b)}
  for(const s of EYES){const i=s>0?1:0;
    // front feet: rubbed together when settled, tucked in flight, waved in triumph
    j.copy(r);T(j,s*9,17,15);if(f.cheer){X(j,-1.3+Math.sin(t*9+s)*.3);Y(j,s*.5)}else if(sit){Y(j,-s*.28);X(j,-.25+Math.sin(t*17+f.seed)*.22*s)}else X(j,.7);P.arm[i].add(j);
    j.copy(r);T(j,s*8,41,1);if(sit){Y(j,s*.55);Z(j,s*(.1+(Math.sin(t*2.3+f.seed*5)>.93?Math.sin(t*60)*.25:0)))}else if(down){Y(j,-s*.25);Z(j,s*.1)}else Z(j,s*(.35+Math.sin(t*61+f.seed*9)*.72));P.wing[i].add(j)}
}
/* ---------- the swatter's timing. u is seconds from impact: it lines up, winds back, slams, presses, lifts ---------- */
const rig={x:0,z:0,a:1.8,up:1.05,k:1,ready:false};
function moveSwatter(dt,t){
  const s=swats[si],u=s?(elp-s.t)/rate:-9,prev=swats[si-1],after=prev?(elp-prev.t)/rate:9;let up,x=rig.x,z=rig.z,a=rig.a,k=rig.k;
  if(mode==='hunt'&&after<.17&&prev.set){rig.x=prev.x;rig.z=prev.z;rig.a=prev.a;rig.k=prev.k;rig.up=0;placeRig(Math.sin(after*70)*2*(1-after/.17));return}
  if(mode==='hunt'&&s?.set){x=s.x;z=s.z;a=s.a;k=s.k;up=u>-.13?lerp(1.28,0,Math.pow(clamp((u+.13)/.13,0,1),1.8)):u>-.4?lerp(.8,1.28,step(-.4,-.16,u)):.8+Math.sin(t*5)*.05}
  else{const w=mode==='won'||mode==='idle';a=w?(G?G.yaw:0)-2.0:rig.a+Math.sin(t*.7)*dt*.5;const r=w?330:120;x=Math.sin(a)*(w?r:0)+Math.sin(t*.9)*(w?20:r);z=Math.cos(a)*(w?r:0)+Math.cos(t*.7)*(w?20:r);up=(w?.85:.92)+Math.sin(t*1.6)*.07;k=lerp(k,1,Math.min(1,dt*3))}
  let q=(a-rig.a)%TAU;if(q>Math.PI)q-=TAU;if(q<-Math.PI)q+=TAU;const e=u>-.14&&s?.set&&mode==='hunt'?1:1-Math.exp(-dt*(s?.set&&u>-.5?17:s?.set?7:3)),v=u>-.14&&s?.set&&mode==='hunt'?1:1-Math.exp(-dt*13);
  rig.x+=(x-rig.x)*e;rig.z+=(z-rig.z)*e;rig.a+=q*e;rig.k+=(k-rig.k)*e;rig.up+=(up-rig.up)*v;placeRig(0);
}
function placeRig(shiver){if(!G)return;const {g,head}=G.rig;g.position.set(rig.x+Math.sin(rig.a)*ARM,RISE+shiver,rig.z+Math.cos(rig.a)*ARM);g.rotation.set(0,0,0);g.rotateY(rig.a+Math.PI);g.rotateX(-rig.up);head.scale.set(rig.k,1,rig.k)}
/* ---------- camera ---------- */
const VIEWS=[[.35,.5,1],[-.6,.42,.94],[1.1,.55,1],[-1.5,.46,1],[2.3,.52,1.02],[.1,.8,1.06],[-2.4,.44,.96]];
let rt=0,shot=null,lastShot=-9;
const lively=()=>!!G&&st.action&&!calm.matches;
function camera(dt){
  const c=G.cam,vf=Math.tan(38*Math.PI/360),hf=vf*c.aspect,n=alive.length;let x=0,z=0,ty=50,rad=mode==='idle'||mode==='intro'?560:lerp(390,560,step(3,26,n)),pitch=.5,yawT=null,pace=2.2,d=Math.max(rad/hf,rad*.74/vf)*1.02;
  if(mode==='won'&&phaseT>.85){x=champ.x;z=champ.z;ty=champ.y+champ.s*.28;pitch=.12;d=champ.s*1.02*Math.max(1/vf,.62/hf);yawT=.05+Math.sin(phaseT*.3)*.2;pace=2.8}
  else if(mode==='won'){d*=.85}
  else if(mode==='intro'){pitch=.42;d*=lerp(1.05,.8,clamp(phaseT/2.2,0,1));yawT=.35}
  else if(mode==='hunt'){
    if(shot&&(elp-shot.s.t)/rate>.75){shot=null;lastShot=rt;G.nextW=rt+1.6}
    if(shot){const s=shot.s;x=s.x*.9;z=s.z*.9;ty=40;d=310*Math.max(1/vf*.78,1/hf);pitch=.52;yawT=shot.yaw;pace=4.5}
    else if(lively()){if(rt>(G.nextW||0)&&now>G.grab){G.nextW=rt+rnd(6,3.6);let i;do i=Math.random()*VIEWS.length|0;while(i===G.view);G.view=i}const w=VIEWS[G.view??0];yawT=w[0];pitch=w[1];d*=w[2]}
    else yawT=.35;
  }
  if(yawT!=null&&now>G.grab){let q=(yawT-G.yaw)%TAU;if(q>Math.PI)q-=TAU;if(q<-Math.PI)q+=TAU;G.yaw+=q*(1-Math.exp(-dt*(lively()?1.7:1)))}
  const e=1-Math.exp(-dt*pace),first=!G.ready;for(const [k,v] of[['tx',x],['tz',z],['ty',ty],['d',d],['pitch',pitch]])G[k]=first?v:lerp(G[k],v,e);G.ready=true;
  if(now>G.grab){G.lift=(G.lift||0)*(1-Math.min(1,dt));if(mode==='idle'&&!calm.matches)G.yaw+=dt*.07}
  const pt=clamp(G.pitch+(G.lift||0),.07,1.35),X=G.tx+Math.sin(G.yaw)*Math.cos(pt)*G.d,Z=G.tz+Math.cos(G.yaw)*Math.cos(pt)*G.d,Y=Math.max(G.ty+Math.sin(pt)*G.d,25);
  c.position.set(X+rnd(shake,-shake),Y+rnd(shake,-shake),Z);c.lookAt(G.tx,G.ty,G.tz);c.updateMatrixWorld();G.dome.position.copy(c.position);
  for(const o of G.env.snack)o.visible=o.position.distanceTo(c.position)>230; // never let a snack fill the picture
  if(G.fill){G.fill.position.copy(c.position).setY(c.position.y+160);G.fill.target.position.set(G.tx,G.ty,G.tz)}
}
function paint(t){
  const {R,S,cam,fx,q}=G;if(!q){R.render(S,cam);return}
  const u=fx.u;G.n=(G.n||0)+1;u.time.value=t;u.eye.value.copy(cam.position);u.foc.value=G.d;u.blur.value=0;
  G.vp??=new THREE.Matrix4();G.vq??=new THREE.Matrix4();G.vp.multiplyMatrices(cam.projectionMatrix,cam.matrixWorldInverse);u.inv.value.copy(G.vp).invert();u.prev.value.copy(G.n>1?G.vq:G.vp);G.vq.copy(G.vp);u.mb.value=calm.matches?0:.35;
  R.setRenderTarget(fx.rt);R.clear();R.render(S,cam);fx.glow(R);R.setRenderTarget(null);R.render(fx.sc,fx.cam);
}
/* ---------- the hunt ---------- */
let F=[],alive=[],P=[],swats=[],si=0,words=[],mode='idle',T=30,elp=0,rate=1,paused=false,phaseT=0,shake=0,now=0,size=78,champ=null,winner=null,wonShown=false;const HOLD=1.5; // seconds on the last swat before the winner's close-up
const sizeFor=n=>clamp(Math.sqrt(820*820/Math.max(1,n))*.5,19,82);
// every name gets its own build: [height, width]. The same name always gets the same one, and it never changes the odds.
function look4(name){let h=2166136261;for(const c of name.toLowerCase())h=Math.imul(h^c.charCodeAt(0),16777619)>>>0;h=(h^(h>>>13))>>>0;return{big:.9+(h%7)*.035}}
function muster(list){
  const n=list.length,g=Math.PI*(3-Math.sqrt(5));T=st.dur;size=sizeFor(n);
  F=list.map((name,i)=>{const r=Math.sqrt((i+.5)/n)*430,a=i*g;return{name,x:Math.cos(a)*r,z:Math.sin(a)*r,y:rnd(190,70),vx:0,vy:0,vz:0,yaw:rnd(TAU),pitch:0,bank:0,col:i%10,...look4(name),s:size,seed:rnd(9),re:rnd(1.5),wx:0,wy:120,wz:0,land:false,sit:false,rest:0,hunt:null,flee:0,out:null}});
  for(const f of F)f.s=size*f.big;alive=F.slice();P=[];swats=[];si=0;words=[];shot=null;lastShot=-9;champ=null;for(const f of F)wander(f);if(G)G.ready=false;
}
// somewhere new to go: mid-air, a clear patch of cloth, or a snack
function wander(f){
  f.sit=false;const q=Math.random(),pc=G?.env.perch;f.land=q<.52;f.rest=rnd(2.6,.9);
  if(pc?.length&&q<.3){const p=pc[Math.random()*pc.length|0];f.wx=p[0];f.wy=p[1];f.wz=p[2]}
  else{const a=rnd(TAU),r=Math.sqrt(Math.random())*(f.land?290:480);f.wx=Math.cos(a)*r;f.wz=Math.sin(a)*r;f.wy=f.land?0:rnd(270,60)}f.re=rnd(3.2,1);
}
function puff(x,z,n,s){for(let i=0;i<n&&P.length<400;i++){const a=rnd(TAU),v=rnd(260,120)*s;P.push({k:0,x:x+Math.cos(a)*70*s,y:6,z:z+Math.sin(a)*80*s,vx:Math.cos(a)*v,vy:rnd(70,15)*s,vz:Math.sin(a)*v,l:rnd(.6,.3),m:.6,r:rnd(17,7)*s})}}
function turn(f,to,k){let d=(to-f.yaw)%TAU;if(d>Math.PI)d-=TAU;if(d<-Math.PI)d+=TAU;f.yaw+=d*Math.min(1,k)}
const GAP=.7; // the quickest the swatter can strike twice
// The order is already drawn. Work out when each swat lands, and who is under it. Long lists go several to a swat.
function schedule(order,T){
  const n=order.length,m=Math.max(1,Math.min(n-1,Math.floor((T*.9)/GAP))),t0=Math.min(T,Math.max(.95,T*.08)),left=[];
  if(n-1<=m)for(let i=0;i<m;i++)left.push(n-1-i);
  else{let p=n;for(let j=0;j<m;j++){const g=j===m-1?1:Math.round(n*Math.pow(2/n,(j+1)/(m-1)));p=Math.min(p-1,Math.max(g,m-j));left.push(p)}}
  // singles thin out as the swarm shrinks; the last one lands exactly on the timer
  const l=Math.log(n),at=left.map((p,j)=>m===1?T:n-1<=m?lerp(t0,T,.6*(1-Math.log(p)/l)+.4*j/(m-1)):lerp(t0,T,j/(m-1)));at[m-1]=T;
  for(let j=m-2;j>=0;j--)at[j]=Math.min(at[j],at[j+1]-GAP);for(let j=0;j<m-1;j++)at[j]=Math.max(at[j],j?at[j-1]+GAP*.9:Math.min(.75,T*.15));
  let k=0;const hits=left.map((p,j)=>{const v=order.slice(k,n-p);k=n-p;return{t:at[j],v}});
  // swings that miss, to fill the quiet stretches
  swats=[];let last=0;for(const h of hits){let t=last+rnd(3,1.7);while(t<h.t-1.25){swats.push({t,v:[],miss:true});t+=rnd(3.4,1.9)}swats.push(h);last=h.t}si=0;
}
function aimAt(s){
  s.set=true;const lead=s.miss?alive[pick(alive.length)]:s.v[0];if(s.miss)s.dodge=lead;
  const g=s.v.length,r=Math.hypot(lead.x,lead.z),c=Math.min(1,215/(r||1));s.x=lead.x*c;s.z=lead.z*c;s.k=clamp(Math.sqrt(g)*size*.42/92,1,1.75);
  // come in from the side of the picture, so the arm never hides the table
  const base=G?.yaw??0,side=Math.sin(rig.a-base)>=0?1:-1;s.a=base+(Math.random()<.75?side:-side)*rnd(2.2,1.35);
  const sn=Math.sin(s.a),cs=Math.cos(s.a);for(const f of s.miss?[lead]:s.v){const u=g>1?rnd(74,-74)*s.k:rnd(16,-16),v=g>1?rnd(90,-90)*s.k:rnd(20,-20);f.hunt={x:s.x+cs*u+sn*v,z:s.z-sn*u+cs*v};f.sit=false}
  if(lively()&&rate===1&&!shot&&alive.length<=12&&rt-lastShot>(s.t===T?0:4)&&(s.t-elp)>.5){const side=Math.sin(s.a-G.yaw)>0?1:-1;shot={s,yaw:G.yaw+side*-.25}}
}
const under=(f,s,pad)=>{const dx=f.x-s.x,dz=f.z-s.z,sn=Math.sin(s.a),cs=Math.cos(s.a);return Math.abs(dx*cs-dz*sn)<92*s.k+pad&&Math.abs(dx*sn+dz*cs)<112*s.k+pad};
const WORDS=['SWAT!','SPLAT!','WHAP!','SMACK!','THWACK!'];
function strike(s){
  smack(s.v.length?1:.7);puff(s.x,s.z,14,s.k);if(lively())shake=Math.min(7,3+s.k*2);
  const say=document.createElement('p');
  if(s.miss){const f=s.dodge;if(f){f.hunt=null;if(!f.out){scare(f,s);zip();say.textContent=`${f.name} gets away`}}}
  else{for(const f of s.v){f.x=f.hunt.x;f.z=f.hunt.z;f.y=0;f.vx=f.vy=f.vz=0;f.sit=false;f.out={t:now};f.hunt=null;if(f.li)f.li.className='out'}
    alive=alive.filter(f=>!f.out);dizzy();say.textContent=s.v.length===1?`Swat! ${s.v[0].name} is out`:`Swat! ${s.v.length} flies out`;
    const ul=$('roster');for(const f of s.v)if(f.li)ul.append(f.li);
    words.push({x:s.x,z:s.z,t:rt,w:WORDS[pick(WORDS.length)],big:alive.length===1})}
  if(say.textContent){$('feed').append(say);while($('feed').children.length>4)$('feed').firstChild.remove()}
  for(const f of alive)if(f.y<170&&under(f,s,f.s*.6))scare(f,s);
}
// a near miss: shoot out from under it
function scare(f,s){const a=Math.atan2(f.x-s.x,f.z-s.z)+rnd(.6,-.6);f.flee=.55;f.sit=false;f.land=false;f.wx=clamp(s.x+Math.sin(a)*420,-520,520);f.wz=clamp(s.z+Math.cos(a)*420,-520,520);f.wy=rnd(260,130);f.vx=Math.sin(a)*900;f.vz=Math.cos(a)*900;f.vy=rnd(420,200);f.re=1.2}
function sim(dt,t){
  size+=(sizeFor(alive.length)-size)*Math.min(1,dt*1.1);const s=mode==='hunt'?swats[si]:null,u=s?.set?(elp-s.t)/rate:-9;
  for(const f of F){
    if(f.out){const a=t-f.out.t;if(a>2.5&&a<4.4){const r=Math.hypot(f.x,f.z)||1;f.vx+=((f.x/r+Math.sin(f.seed*9)*.5)*620-f.vx)*dt*2;f.vz+=((f.z/r+Math.cos(f.seed*9)*.5)*620-f.vz)*dt*2;f.vy+=(520-f.vy)*dt*2.4;f.x+=f.vx*dt;f.y+=f.vy*dt;f.z+=f.vz*dt;turn(f,Math.atan2(f.vx,f.vz),dt*7)}continue}
    f.s+=(size*f.big-f.s)*Math.min(1,dt*2);f.flee=Math.max(0,f.flee-dt);
    if(f===champ){crowned(f,dt,t);continue}
    // anyone who is not meant to be there clears off just before the swatter lands
    if(u>-.2&&!f.hunt&&!f.flee&&f.y<230&&under(f,s,f.s*.55))scare(f,s);
    if(f.hunt&&s?.miss&&s.dodge===f&&u>-.11){f.hunt=null;scare(f,s)}
    if(f.hunt){const h=f.hunt,k=1-Math.exp(-dt*(u>-.35?14:5.5)),ox=f.x,oz=f.z;f.x+=(h.x-f.x)*k;f.z+=(h.z-f.z)*k;const near=Math.hypot(h.x-f.x,h.z-f.z);f.y+=(clamp(near*.8,0,150)-f.y)*k;f.vx=(f.x-ox)/dt;f.vz=(f.z-oz)/dt;f.vy=0;f.sit=near<14&&f.y<9;if(f.sit)f.y=0;else turn(f,Math.atan2(f.vx,f.vz),dt*10);f.pitch=f.bank=0;continue}
    if(f.sit){f.rest-=dt;if(Math.random()<dt*.9)f.ny=f.yaw+rnd(1.4,-1.4);if(f.ny!=null)turn(f,f.ny,dt*7);if(f.rest<0)wander(f);continue}
    f.re-=dt;const dx=f.wx-f.x,dy=f.wy-f.y,dz=f.wz-f.z,l=Math.hypot(dx,dy,dz)||1;
    if(f.land&&l<9+f.s*.05){f.sit=true;f.x=f.wx;f.y=f.wy;f.z=f.wz;f.vx=f.vy=f.vz=0;f.pitch=f.bank=0;continue}
    if(!f.land&&(f.re<0||l<60)||f.re<-4){wander(f);continue}
    const cr=f.flee?760:230+f.s*1.4,sp=f.land?Math.min(cr,l*3.2+30):cr,k=Math.min(1,dt*(f.flee?2.5:3.4)),j=f.land&&l<120?0:300;
    f.vx+=(dx/l*sp-f.vx)*k+Math.sin(t*7.3+f.seed*11)*j*dt;f.vy+=(dy/l*sp-f.vy)*k+Math.sin(t*6.1+f.seed*5)*j*.6*dt;f.vz+=(dz/l*sp-f.vz)*k+Math.cos(t*6.7+f.seed*8)*j*dt;
    f.x=clamp(f.x+f.vx*dt,-560,560);f.y=Math.max(f.land?Math.min(f.wy,f.y):18,f.y+f.vy*dt);f.z=clamp(f.z+f.vz*dt,-560,560);
    const y0=f.yaw;turn(f,Math.atan2(f.vx,f.vz),dt*8);f.bank+=(-(f.yaw-y0)/Math.max(dt,.001)*.12-f.bank)*Math.min(1,dt*6);f.pitch+=(Math.hypot(f.vx,f.vz)/900-f.vy/900-f.pitch)*Math.min(1,dt*6);
  }
}
// the winner loops up over the table and hovers there, showing off
function crowned(f,dt,t){
  const q=step(.2,1.2,phaseT),k=1-Math.exp(-dt*4.5),lx=Math.sin(phaseT*5)*150*(1-q),lz=Math.cos(phaseT*5)*150*(1-q);f.sit=false;f.hunt=null;f.pitch=f.bank=0;
  f.x+=(lx-f.x)*k;f.z+=(lz-f.z)*k;f.y+=(185+Math.sin(t*2.4)*9-f.y)*k;if(q<1)turn(f,phaseT*5+1.6,dt*8);else{f.cheer=true;f.crown=true;if(G)turn(f,G.yaw+.62,dt*6)}
}
function battle(real){
  elp=Math.min(T,elp+real*rate);
  for(let g=0;g<60;g++){const s=swats[si];if(!s)break;const p=swats[si-1];
    if(!s.set&&s.t-elp<Math.max(.95,0)*rate&&(!p||elp-p.t>.12*rate||s.t<=elp))aimAt(s);
    if(s.t>elp)break;if(!s.set)aimAt(s);if(s.t-elp>-.3&&s.t!==T)whoosh(.1);strike(s);si++}
  const s=swats[si];if(s?.set&&!s.w&&(s.t-elp)/rate<.16){s.w=true;whoosh(.3)}
}
function victory(){
  mode='won';phaseT=0;wonShown=false;champ=winner;shot=null;$('ctl').hidden=true;fanfare();
  st.log.push({name:champ.name,of:F.length,removed:false});save();
}
function start(){
  let list=names();const er=$('err');er.hidden=true;
  if(list.length<2){er.textContent=list.length?'Only one name left. Add at least one more to play.':'Add at least two names first.';er.hidden=false;if(document.fullscreenElement||!$('win').hidden){$('msg').textContent=er.textContent;$('msg').hidden=false}return}
  list=list.slice(0,MAX);audio();readTime();elp=0;rate=1;paused=false;$('pause').textContent='Pause';muster(list);
  const order=shuffle(F.slice());schedule(order,T);winner=order.at(-1); // the whole order is drawn here, every name with the same chance
  const ul=$('roster');ul.textContent='';for(const f of F){f.li=document.createElement('li');f.li.textContent=f.name;ul.append(f.li)}
  $('feed').textContent='';$('win').hidden=true;$('hud').hidden=false;$('setup').hidden=true;$('fight').hidden=false;$('ctl').hidden=true;
  mode='intro';phaseT=0;lastN=0;lastTick=99;duelled=false;beat=0;nextBeat=0;save();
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
  $('again').textContent=e.removed?`Start round ${st.log.length+1}`:'Swat again';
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
    if(mode==='intro'){const n=3-Math.floor(phaseT/.75);if(n!==lastN){lastN=n;if(n>0){shout(n);drum(0,.5);snap(0,.3)}else{mode='hunt';phaseT=0;shout('Buzz off!');horn();$('ctl').hidden=false}}}
    else if(mode==='hunt'){if(phaseT>.8&&!$('shout').hidden)shout('');battle(real)}
    if(mode==='won'){
      if(phaseT>HOLD+.5&&!wonShown)showWin();
      if(phaseT>.9&&!calm.matches&&P.length<220)for(let i=0;i<2;i++)P.push({k:2,x:champ.x+rnd(190,-190),y:champ.y+rnd(190,120),z:champ.z+rnd(190,-190),vx:rnd(20,-20),vy:rnd(-45,-80),vz:rnd(20,-20),l:6,m:6,r:rnd(3.2,1.7),c:COL[Math.random()*10|0],a:rnd(6)});
    }
    const n=Math.min(6,Math.ceil(real/.034))||1,h=Math.min(real/n,.04);if(!(mode==='idle'&&calm.matches))for(let i=0;i<n;i++)sim(h,now);
    if(mode==='hunt'&&elp>=T&&alive.length===1)victory();
    for(const p of P){p.l-=dt;p.x+=p.vx*dt;p.y+=p.vy*dt;p.z+=p.vz*dt;if(p.k===0){p.vx*=1-dt*5;p.vy*=1-dt*3;p.vz*=1-dt*5}}
    P=P.filter(p=>p.l>0&&p.y>1);words=words.filter(w=>rt-w.t<.75);shake*=1-Math.min(1,dt*9);moveSwatter(dt,now);
  }
  music();
  render(now,dt);hud();
}
const cut=s=>s.length>16?s.slice(0,15)+'…':s;
let m4,co,v3;
function render(t,dt){
  if(!G||!G.live)return;m4??=new THREE.Matrix4();co??=new THREE.Color();v3??=V(0,0,0);
  camera(dt);const Q=G.p;
  if(G.q!==1)for(const m of G.env.tufts)Q.grass.add(m);
  for(const f of F)if(mode!=='won'||f.out||f===champ)pose(f,t);
  for(const p of P){const q=p.k===2?Q.chip:Q.puff,r=p.k===2?p.r:p.r*clamp(p.l/p.m,.05,1);
    if(p.k===2){m4.makeRotationFromEuler(new THREE.Euler(t*3+p.a,t*2+p.a,p.a));m4.scale(v3.set(r*2,r*.2,r))}else m4.makeScale(r,r,r);
    m4.setPosition(p.x,p.y,p.z);q.add(m4,p.k===2?co.set(p.c):null)}
  // stars circle anyone who has been swatted
  let sn=0;for(const f of F){if(!f.out)continue;const a=t-f.out.t;if(a<.25||a>2.4||sn++>60)continue;const k=f.s/100;for(let i=0;i<4;i++){const q=t*4.5+i*TAU/4,r=5.5*k;m4.makeRotationFromEuler(new THREE.Euler(q,q,.6));m4.scale(v3.set(r,r,r));m4.setPosition(f.x+Math.sin(f.yaw)*20*k+Math.cos(q)*30*k,44*k,f.z+Math.cos(f.yaw)*20*k+Math.sin(q)*30*k);Q.chip.add(m4,co.set('#ffc21a'))}}
  G.all??=(function all(o){return!o?[]:o.flush?[o]:Object.values(o).flatMap(all)})(Q);for(const q of G.all)q.flush();
  paint(t);
  // name tags and lettering, drawn flat on top so they stay sharp
  ctx.setTransform(D,0,0,D,0,0);ctx.clearRect(0,0,W,H);ctx.textAlign='center';ctx.lineJoin='round';
  if(mode!=='won'){const show=F.length<=60?F:alive.length<=60?alive:[],tags=[];
    for(const f of show){if(f.out&&t-f.out.t>2.4)continue;v3.set(f.x,f.y+f.s*(f.out?.5:.72),f.z).project(G.cam);if(v3.z>1||Math.abs(v3.x)>1.1)continue;const x=(v3.x+1)*W/2,y=(1-v3.y)*H/2,d=v3.z;v3.set(f.x,f.y,f.z).project(G.cam);tags.push([d,x,y,Math.abs((1-v3.y)*H/2-y),f])}
    tags.sort((a,b)=>b[0]-a[0]);
    for(const [,x,y,h,f] of tags){ctx.font=`800 ${clamp(h*.34,12,19)}px "Barlow",system-ui,sans-serif`;ctx.globalAlpha=f.out?.65:1;ctx.strokeStyle='#23202e';ctx.lineWidth=4;ctx.fillStyle='#fff';const n=cut(f.name);ctx.strokeText(n,x,y-5);ctx.fillText(n,x,y-5)}ctx.globalAlpha=1}
  if(lively())for(const w of words){const a=rt-w.t;v3.set(w.x,150,w.z).project(G.cam);const x=clamp((v3.x+1)*W/2,W*.2,W*.8),y=clamp((1-v3.y)*H/2-20,H*.25,H*.8),z=Math.min(W*.15,H*.17)*(w.big?1.25:.85)*(1+.45*Math.exp(-a*20));ctx.save();ctx.globalAlpha=clamp((.75-a)*6,0,1);ctx.translate(x,y);ctx.rotate(-.13);ctx.transform(1,0,-.16,1,0,0);ctx.font=`${z}px Anton,Impact,sans-serif`;ctx.textBaseline='middle';
    for(const [l,c] of[[z*.26,'#23202e'],[z*.12,'#fff']]){ctx.lineWidth=l;ctx.strokeStyle=c;ctx.strokeText(w.w,0,0)}ctx.fillStyle='#e8352b';ctx.fillText(w.w,0,0);ctx.restore();ctx.textBaseline='alphabetic'}
}
function set(id,v){const e=$(id);if(e.textContent!==v)e.textContent=v}
function hud(){
  const run=mode!=='idle',left=run?T-elp:st.dur;
  set('clock',fmt(left));$('bar').firstChild.style.transform=`scaleX(${run?left/T:1})`;$('hud').classList.toggle('last',mode==='hunt'&&left<=5);
  const n=alive.length;set('left',!run?`${n} ${n===1?'fly':'flies'} ready`:n===2&&mode==='hunt'?'Final two':`${n} still buzzing`);
  if(run)set('rhead',`${n} of ${F.length} still buzzing`);
}

/* ---------- panel ---------- */
const PRE=[[10,'10 s'],[20,'20 s'],[30,'30 s'],[60,'1 min'],[120,'2 min'],[300,'5 min']];
function save(){try{localStorage.setItem(KEY,JSON.stringify(st));localStorage.setItem(SHARED,st.text)}catch{}}
function readTime(){st.dur=clamp(Math.round((+$('mins').value||0)*60+(+$('secs').value||0)),5,3600);showTime()}
function showTime(){$('mins').value=Math.floor(st.dur/60);$('secs').value=st.dur%60;marks()}
function marks(){for(const b of $('pre').children)b.setAttribute('aria-pressed',+b.dataset.s===st.dur)}
function draw(){ // everything in the side panel
  const a=names(),dup=a.length-new Set(a).size;set('count',`Names (${a.length})`);
  set('hint',a.length>MAX?`Only the first ${MAX.toLocaleString()} names will play.`:dup?`${dup} repeated ${dup===1?'name':'names'}. Each copy flies, so repeats have a better chance.`:st.text===SAMPLE?'Sample names. Paste your own list over them.':'One name per line.');
  $('dedupe').hidden=!dup;$('start').textContent=st.log.length?`Start round ${st.log.length+1}`:'Start swatting';
  $('hist').hidden=!st.log.length;const ol=$('log');ol.textContent='';
  st.log.map((e,i)=>[e,i]).reverse().forEach(([e,i])=>{const li=document.createElement('li'),d=document.createElement('div'),b=document.createElement('b'),s=document.createElement('span');
    b.textContent=e.name;s.textContent=`Round ${i+1}, beat ${e.of-1}${e.removed?', removed from list':''}`;d.append(b,s);li.append(d);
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
$('vol').addEventListener('change',()=>{if(mode!=='hunt')bar(784)});
$('drums').addEventListener('change',()=>{st.drums=$('drums').checked;save()});
if(calm.matches){$('action').disabled=true;$('actionnote').textContent='Off because this device is set to reduce motion.'}
$('action').addEventListener('change',()=>{st.action=$('action').checked;shot=null;save()});
$('test').onclick=()=>{audio();if(!st.sound)sound(true);horn();setTimeout(()=>whoosh(.3),450);setTimeout(()=>smack(1),600)};
$('muted').onclick=()=>{audio();sound(!st.sound)};
const full=()=>{(document.fullscreenElement?document.exitFullscreen():$('stage').requestFullscreen()).catch(()=>{})};
if(document.fullscreenEnabled)$('full').onclick=full;else $('full').hidden=true;
$('copy').onclick=async()=>{const b=$('copy');try{await navigator.clipboard.writeText(st.log.map((e,i)=>`Round ${i+1}: ${e.name}`).join('\n'));b.textContent='Copied'}catch{b.textContent='Copy failed'}setTimeout(()=>b.textContent='Copy',1500)};
$('wipe').onclick=()=>{st.log=[];save();draw();toIdle()};
addEventListener('keydown',e=>{if(e.target.closest('input,textarea,button')||e.metaKey||e.ctrlKey||e.altKey)return;const k=e.key.toLowerCase();if(k===' '){e.preventDefault();pause()}else if(k==='m')sound(!st.sound);else if(k==='f'&&document.fullscreenEnabled)full()});

let booted=false;
// Saved data is checked field by field, so a damaged or tampered value can never reach the game.
const SHARED='lns-names',LIMIT=200000;
function restore(){
  let d={},t=null;try{d=JSON.parse(localStorage.getItem(KEY))||{};t=localStorage.getItem(SHARED)}catch{}
  const own=k=>Object.hasOwn(d,k)?d[k]:undefined,bool=k=>{if(typeof own(k)==='boolean')st[k]=own(k)},num=(k,a,b)=>{if(Number.isFinite(own(k)))st[k]=clamp(own(k),a,b)};
  if(typeof own('text')==='string')st.text=own('text').slice(0,LIMIT);if(t!==null)st.text=t.slice(0,LIMIT);
  num('dur',5,3600);st.dur=Math.round(st.dur);num('vol',.01,1);for(const k of['sound','drums','action'])bool(k);if(['auto','0','1','2'].includes(own('gfx')))st.gfx=own('gfx');
  st.log=(Array.isArray(own('log'))?own('log'):[]).slice(-200).filter(e=>e&&typeof e.name==='string').map(e=>({name:e.name.slice(0,200),of:clamp(e.of|0,2,1000),removed:e.removed===true,...(Number.isInteger(e.at)?{at:clamp(e.at,0,100000)}:{})}));
}
function boot(){
  if(booted)return;booted=true;
  restore();
  $('names').value=st.text;showTime();st.vol=clamp(+st.vol||.8,.01,1);$('drums').checked=st.drums!==false;$('action').checked=st.action&&!calm.matches;sound(st.sound);draw();resize();size=sizeFor(names().length);preview();
  const ro=new ResizeObserver(resize);ro.observe($('stage'));
  requestAnimationFrame(ms=>{prev=ms/1000;frame(ms)});
  $('gfx').value=st.gfx??'auto';load3d();
}
const wait=ms=>new Promise(r=>setTimeout(r,ms)),within=(p,ms)=>Promise.race([p,wait(ms).then(()=>{throw new Error('timed out')})]);
// Only these two files, both from this site, can ever be loaded by the game.
const FILES={three:'../vendor/three-0.160.0.min.js',models:'flies-models.js'},local=window.trustedTypes?.createPolicy('local-files',{createScriptURL:k=>{if(!Object.hasOwn(FILES,k))throw new TypeError('blocked');return FILES[k]}})??{createScriptURL:k=>FILES[k]};
function script(k){return new Promise((ok,no)=>{const e=document.createElement('script');e.src=local.createScriptURL(k);e.onload=ok;e.onerror=()=>no(new Error('a game file did not load'));document.head.append(e)})}
// The level being tried is written down first, so if the page crashes the next visit starts one level lower.
const GFX='flies-gfx-1',mem={get(){try{return JSON.parse(localStorage.getItem(GFX))||{}}catch{return{}}},set(v){try{localStorage.setItem(GFX,JSON.stringify(v))}catch{}}};
const say=t=>{$('no3d').hidden=!t;$('no3d').textContent=t};
async function load3d(){
  $('start').disabled=true;say('Laying the table…');
  try{
    await wait(60);const was=mem.get();let drop=(was.drop||0)+(was.trying?1:0);
    if(!window.THREE)await within(script('three'),45000);
    if(!window.FLIES)await within(script('models'),45000);
    const top=st.gfx==null||st.gfx==='auto'?(phone?1:2):+st.gfx;
    for(let q=Math.max(0,top-drop);;q--){
      mem.set({drop:top-q,trying:true});say(q?'Putting out the snacks…':'Drawing the flies…');await wait(60);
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
  }catch(e){reset3d();mem.set({});console.warn(e);say(`The 3D table couldn't start (${String(e.message||e).slice(0,120)}). The draw still works: press Start.`)}
  $('start').disabled=false;
}
function flatPicture(){const gl=G.R.getContext(),w=gl.drawingBufferWidth,b=new Uint8Array(w*4);gl.readPixels(0,gl.drawingBufferHeight>>1,w,1,gl.RGBA,gl.UNSIGNED_BYTE,b);for(let i=4;i<b.length;i+=4)if(Math.abs(b[i]-b[0])>12)return false;return true}
function reset3d(){const g=G;G=null;part.ink=null;try{g?.R.dispose();g?.R.forceContextLoss()}catch{}const o=$('gl'),n=o.cloneNode();o.replaceWith(n)}
$('gfx').addEventListener('change',()=>{st.gfx=$('gfx').value;save();mem.set({});shot=null;reset3d();load3d()});
addEventListener('pagehide',()=>{const v=mem.get();if(v.trying)mem.set({drop:v.drop})}); // leaving early is not a crash
boot();
}

