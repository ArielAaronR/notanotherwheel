{
const $=id=>document.getElementById(id), cv=$('cv'), ctx=cv.getContext('2d'), TAU=Math.PI*2;
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v)), rnd=(a=1,b=0)=>b+Math.random()*(a-b), lerp=(a,b,t)=>a+(b-a)*t;
const calm=matchMedia('(prefers-reduced-motion:reduce)');
const MAX=1000, KEY='turtles-v1';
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
let ac,master,hall,surfLow,surfHigh,noise,claps,nextBeat=0,beat=0,lastTick=99,sprint=false;const gate={};
const every=(k,ms)=>{const n=performance.now();if(n-(gate[k]||0)<ms)return false;gate[k]=n;return true}; // stops big fights piling up
const level=()=>st.sound?Math.pow(st.vol,1.5)*1.1:0;
function buffer(sec,fn){const b=ac.createBuffer(1,ac.sampleRate*sec|0,ac.sampleRate);fn(b.getChannelData(0),ac.sampleRate);return b}
function audio(){
  if(ac){if(ac.state!=='running')ac.resume?.();return}
  try{
    ac=new (window.AudioContext||window.webkitAudioContext)();
    master=ac.createGain();master.gain.value=level();const lim=ac.createDynamicsCompressor();lim.threshold.value=-12;lim.ratio.value=8;lim.attack.value=.003;lim.release.value=.18;const out=ac.createGain();out.gain.value=.78;master.connect(lim).connect(out).connect(ac.destination);
    noise=buffer(3,d=>{for(let i=0;i<d.length;i++)d[i]=Math.random()*2-1});
    // open-air echo, short and soft
    hall=ac.createConvolver();hall.buffer=buffer(.9,d=>{for(let i=0;i<d.length;i++)d[i]=(Math.random()*2-1)*Math.pow(1-i/d.length,4)});const wet=ac.createGain();wet.gain.value=.16;hall.connect(wet).connect(master);
    claps=buffer(5,(d,r)=>{for(let c=0;c<1500;c++){const at=Math.random()*(d.length-900)|0,v=rnd(.32,.06),l=rnd(.006,.002)*r;for(let i=0;i<900;i++)d[at+i]+=(Math.random()*2-1)*v*Math.exp(-i/l)}});
    const bed=(f,q)=>{const s=ac.createBufferSource(),b=ac.createBiquadFilter(),g=ac.createGain();s.buffer=noise;s.loop=true;b.type='bandpass';b.frequency.value=f;b.Q.value=q;g.gain.value=0;s.connect(b).connect(g).connect(master);s.start(0,Math.random()*2);return g};
    surfLow=bed(340,.5);surfHigh=bed(2600,.4);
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
const whoosh=(v=.12)=>{if(every('whoosh',90))hiss('bandpass',600,1900,1.5,.13,v,0,.05,false)};
const drum=(at=0,v=.8)=>{tone('sine',140,62,.24,v,at,.002);hiss('lowpass',900,200,.7,.04,v*.35,at,.001)};
const shaker=(at,v)=>hiss('highpass',6500,5200,.6,.045,v,at,.008,false);
// a wooden marimba bar
const bar=(f,at=0,v=.2)=>{tone('sine',f,f*.998,.42,v,at,.002);tone('sine',f*3.93,f*3.9,.09,v*.35,at,.001);tone('triangle',f*2,f*1.99,.12,v*.18,at,.001)};
const crack=(v=.5)=>{if(!every('crack',45))return;for(let i=0;i<3;i++)hiss('bandpass',rnd(4200,1800),1500,2.4,.03,v*rnd(1,.4),i*rnd(.05,.02),.001)};
const pop=(v=.3)=>{if(every('pop',50))tone('sine',rnd(420,300),rnd(1100,820),.09,v,0,.002)};
const squawk=(v=.16)=>{if(!every('squawk',500))return;for(const a of[0,.17,.32]){tone('sawtooth',1150,rnd(820,700),.14,v*.45,a,.02);tone('triangle',1500,900,.14,v,a,.02)}};
const clack=(v=.4)=>{if(!every('clack',140))return;for(const a of[0,.09,.2]){tone('triangle',1500,900,.04,v,a,.001);hiss('bandpass',2600,1800,1.2,.03,v,a,.001)}};
const snore=(v=.1)=>{if(every('snore',700)){tone('sine',520,330,.35,v,0,.08);tone('sine',620,390,.4,v*.8,.3,.08)}};
const boing=(v=.2)=>{if(every('boing',300)){tone('triangle',240,520,.13,v,0,.005);tone('triangle',420,190,.2,v,.13,.005)}};
const splash=(v=.8)=>{hiss('lowpass',5200,500,.6,.7,v,0,.004);hiss('bandpass',2400,900,.7,1.1,v*.6,.07,.05);tone('sine',170,60,.25,v*.6,0,.002)};
const horn=()=>{[523,659,784,1047].forEach((f,i)=>bar(f,i*.07,.22));drum(0,.6)};
const tick=n=>{bar(n===1?1047:784,0,.24);drum(0,.35)};
const cheer=(len,v)=>{voices(12,260,620,1.25,len,v,1200);hiss('bandpass',900,1500,.6,len,v*.6,0,len*.2)};
function fanfare(){
  splash();[[523,.25],[659,.4],[784,.55],[1047,.7],[784,.95],[880,1.1],[1047,1.25],[1319,1.55]].forEach(([f,a])=>{bar(f,a,.24);bar(f/2,a,.14)});
  for(const a of[.25,.55,.7,.95,1.25,1.55])drum(a,.45);cheer(2.6,.3);hiss('bandpass',2000,1700,.35,4.2,.6,.6,.5,false,claps);
}
const farewell=()=>[784,659,523].forEach((f,i)=>bar(f,i*.13,.2)),welcome=()=>[523,784].forEach((f,i)=>bar(f,i*.13,.2));
// a small beach band: bass drum, shaker and marimba, a little quicker near the end
const CHORDS=[[262,330,392,523],[196,247,294,392],[220,262,330,440],[175,220,262,349]],RIFF=[0,2,1,3,2,1,3,2];
function music(){
  if(!ac)return;const quiet=paused?0:1,sw=.5+.5*Math.sin(now*.9);
  surfLow.gain.setTargetAtTime(quiet*(.05+.09*sw+(mode==='won'?.08:0)),ac.currentTime,.3);surfHigh.gain.setTargetAtTime(quiet*(.008+.035*sw*sw),ac.currentTime,.3);
  if(mode!=='race'||paused){nextBeat=0;return}
  const left=T-elp,n=Math.ceil(left);
  if(rate===1&&n<=3&&n>0&&n!==lastTick&&T>6){lastTick=n;tick(n)}
  if(!sprint&&left<=8&&T>=15){sprint=true;cheer(1.6,.18)}
  if(!st.drums)return;const c=ac.currentTime,gap=left<8?.135:.165;
  if(!nextBeat||nextBeat<c-.3)nextBeat=c+.05;
  while(nextBeat<c+.1){const b=beat++,i=b%8,ch=CHORDS[(b>>4)%4],a=nextBeat-c;if(i===0||i===3||i===6)drum(a,.24);shaker(a,i%2?.05:.09);if(i!==5||b%16>8)bar(ch[RIFF[(i+(b>>5))%8]]*(b%32>23?2:1),a,.085);nextBeat+=gap}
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
// contact-hardening soft shadows: sharp where feet touch the sand, blurrier further away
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
/* ---------- the beach. The sea starts at z=0 and lies towards +z; the nest is at z=-L; the track reaches HW each way from the middle ---------- */
const COL=['#e2453c','#2f74e0','#f2b90f','#1fa564','#8f4cc4','#f07f22','#14aeb8','#ee6fa4','#8bc53f','#c98a4b'];
const SKIN=['#8ccf6a','#5fb58a','#b7cf62','#6cbfb4'];
const SUN=[.33,.2,.92].map((v,i,a)=>v/Math.hypot(...a)),SEA=-18,SLOPE=.06;
let W=800,H=600,D=1,G=null; // G holds everything three.js; stays null if 3D can't start
let L=2600,HW=300;
const V=(x,y,z)=>new THREE.Vector3(x,y,z),step=(a,b,x)=>{const t=clamp((x-a)/(b-a),0,1);return t*t*(3-2*t)};
// the height of the sand; the shaders below use the same sums
function land(x,z){
  const a=Math.abs(x),dry=1-step(-190,-40,z),s=z+300,run=.5*(s+Math.sqrt(s*s+3600));
  return -SLOPE*run+dry*(Math.sin(x*.011+1)*Math.sin(z*.009)*3.2+Math.sin(x*.023+z*.017)*1.7)
    +step(HW+130,HW+900,a)*(1-step(-900,-60,z))*(105+38*Math.sin(x*.004+z*.006))+(1-step(-L-900,-L-230,z))*125;
}
const LAND=`uniform float uL,uHW;float land(vec2 p){float a=abs(p.x),dry=1.-smoothstep(-190.,-40.,p.y),s=p.y+300.,run=.5*(s+sqrt(s*s+3600.));
  return -${SLOPE}*run+dry*(sin(p.x*.011+1.)*sin(p.y*.009)*3.2+sin(p.x*.023+p.y*.017)*1.7)+smoothstep(uHW+130.,uHW+900.,a)*(1.-smoothstep(-900.,-60.,p.y))*(105.+38.*sin(p.x*.004+p.y*.006))+(1.-smoothstep(-uL-900.,-uL-230.,p.y))*125.;}
  uniform float uT,uSurge;float tide(float x){return ${SEA}.+.7+1.25*sin(uT*.9+sin(x*.006)*.9)+.45*sin(x*.021+uT*.5)+.25*sin(x*.057-uT*.7)+uSurge;}
  `;
const tide=(x,t)=>SEA+.7+1.25*Math.sin(t*.9+Math.sin(x*.006)*.9)+.45*Math.sin(x*.021+t*.5)+.25*Math.sin(x*.057-t*.7)+(G?.env.uSurge.value||0);
// High-dynamic-range sunrise, painted from noise: a low sun over the sea, warm horizon, pink-lit cloud. "studio" is the softer copy used for reflections.
function hdrSky(w,studio){
  const h=w/2,d=new Uint16Array(w*h*4),half=THREE.DataUtils.toHalfFloat,cl=fbm2(5,6,21);
  for(let j=0;j<h;j++){const e=((j+.5)/h-.5)*Math.PI,y=Math.sin(e),c=Math.cos(e);for(let i=0;i<w;i++){
    const a=((i+.5)/w-.5)*TAU,x=Math.cos(a)*c,z=Math.sin(a)*c,up=Math.max(0,y),m=Math.max(0,x*SUN[0]+y*SUN[1]+z*SUN[2]),side=.5+.5*(x*SUN[0]+z*SUN[2]),hz=Math.pow(1-up,4.5),mid=Math.pow(1-up,1.6);
    let r=lerp(.10,.42,mid),g=lerp(.38,.74,mid),b=lerp(.86,1.0,mid);
    r=lerp(r,1.0+.5*side,hz);g=lerp(g,.80+.06*side,hz);b=lerp(b,.74-.26*side,hz);
    if(y>.01){const s=.2/(y+.16),k=clamp((cl(((x*s*.6+.5)%1+1)%1,((z*s*.6+.5)%1+1)%1)-.5)*3.6,0,1)*step(.01,.12,y),lit=.6+.7*Math.pow(m,3);r=lerp(r,1.12*lit+.1,k*.75);g=lerp(g,.80*lit+.16,k*.75);b=lerp(b,.78*lit+.22,k*.75)}
    const glow=Math.pow(m,9)*.42+Math.pow(m,90)*1.1;r+=glow*1.2;g+=glow*.72;b+=glow*.32;if(m>.9988){const f=studio?16:9;r+=f;g+=f*.86;b+=f*.6}
    if(y<0){const k=clamp(-y*6,0,1);r=lerp(r,.62,k);g=lerp(g,.47,k);b=lerp(b,.34,k)}
    const o=(j*w+i)*4;d[o]=half(r);d[o+1]=half(g);d[o+2]=half(b);d[o+3]=half(1)}}
  const t=new THREE.DataTexture(d,w,h,THREE.RGBAFormat,THREE.HalfFloatType);t.mapping=THREE.EquirectangularReflectionMapping;t.wrapS=THREE.RepeatWrapping;t.minFilter=t.magFilter=THREE.LinearFilter;t.needsUpdate=true;return t;
}
const SKYAT='vec3 skyAt(vec3 n){return texture2D(tS,vec2(atan(n.z,n.x)*.15915494+.5,asin(clamp(n.y,-1.,1.))*.31830989+.5)).rgb;}';
function skyDome(tex){const m=new THREE.Mesh(new THREE.SphereGeometry(8000,40,24),new THREE.ShaderMaterial({side:THREE.BackSide,depthWrite:false,uniforms:{tS:{value:tex}},vertexShader:'varying vec3 d;void main(){d=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
  fragmentShader:'varying vec3 d;uniform sampler2D tS;'+SKYAT+'void main(){gl_FragColor=vec4(skyAt(normalize(d)),1.);\n#include <colorspace_fragment>\n}'}));m.renderOrder=-9;m.frustumCulled=false;return m}
// Sand: raised by the graphics card, rippled by the wind, dark and glossy where the waves have just been
function sandMat(q,maps,u){
  const m=q?new THREE.MeshStandardMaterial({color:'#fff',roughness:1}):new THREE.MeshLambertMaterial({color:'#fff'});
  m.onBeforeCompile=s=>{Object.assign(s.uniforms,u,q?{tN:{value:maps.concrete.packed}}:{});
    s.vertexShader='varying vec3 vP;'+LAND+s.vertexShader.replace('#include <beginnormal_vertex>',`vec2 wp=(modelMatrix*vec4(position,1.)).xz;float h0=land(wp);vec3 objectNormal=normalize(vec3(land(wp-vec2(5.,0.))-land(wp+vec2(5.,0.)),10.,land(wp-vec2(0.,5.))-land(wp+vec2(0.,5.))));`).replace('#include <begin_vertex>','vec3 transformed=vec3(position.x,h0,position.z);vP=vec3(wp.x,h0,wp.y);');
    s.fragmentShader='varying vec3 vP;'+LAND+(q?'uniform sampler2D tN;\n':'')+s.fragmentShader.replace('#include <color_fragment>',`#include <color_fragment>
      float hs=land(vP.xz),wet=(1.-smoothstep(${SEA}.+1.6,${SEA}.+3.6+sin(vP.x*.013)*.7,hs))*smoothstep(-260.,-60.,vP.z),n1=0.;
      ${q?'vec4 s1=texture2D(tN,vP.xz/520.),s2=texture2D(tN,vP.xz/83.+.3),s3=texture2D(tN,vP.xz/21.);n1=s1.a-.7;':'n1=.05*sin(vP.x*.02)*sin(vP.z*.016);'}
      float rp=sin((vP.z+vP.x*.35)*.16+${q?'s1.b*14.':'sin(vP.x*.01)*3.'});
      vec3 sand=mix(vec3(.80,.555,.33),vec3(.90,.69,.45),clamp(.5+n1*1.6+rp*.10,0.,1.))${q?'*(.80+.28*s2.a)*(.93+.1*s3.a)':''};
      diffuseColor.rgb=mix(sand,vec3(.37,.245,.155),wet*.9);`);
    if(q)s.fragmentShader=s.fragmentShader.replace('#include <roughnessmap_fragment>','float roughnessFactor=mix(.93,.13,wet*wet);').replace('#include <normal_fragment_maps>',`#include <normal_fragment_maps>
      {float fd=1./(1.+dot(vViewPosition,vViewPosition)*1.2e-6);vec2 b=((s2.rg-.5)*.55+(s3.rg-.5)*.5)*fd;b.y+=cos((vP.z+vP.x*.35)*.16+s1.b*14.)*.10*fd;normal=normalize(normal+(viewMatrix*vec4(b.x,0.,b.y,0.)).xyz*(1.-wet*.88));}`)};
  m.customProgramCacheKey=()=>'sand'+q;return m;
}
// Sea: the sky mirrored in moving ripples, clear over the shallows, with foam wherever it runs thin
function seaMat(q,sky,u){
  return new THREE.ShaderMaterial({transparent:true,depthWrite:false,uniforms:{...u,tS:{value:sky},sun:{value:V(...SUN)}},
    vertexShader:LAND+`varying vec3 vP;void main(){vec4 p=modelMatrix*vec4(position,1.);float out_=smoothstep(60.,900.,p.z);p.y=tide(p.x)+out_*(sin(p.z*.012-uT*1.1+p.x*.003)*5.+sin(p.x*.011+p.z*.007+uT*.8)*3.);vP=p.xyz;gl_Position=projectionMatrix*viewMatrix*p;}`,
    fragmentShader:LAND+`varying vec3 vP;uniform sampler2D tS;uniform vec3 sun;${SKYAT}
      float hs(vec2 p){return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453);}float vn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hs(i),hs(i+vec2(1,0)),f.x),mix(hs(i+vec2(0,1)),hs(i+vec2(1,1)),f.x),f.y);}
      float fb(vec2 p){return vn(p)*.55+vn(p*2.1+7.)*.3+vn(p*4.3+3.)*.15;}
      float rip(vec2 p){return fb(p*.022+vec2(uT*.16,uT*.23))+.45*fb(p*.07-vec2(uT*.3,-uT*.22));}
      void main(){float dep=vP.y-land(vP.xz);if(dep<0.)discard;vec3 E=cameraPosition-vP;float D=length(E);vec3 v=E/D;
        float e=2.+D*.004,r0=rip(vP.xz);vec2 g=vec2(rip(vP.xz+vec2(e,0.))-r0,rip(vP.xz+vec2(0.,e))-r0)/e;vec3 n=normalize(vec3(-g.x*5.5,1.,-g.y*5.5)*vec3(1.,1.+D*.0006,1.));
        float fr=.03+.97*pow(1.-max(dot(n,v),0.),5.);vec3 r=reflect(-v,n);r.y=abs(r.y);
        vec3 deep=mix(vec3(.11,.62,.60),vec3(.012,.17,.30),smoothstep(4.,75.,dep)),col=mix(deep*1.05,min(skyAt(r),vec3(3.)),fr);
        col+=vec3(1.,.78,.5)*pow(max(dot(r,sun),0.),420.)*9.*smoothstep(0.,6.,dep);
        float ns=fb(vP.xz*.075+vec2(0.,uT*.12)),lace=smoothstep(.50,.62,fb(vP.xz*.05+vec2(uT*.05,-uT*.16)));
        float edge=smoothstep(1.15+ns*.7,.15,dep);float bz=dep*.42-uT*.62+ns*1.7+sin(vP.x*.006)*1.4,band=smoothstep(.72,.98,sin(bz)*.5+.5)*smoothstep(15.,3.,dep)*(.35+.65*lace);
        float foam=clamp(max(edge,max(band,lace*smoothstep(4.6,.6,dep)*.8)),0.,1.);col=mix(col,vec3(1.02,.98,.94),foam*.94);
        float al=max(mix(.30,.97,smoothstep(0.,17.,dep)),foam*.95)*smoothstep(0.,.18,dep);al=max(al,fr*smoothstep(0.,1.5,dep));
        vec3 far=skyAt(normalize(vec3(-v.x,.012,-v.z)));float f=smoothstep(2200.,7400.,D);col=mix(col,far,f);al=max(al,f);
        gl_FragColor=vec4(col,al);
        #include <colorspace_fragment>
      }`});
}
// lens and film: glow, motion blur, tone mapping, colour grade, vignette and grain
function cinePost(q){
  const T=THREE,half=T.HalfFloatType,mk=o=>new T.WebGLRenderTarget(4,4,o),rt=mk({type:half,samples:4}),b1=mk({type:half,depthBuffer:false}),b2=mk({type:half,depthBuffer:false}),vs='varying vec2 q;void main(){q=uv;gl_Position=vec4(position.xy,0.,1.);}',taps=q>1?12:7;
  const u={tD:{value:rt.texture},tB:{value:b1.texture},inv:{value:new T.Matrix4()},prev:{value:new T.Matrix4()},eye:{value:V(0,0,0)},foc:{value:900},mb:{value:0},time:{value:0},blur:{value:0}};
  const frag=`varying vec2 q;uniform sampler2D tD,tB;uniform mat4 inv,prev;uniform vec3 eye;uniform float foc,mb,time,blur;
    vec3 aces(vec3 v){v=mat3(.59719,.076,.0284,.35458,.90834,.13383,.04823,.01566,.83777)*v;vec3 a=v*(v+.0245786)-.000090537,b=v*(.983729*v+.432951)+.238081;return clamp(mat3(1.60475,-.10208,-.00327,-.53108,1.10813,-.07276,-.07367,-.00605,1.07602)*(a/b),0.,1.);}
    vec3 grade(vec3 x){float l=dot(x,vec3(.2126,.7152,.0722));x=mix(vec3(l),x,1.2);x=mix(x,x*x*(3.-2.*x),.24);x+=mix(vec3(-.006,.004,.018),vec3(.016,.006,-.014),smoothstep(.05,.7,l))*(1.-l);return max(x,0.);}
    void main(){vec4 wp=inv*vec4(q*2.-1.,1.,1.),pp=prev*vec4(eye+normalize(wp.xyz/wp.w-eye)*foc,1.);vec2 vel=(q-(pp.xy/pp.w*.5+.5))*mb;float vl=length(vel);vel*=min(1.,.06/max(vl,1e-5));
      float jt=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))));vec3 col=vec3(0.);
      if(vl>.0008||blur>.012){for(int i=0;i<${taps};i++){float t=(float(i)+jt)/${taps}.;col+=min(texture2D(tD,q+vel*(t-.5)+(.5-q)*blur*.22*t).rgb,vec3(10.));}col/=${taps}.;}else col=texture2D(tD,q).rgb;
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
    size(w,h){rt.setSize(w,h);const k=q>1?4:5,a=Math.max(8,w/k|0),b=Math.max(8,h/k|0);b1.setSize(a,b);b2.setSize(a,b);uB.d.value.set(1.2/w,1.2/h);this.a=a;this.b=b},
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
  const m=window.TURTLES[name],raw=(t,A)=>{const b=atob(t),u=new Uint8Array(b.length);for(let i=0;i<b.length;i++)u[i]=b.charCodeAt(i);return new A(u.buffer)},g=new THREE.BufferGeometry(),f=(t,A,k,n)=>new THREE.BufferAttribute(Float32Array.from(raw(t,A),x=>x/k),n);
  g.setAttribute('position',f(m.v,Int16Array,300,3));g.setAttribute('normal',f(m.n,Int8Array,127,3));g.setAttribute('color',f(m.c,Uint8Array,255,3));g.setAttribute('ao',f(m.a,Uint8Array,255,1));g.setIndex(new THREE.BufferAttribute(raw(m.i,Uint16Array),1));return g;
}
// the same part for the other side of the body
function flip(g0){const g=g0.clone(),p=g.attributes.position,n=g.attributes.normal,i=g.index.array.slice();for(let k=0;k<p.count;k++){p.setX(k,-p.getX(k));n.setX(k,-n.getX(k))}for(let k=0;k<i.length;k+=3){const t=i[k];i[k]=i[k+1];i[k+1]=t}g.setIndex(new THREE.BufferAttribute(i,1));return g}
function actors(S,q,maps){
  const T=THREE,sph=(r,...a)=>new T.SphereGeometry(r,20,14,...a),box=(x,y,z)=>new T.BoxGeometry(x,y,z);let mats;
  if(q)mats={skin:surface(maps.skin.packed,{size:16,bump:.5,rough:[.34,.6],skin:1,envMapIntensity:.8}),shell:surface(maps.leather.packed,{size:34,bump:.35,rough:[.16,.4],envMapIntensity:.95}),egg:surface(maps.skin.packed,{size:40,bump:.25,rough:[.35,.6],side:T.DoubleSide}),eye:surface(maps.skin.packed,{size:60,bump:0,rough:[.04,.09]}),crab:surface(maps.leather.packed,{size:18,bump:.6,rough:[.2,.5]}),feather:surface(maps.cloth.packed,{size:16,bump:.3,rough:[.6,.9]}),rough:surface(maps.concrete.packed,{size:50,bump:.9,rough:[.6,.95]}),leaf:surface(maps.cloth.packed,{size:30,bump:.4,rough:[.4,.7],side:T.DoubleSide})};
  else{const g=new T.DataTexture(new Uint8Array([120,120,200,255]),4,1,T.RedFormat);g.minFilter=g.magFilter=T.NearestFilter;g.needsUpdate=true;const m=new T.MeshToonMaterial({vertexColors:true,gradientMap:g,side:T.DoubleSide});mats=new Proxy({},{get:()=>m})}
  const P=(n,m,cap,shadow)=>part(S,meshOf(n),mats[m],cap,shadow),pair=(n,m,cap)=>{const g=meshOf(n);return[part(S,flip(g),mats[m],cap),part(S,g,mats[m],cap)]},solid=(rows,m,cap)=>part(S,bakeAO(build(rows)),mats[m],cap),E=[-1,1];
  const set=(l,cap)=>({shell:P(l+'.shell','shell',cap),body:P(l+'.body','skin',cap),head:P(l+'.head','skin',cap),front:pair(l+'.front','skin',cap),hind:pair(l+'.hind','skin',cap),egg:P(l+'.egg','egg',cap),cup:P(l+'.cup','egg',cap),lid:P(l+'.lid','egg',cap)});
  const eye=E.flatMap(s=>[[sph(6.6),'#fffdf6',s*10,11.5,24.2],[sph(5.3),'#1a0f0a',s*11.1,11.7,26.2,0,0,0,1,1.08,1],[sph(1.7),'#ffffff',s*11.6,14.3,30.6],[sph(.85),'#ffffff',s*14.1,9.6,30]]);
  return{hi:set('hi',16),lo:set('lo',MAX),eye:solid(eye,'eye',MAX),lid:solid(E.map(s=>[sph(7.1),0,s*10.3,11.6,24.6]),'skin',MAX),brow:null,
    crab:P('crab','crab',24),claw:pair('claw','crab',24),gull:P('gull','feather',24),wing:pair('wing','feather',24),flower:P('flower','crab',1),
    fan:P('fan','crab',420),star:P('star','rough',160),scallop:P('scallop','shell',260),rock:P('rock','rough',160),log:P('log','rough',60),
    trunk:part(S,trunkGeo(),mats.rough,60),frond:part(S,frondGeo(),mats.leaf,700),grass:part(S,grassGeo(),mats.leaf,900),
    dust:part(S,build([[new T.IcosahedronGeometry(1,1),'#ffffff']]),new T.MeshLambertMaterial({vertexColors:true,emissive:'#3a2c20'}),420),
    drop:part(S,build([[sph(1),'#ffffff']]),q?new T.MeshStandardMaterial({color:'#dff7ff',roughness:.08,vertexColors:true,emissive:'#4a6a70'}):new T.MeshBasicMaterial({color:'#e8fbff',vertexColors:true}),420,false),
    chip:part(S,build([[box(1,1,1),0]]),new T.MeshBasicMaterial({vertexColors:true}),500,false),
    blob:q?flatPart(S,'18,10,6',.5,MAX):null,track:q?flatPart(S,'96,58,30',.62,TRACKS):null};
}
function flatPart(S,rgb,a,cap){const g=new THREE.PlaneGeometry(2,2);g.rotateX(-Math.PI/2);const [r,gg,b]=rgb.split(',').map(v=>v/255);
  return part(S,g,new THREE.MeshBasicMaterial({color:new THREE.Color().setRGB(r,gg,b,THREE.SRGBColorSpace),transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-3,polygonOffsetUnits:-3,map:paintTex(128,128,x=>{const g=x.createRadialGradient(64,64,4,64,64,64);g.addColorStop(0,`rgba(255,255,255,${a})`);g.addColorStop(.5,`rgba(255,255,255,${a*.45})`);g.addColorStop(1,'rgba(255,255,255,0)');x.fillStyle=g;x.fillRect(0,0,128,128)})}),cap,false)}
// palms and dune grass, bent out of simple strips
function strips(fn){const pos=[],col=[],c=new THREE.Color(),quad=(a,b,d,e,k)=>{for(const p of[a,b,d,a,d,e])pos.push(...p);c.set(k);for(let i=0;i<6;i++)col.push(c.r,c.g,c.b)};fn(quad);const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));g.setAttribute('color',new THREE.Float32BufferAttribute(col,3));g.computeVertexNormals();return bakeAO(g)}
const trunkGeo=()=>strips(q=>{const ring=i=>{const t=i/12,y=t*330,cx=70*t*t,r=(15-6*t)*(i%2?1.12:.95);return[...Array(9)].map((_,k)=>{const a=k/8*TAU;return[cx+Math.cos(a)*r,y,Math.sin(a)*r]})};for(let i=0;i<12;i++){const a=ring(i),b=ring(i+1);for(let k=0;k<8;k++)q(a[k],b[k],b[k+1],a[k+1],i%2?'#8a6546':'#a27a55')}});
const frondGeo=()=>strips(q=>{const at=t=>[t*165,34*Math.sin(t*2.2)-85*t*t,0];for(let i=0;i<15;i++){const t=(i+.6)/15,u=t+.045,a=at(t),b=at(u),l=(1-Math.pow(Math.abs(t*2-.8)/1.25,2))*58;for(const s of[-1,1]){const tip=[a[0]+24,a[1]-l*.42,s*l],k=i%2?'#2f8f45':'#3fa552';q(a,tip,tip,b,k)}q([a[0]-6,a[1]+1,-1.6],[b[0],b[1]+1,-1.2],[b[0],b[1]+1,1.2],[a[0]-6,a[1]+1,1.6],'#a9b85a')}});
const grassGeo=()=>strips(q=>{for(let i=0;i<15;i++){const a=i*2.4,r=3+i*.7,x=Math.cos(a)*r,z=Math.sin(a)*r,h=30+((i*37)%19),lx=Math.cos(a)*(8+i%5*3),lz=Math.sin(a)*(8+i%4*3),n=[-Math.sin(a)*2,0,Math.cos(a)*2],m=[x+lx*.35,h*.6,z+lz*.35],tip=[x+lx,h,z+lz];q([x-n[0],-4,z-n[2]],[m[0]-n[0]*.7,m[1],m[2]-n[2]*.7],[m[0]+n[0]*.7,m[1],m[2]+n[2]*.7],[x+n[0],-4,z+n[2]],'#7d9a4a');q([m[0]-n[0]*.7,m[1],m[2]-n[2]*.7],tip,tip,[m[0]+n[0]*.7,m[1],m[2]+n[2]*.7],'#b5bd62')}});
function paintTex(w,h,fn){const c=document.createElement('canvas');c.width=w;c.height=h;fn(c.getContext('2d'));const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;t.anisotropy=8;return t}
const TRACKS=3600;
function beach(S,q,maps,sky){
  const T=THREE,uT={value:0},uSurge={value:0},uC={value:0},uL={value:L},uHW={value:HW},u={uT,uSurge,uL,uHW},n=q>1?230:150,add=o=>{o.frustumCulled=false;S.add(o);return o};
  // one sheet of sand that travels with the camera: fine in the middle, coarse at the edges
  const g=new T.PlaneGeometry(2,2,n,n);g.rotateX(-Math.PI/2);const p=g.attributes.position,far=v=>v*1500+Math.pow(v,5)*5200;for(let i=0;i<p.count;i++)p.setXYZ(i,far(p.getX(i)),0,far(p.getZ(i)));
  const sand=add(new T.Mesh(g,sandMat(q,maps,u)));sand.receiveShadow=true;
  const wg=new T.PlaneGeometry(2,1,150,150);wg.rotateX(-Math.PI/2);const wp=wg.attributes.position;for(let i=0;i<wp.count;i++){const a=wp.getX(i),b=wp.getZ(i)+.5;wp.setXYZ(i,a*2000+Math.pow(a,5)*6500,0,-160+b*900+Math.pow(b,4)*7800)}
  const sea=add(new T.Mesh(wg,seaMat(q,sky,u)));sea.renderOrder=3;
  // the finish: two driftwood poles with bunting and a banner that reads from both sides
  const gate=new T.Group();S.add(gate);const wood=new T.MeshStandardMaterial({color:'#b89470',roughness:.85}),poles=[-1,1].map(s=>{const o=new T.Mesh(new T.CylinderGeometry(6,9,270,10),wood);o.castShadow=true;o.rotation.z=s*.05;gate.add(o);return o});
  const face='Anton,Impact,sans-serif',tex=paintTex(1024,192,x=>{x.fillStyle='#fff4dc';x.fillRect(0,0,1024,192);x.fillStyle='#0f7f8c';x.fillRect(0,0,1024,16);x.fillRect(0,176,1024,16);x.fillStyle='#0d2b33';x.font='128px '+face;x.textAlign='center';x.textBaseline='middle';x.fillText('THE SEA',512,102);for(const X of[150,874]){x.strokeStyle='#e2453c';x.lineWidth=13;x.lineCap='round';for(const o of[-22,22]){x.beginPath();for(let i=-60;i<=60;i+=4)x.lineTo(X+i,98+o+Math.sin(i*.105)*11);x.stroke()}}});
  const bm=new T.MeshStandardMaterial({map:tex,roughness:.8});for(const r of[0,Math.PI]){const o=new T.Mesh(new T.PlaneGeometry(300,56),bm);o.position.set(0,205,r?-.5:.5);o.rotation.y=r;o.castShadow=!r;gate.add(o)}
  const flags=new T.InstancedMesh(new T.BufferGeometry().setAttribute('position',new T.Float32BufferAttribute([-11,0,0,11,0,0,0,-27,0],3)).setAttribute('normal',new T.Float32BufferAttribute([0,0,1,0,0,1,0,0,1],3)),new T.MeshStandardMaterial({side:T.DoubleSide,roughness:.8}),44);flags.frustumCulled=false;gate.add(flags);
  const m=new T.Matrix4(),c=new T.Color();let still=[],fans=[];
  // set the scene for this length and width of track. Same layout every time, so nothing jumps between rounds
  function dress(){
    uL.value=L;uHW.value=HW;let sd=7;const r=(a=1,b=0)=>{sd=(sd*16807)%2147483647;return b+sd/2147483647*(a-b)},put=(k,x,z,s,o={})=>{const y=land(x,z)+(o.y||0);still.push([k,new T.Matrix4().compose(V(x,y,z),new T.Quaternion().setFromEuler(new T.Euler(o.a||0,o.r??r(TAU),o.b||0)),V(s,s*(o.sy||1),s)),new T.Color(o.c||'#fff')])};
    still=[];fans=[];const end=-L-700,side=()=>r()<.5?-1:1;
    for(let z=-40;z>end;z-=lerp(62,34,step(9000,2000,L)))put('scallop',r(HW+260,-HW-260),z+r(20,-20),r(.75,.35),{c:['#fff','#ffd9c9','#e6d8ff'][r(3)|0],y:1});
    for(let z=-60;z>end;z-=95)put('star',side()*r(HW+230,HW*.35),z,r(1.1,.6),{c:['#fff','#ffb0a0','#c9a0ff'][r(3)|0]});
    for(let z=-90;z>end&&still.length<1500;z-=70)put('rock',side()*r(HW+640,HW+75),z+r(30,-30),r(1.5,.4),{y:-6});
    for(let z=-150;z>end;z-=300)put('log',side()*r(HW+330,HW+110),z,r(1.25,.8),{r:r(TAU)});
    for(let z=-330;z>end-300;z-=13)put('grass',side()*r(HW+900,HW+190),z,r(1.5,.7));
    for(let i=0;i<120;i++)put('grass',r(HW+500,-HW-500),-L-r(760,250),r(1.6,.8));
    const palm=(x,z,s)=>{const yaw=r(TAU),top=V(70*s,326*s,0).applyAxisAngle(V(0,1,0),yaw),y=land(x,z)-6;put('trunk',x,z,s,{r:yaw,y:-6});for(let k=0;k<9;k++)still.push(['frond',new T.Matrix4().compose(V(x+top.x,y+top.y,z+top.z),new T.Quaternion().setFromEuler(new T.Euler(r(.2,-.2),k*TAU/9+r(.3),r(.3,-.12),'YXZ')),V(s,s,s)),new T.Color().setHSL(.3+r(.05,-.03),.5,.75)])};
    for(let z=-520,i=0;z>end&&i<44;z-=Math.max(190,L/22),i++)palm((i%2?1:-1)*r(HW+980,HW+560),z,r(1.25,.85));
    for(let i=0;i<9;i++)palm((i-4)*190+r(60,-60),-L-r(760,520),r(1.35,.95));
    // crabs line the track and wave their claws
    const cn=Math.min(360,L/9|0);for(let i=0;i<cn;i++){const s=i%2?1:-1,z=-20-(i+.5)/cn*(L+60);fans.push([s*(HW+r(105,38)),z,-s*Math.PI/2+r(.5,-.5),r(.62,.4),r(9),new T.Color().setHSL(.02+r(.06),.55,r(.95,.72))])}
    poles.forEach((o,i)=>{const x=(i?1:-1)*(HW+22);o.position.set(x,land(x,-46)+115,0)});gate.position.z=-46;
    for(let i=0;i<44;i++){const t=(i+.5)/44*2-1,x=t*(HW+16);m.makeRotationX(0);m.setPosition(x,land(HW,-46)+238-34*(1-t*t),0);flags.setMatrixAt(i,m);flags.setColorAt(i,c.set(COL[i%7]))}flags.instanceMatrix.needsUpdate=true;flags.instanceColor.needsUpdate=true;gate.children.forEach(o=>{if(o.geometry.type==='PlaneGeometry')o.position.y=land(0,-46)+172});
  }
  dress();
  const cloth=gate.children.filter(o=>!poles.includes(o));
  return{uT,uSurge,uC,sand,sea,dress,clear(cx,cz,tz){for(const p of poles)p.visible=Math.hypot(cx-p.position.x,cz+46)>430;const v=!(cz>-90&&tz<-130);for(const o of cloth)o.visible=v}, // never let the banner block the race
    draw(A,t,z,reach){
    for(const [k,mx,co] of still)if(Math.abs(mx.elements[14]-z)<reach)A[k].add(mx,co);
    for(const [x,Z,r,s,sd,co] of fans){if(Math.abs(Z-z)>reach)continue;const hop=calm.matches?0:Math.abs(Math.sin(t*(4+sd*.3)+sd))*(4+uC.value*16);m.makeRotationFromEuler(new T.Euler(0,r,calm.matches?0:Math.sin(t*5+sd)*.12));m.scale(V(s,s,s));m.setPosition(x,land(x,Z)+hop,Z);A.fan.add(m,co)}}};
}
function world(q){
  const T=THREE,R=new T.WebGLRenderer({canvas:$('gl'),antialias:!q,powerPreference:'high-performance'}),S=new T.Scene();
  R.shadowMap.enabled=true;R.shadowMap.type=T.PCFSoftShadowMap;S.fog=new T.Fog('#efcdb0',2400,8200);
  let maps;const sky=hdrSky(q>1?2048:1024);sky.wrapT=T.ClampToEdgeWrapping;
  if(q){
    R.shadowMap.type=T.PCFShadowMap;softShadows(q);
    const n=q>1?256:128;maps={skin:surfaceMaps('skin',n),leather:surfaceMaps('leather',n),cloth:surfaceMaps('cloth',n),concrete:surfaceMaps('concrete',n)};
    const pm=new T.PMREMGenerator(R),e=hdrSky(256,true);S.environment=pm.fromEquirectangular(e).texture;e.dispose();pm.dispose();
  }
  S.add(new T.HemisphereLight('#cfe0ff','#d9a878',q?.35:1.5));
  const key=new T.DirectionalLight('#ffe2b8',q?3.3:2.3),c=key.shadow.camera;key.castShadow=true;key.shadow.mapSize.set(q===1?1024:2048,q===1?1024:2048);if(q)key.shadow.radius=q>1?16:9;c.near=100;c.far=100+REACH;key.shadow.normalBias=1.2;key.shadow.bias=-.0005;S.add(key,key.target);
  const cam=new T.PerspectiveCamera(38,1,5,16000);
  G={R,S,cam,q,key,fx:q?cinePost(q):null,p:actors(S,q,maps),yaw:.55,tx:0,tz:-L,ty:0,d:1100,pitch:.45,grab:0,ratio:Math.min(q===1?1.75:2,devicePixelRatio||1),slow:0,skin:SKIN.map(c=>new T.Color(c)),col:COL.map(c=>new T.Color(c))};
  G.env=beach(S,q,maps,sky);G.dome=skyDome(sky);S.add(G.dome);
  if(q){G.fill=new T.DirectionalLight('#fff0e0',.65);S.add(G.fill,G.fill.target)}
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
/* one hatchling (and its egg): work out each joint, then hand its matrix to the shared parts */
let M;
const EGG=1.12;
function pose(f,t){
  if(!M){M={};for(const k of['r','b','j','a'])M[k]=new THREE.Matrix4()}
  const {r,b,j,a}=M,A=G.p,near=f===champ||shot&&f===shot.v||F.length<=(G.q===1?6:14),P=near?A.hi:A.lo,k=f.s/100,skin=G.skin[f.skin],col=G.col[f.col],ph=f.step*TAU;
  const T=(m,x,y,z)=>m.multiply(a.makeTranslation(x,y,z)),X=(m,v)=>m.multiply(a.makeRotationX(v)),Y=(m,v)=>m.multiply(a.makeRotationY(v)),Z=(m,v)=>m.multiply(a.makeRotationZ(v)),Sc=(m,x,y=x,z=x)=>m.multiply(a.makeScale(x,y,z));
  // the egg: rocks harder and harder, then splits; the lower half stays in the sand
  const ek=f.s0/100*EGG,age=f.age,peek=age<0&&mode==='idle'&&f.peek;
  if(Math.abs(f.nz-G.tz)<1500){
    const rock=age<0&&!peek?Math.sin(t*(mode==='intro'?17:2.2)+f.seed*3)*(mode==='intro'?.07+.1*clamp(phaseT/2,0,1):.05*Math.max(0,Math.sin(t*.8+f.seed))):0,gy=land(f.nx,f.nz);
    r.makeTranslation(f.nx,gy,f.nz);Y(r,f.seed);Sc(r,ek);Z(r,rock+f.tilt);T(r,0,15,0);
    if(age<0&&!peek)P.egg.add(r);
    else{P.cup.add(r);if(!peek&&age<1.5){r.makeTranslation(f.nx+Math.cos(f.seed)*age*70,gy+Math.max(6*ek,ek*20+230*age-420*age*age),f.nz+Math.sin(f.seed)*age*70);X(r,age*7);Sc(r,ek);P.lid.add(r)}}
  }
  if(age<0&&!peek)return;
  const out=f.out,oa=out?t-out.t:0,kd=out?out.k:-1;
  if(kd===0&&oa>2.6)return; // carried away
  const grow=peek?.6:lerp(.5,1,step(0,.7,age)),jump=age>=0&&age<.55?Math.sin(age/.55*Math.PI)*f.s*.55:0,K=k*grow,nap=kd===2?step(0,.6,oa):kd===3&&oa>4?step(4,4.7,oa):0,over=kd===1?step(0,.4,oa):0,held=kd===0,swim=f.swim||0;
  let gy=land(f.x,f.z);if(!held){const sea=tide(f.x,t);if(f.z>-40)gy=Math.max(gy,sea-9*K)}
  if(A.blob&&!held&&!peek&&gy>SEA-1){const z=K*50;r.makeScale(z*.86,1,z);r.setPosition(f.x,gy+.7,f.z);A.blob.add(r)}
  const go=f.go,cheerNow=f.cheer?Math.abs(Math.sin(t*6.5+f.seed)):0,wob=Math.sin(ph)*go;
  if(peek){r.makeTranslation(f.nx,gy+ek*9+Math.sin(t*1.7+f.seed)*2.5*ek,f.nz);Y(r,Math.sin(t*.7+f.seed)*.7);Sc(r,K);X(r,-.95);T(r,0,-4,-8)}
  else{r.makeTranslation(f.x,held?f.hy:gy+jump+cheerNow*f.s*.16+(over>0&&over<1?Math.sin(over*Math.PI)*f.s*.5:0),f.z);Y(r,f.yaw+wob*.13);Sc(r,K*f.bulk,K*f.tall,K);
    if(over){T(r,0,18*over,0);Z(r,Math.PI*over+Math.sin(t*3+f.seed)*.13*over);T(r,0,-18,0)}
    if(held)X(r,.25+Math.sin(t*5)*.1);if(f.cheer)X(r,-.1-cheerNow*.12)}
  b.copy(r);if(!over)T(b,0,(3.2+2.4*Math.abs(Math.cos(ph))*go)*(1-nap)-1.5*nap,0);Z(b,wob*.09);X(b,go*Math.cos(ph*2)*.035);if(nap)Sc(b,1,1+Math.sin(t*2)*.025,1);
  P.shell.add(b,col);P.body.add(b);
  // head: looks about, stretches forward at speed, tucks in for a nap
  j.copy(b);T(j,0,13+go*2-nap*3,33-nap*16);Y(j,peek?0:(Math.sin(t*1.3+f.seed)*.16-wob*.12)*(1-nap)+(f.look||0));X(j,peek?.75:nap*.2-(over?.35*Math.sin(t*7+f.seed):0)-go*.05+(f.cheer?-.05:0));Z(j,Math.sin(t*1.1+f.seed*2)*.06);
  P.head.add(j,skin);const blink=nap>.6||(t*.37+f.seed)%1<.035;if(blink)A.lid.add(j,skin);else A.eye.add(j);
  if(f===champ&&f.crown){b.copy(j);T(b,-9,23,12);Z(b,.35);Sc(b,.95);A.flower.add(b)}
  else if((f.hat||peek)&&!nap&&!over){b.copy(j);T(b,0,18,11);X(b,-.12);Sc(b,.68);P.lid.add(b)}
  // flippers: opposite corners pull together, the way hatchlings scramble
  b.copy(r);if(!over)T(b,0,3+go*2-nap*2,0);
  for(const s of[-1,1]){const i=s>0?1:0,q=ph+(s>0?0:Math.PI),wild=held||over>.5;
    j.copy(b);T(j,s*25,10,20);let sw=Math.cos(q)*.62*go,up=Math.max(0,Math.sin(q))*.5*go-.1;
    if(wild){sw=Math.sin(t*13+s+f.seed)*.5;up=Math.cos(t*13+s*2)*.45}
    if(f.cheer){sw=.35;up=.75+Math.sin(t*13+s)*.45}if(peek){sw=.3;up=.1}sw=lerp(sw,-.95,nap);up=lerp(up,-.12,nap);
    if(swim){sw=Math.cos(t*7+(s>0?0:.5))*.7;up=Math.sin(t*7)*.5}
    Y(j,-s*sw);Z(j,s*up);X(j,Math.sin(q)*.25*go);P.front[i].add(j,skin);
    j.copy(b);T(j,s*20,8,-25);const h=wild?Math.sin(t*15+s*2)*.5:-Math.cos(q)*.5*go;Y(j,-s*h);Z(j,s*(Math.max(0,-Math.sin(q))*.3*go-.08));P.hind[i].add(j,skin)}
}
// seagulls and crabs that get in the way. u runs from -1 (setting off) through 0 (contact) to 2.4 (gone)
function poseGull(x,y,z,yaw,s,flap,bank=0){const A=G.p,m=M.r,j=M.j;m.makeTranslation(x,y,z).multiply(M.a.makeRotationY(yaw)).multiply(M.a.makeRotationZ(bank)).multiply(M.a.makeScale(s,s,s));A.gull.add(m);for(const i of[0,1]){const q=i?1:-1;j.copy(m).multiply(M.a.makeTranslation(q*8,6,4)).multiply(M.a.makeRotationZ(q*(Math.sin(flap)*.62+.12)));A.wing[i].add(j)}}
function poseCrab(x,z,yaw,s,t,snap){const A=G.p,m=M.r,j=M.j;m.makeTranslation(x,land(x,z)+Math.abs(Math.sin(t*16))*4*s,z).multiply(M.a.makeRotationY(yaw)).multiply(M.a.makeRotationZ(Math.sin(t*16)*.08)).multiply(M.a.makeScale(s,s,s));A.crab.add(m);for(const i of[0,1]){const q=i?1:-1;j.copy(m).multiply(M.a.makeTranslation(q*21,18,8)).multiply(M.a.makeRotationZ(q*(.15+snap*.5+Math.sin(t*12+q)*.12)));A.claw[i].add(j)}}
function pests(t){
  for(const e of cast){const v=e.v,u=t-e.at,s=v.s/100;
    if(e.kind===0){const S1=Math.max(.8,s*1.75);let x,y,z,yaw;
      if(u<0){const q=clamp(-u/1.1,0,1);x=v.x+e.dir*330*q;y=land(v.x,v.z)+v.s*.62+20*S1+340*q*q;z=v.z+250*q;yaw=Math.atan2(-e.dir*330,-250)}
      else{const q=u;x=e.x-e.dir*150*q;y=land(e.x,e.z)+v.s*.62+20*S1+150*q*q+30*q;z=e.z-210*q*(1+q*.5);yaw=Math.atan2(-e.dir*150,-260);v.x=x;v.z=z;v.hy=y-v.s*.36-20*S1;v.yaw=yaw}
      poseGull(x,y,z,yaw,S1,t*(u<0&&u>-.5?5:15),-e.dir*.18)}
    else{const S1=Math.max(.42,s*.95);const w=v.s*.62;let x,sn=0;if(u<0){x=v.x+e.dir*(w+300*clamp(-u/1.1,0,1));sn=u>-.25?1:0}else{sn=u<.5?1:0;x=e.x+e.dir*(w+Math.max(0,u-.7)*230)}poseCrab(x,u<0?v.z:e.z,u<.7?-e.dir*.6:0,S1,t,sn)}}
  // a few gulls circle high over the race
  for(let i=0;i<4;i++){const a=t*(.16+i*.03)+i*1.9,R=420+i*130;poseGull(G.tx+Math.cos(a)*R,430+i*55,G.tz+Math.sin(a)*R,-a,.95,t*(i%2?3:5)+i,-.25)}
}
/* ---------- camera ---------- */
const VIEWS=[[.6,.36,1],[-.75,.3,.92],[1.25,.3,.95],[-1.3,.34,1],[2.55,.36,1.12],[.12,.24,.88],[-2.5,.42,1.15]];
let rt=0,shot=null,lastShot=-9;
const lively=()=>!!G&&st.action&&!calm.matches;
function camera(dt){
  const c=G.cam,vf=Math.tan(38*Math.PI/360),hf=vf*c.aspect,won=mode==='won',end=mode==='race'&&T-elp<Math.min(4.5,T*.3)*Math.max(1,rate);let x=0,z=-L,rad=330,ty=size*.25,pitch=.42,d,yawT=null,pace=2.4;
  if(won&&phaseT>.55){x=champ.x;z=champ.z;ty=land(0,0)+champ.s*.34;pitch=.2;d=champ.s*1.25*Math.max(1/vf,.62/hf);pace=2.6;yawT=.42+Math.sin(phaseT*.22)*.35}
  else{
    if(mode==='race'||won){
      const n=Math.min(alive.length,F.length>60?24:7);let a=1e9,b=-1e9,p=1e9,q=-1e9;for(let i=0;i<n;i++){const f=lead[i]||alive[i];a=Math.min(a,f.x);b=Math.max(b,f.x);p=Math.min(p,f.z);q=Math.max(q,f.z)}
      p=Math.max(p,q-420);if(end||won)q=Math.max(q,Math.min(20,q+260));x=(a+b)/2;z=(p+q)/2;rad=clamp(Math.hypot(b-a,q-p)/2+size*1.15,size*2.1,430);ty=land(x,z)+size*.2;pitch=.34;
      if(mode==='race'&&elp<1.4&&rate===1){z=lerp(-L,z,.5);rad=Math.max(rad,300)}
    }else{let m=0;for(const f of F)m=Math.max(m,Math.hypot(f.nx,f.nz+L));rad=clamp(m+size*.9,150,560);ty=land(0,-L);pitch=.4}
    d=Math.max(rad/hf,rad*.62/vf)*1.06;
    if(shot&&(shot.v.out?now-shot.v.out.t>1.25:rt-shot.t0>2)){shot=null;lastShot=rt;G.nextW=rt+1.5}
    if(shot&&!end){const v=shot.v,s=v.s;x=v.x;z=v.z;ty=(v.hy&&v.out?.k===0?v.hy:land(v.x,v.z))+s*.35;pitch=.2;d=s*1.75*Math.max(1/vf,.72/hf);yawT=shot.yaw;pace=5}
    else if(mode==='intro'){yawT=.25;pitch=.3;d*=lerp(1,.66,clamp(phaseT/2.2,0,1))}
    else if(end||won){yawT=G.endYaw??=(Math.sin(G.yaw)>=0?1:-1)*1.12;pitch=.27;pace=3}
    else if(mode==='race'&&lively()){if(rt>(G.nextW||0)&&now>G.grab){G.nextW=rt+rnd(5.2,3.2);let i;do i=Math.random()*VIEWS.length|0;while(i===G.view);G.view=i}const w=VIEWS[G.view??0];yawT=w[0];pitch=w[1];d*=w[2]}
    else if(mode==='race')yawT=.62;
  }
  if(mode==='idle'||mode==='intro')G.endYaw=null;
  if(yawT!=null&&now>G.grab){let q=(yawT-G.yaw)%TAU;if(q>Math.PI)q-=TAU;if(q<-Math.PI)q+=TAU;G.yaw+=q*(1-Math.exp(-dt*(shot?4:lively()?2.1:1)))}
  const e=1-Math.exp(-dt*pace),first=!G.ready;for(const [k,v,w] of[['tx',x],['tz',z,1],['ty',ty],['d',d],['pitch',pitch]]){if(w&&mode==='race')G.tz+=clamp(paceNow,0,900)*dt*.85;G[k]=first?v:lerp(G[k],v,w?1-Math.exp(-dt*Math.max(pace,4)):e)}G.ready=true;
  if(now>G.grab){G.lift=(G.lift||0)*(1-Math.min(1,dt));if(mode==='idle'&&!calm.matches)G.yaw+=dt*.07}
  const pt=clamp(G.pitch+(G.lift||0),.07,1.35),X=G.tx+Math.sin(G.yaw)*Math.cos(pt)*G.d,Zz=G.tz+Math.cos(G.yaw)*Math.cos(pt)*G.d,Yy=Math.max(G.ty+Math.sin(pt)*G.d,Math.max(land(X,Zz),SEA+6)+22);
  c.position.set(X+rnd(shake,-shake),Yy+rnd(shake,-shake),Zz);c.lookAt(G.tx,G.ty,G.tz);c.updateMatrixWorld();
  const E=G.env;E.clear(X,Zz,G.tz);E.sand.position.set(Math.round(G.tx/20)*20,0,Math.round(G.tz/20)*20);E.sea.position.x=E.sand.position.x;G.dome.position.copy(c.position);
  // the sun's shadow follows the action in whole texels, so edges don't crawl
  const k=G.key,half=clamp(G.d*.95,300,1150),q=half*2/k.shadow.mapSize.x,sc=k.shadow.camera;if(Math.abs(sc.right-half)>half*.12){sc.left=sc.bottom=-half;sc.right=sc.top=half;sc.updateProjectionMatrix()}
  v3.set(Math.round(G.tx/q)*q,0,Math.round(G.tz/q)*q);k.target.position.copy(v3);k.position.set(v3.x-620,900,v3.z+640);
  if(G.fill){G.fill.position.copy(c.position).setY(c.position.y+160);G.fill.target.position.set(G.tx,G.ty,G.tz)}
}
function paint(t){
  const {R,S,cam,fx,q}=G;if(!q){R.render(S,cam);return}
  const u=fx.u;G.n=(G.n||0)+1;u.time.value=t;u.eye.value.copy(cam.position);u.foc.value=G.d;u.blur.value=0;
  G.vp??=new THREE.Matrix4();G.vq??=new THREE.Matrix4();G.vp.multiplyMatrices(cam.projectionMatrix,cam.matrixWorldInverse);u.inv.value.copy(G.vp).invert();u.prev.value.copy(G.n>1?G.vq:G.vp);G.vq.copy(G.vp);u.mb.value=calm.matches?0:.35;
  R.setRenderTarget(fx.rt);R.clear();R.render(S,cam);fx.glow(R);R.setRenderTarget(null);R.render(fx.sc,fx.cam);
}

/* ---------- race ---------- */
let F=[],alive=[],lead=[],P=[],cast=[],tracks=[],trackAt=0,mode='idle',T=30,elp=0,ev=[],evi=0,rate=1,paused=false,phaseT=0,cheerLv=.15,shake=0,now=0,size=70,champ=null,wonShown=false,paceNow=0;const HOLD=1.5; // seconds on the splash before the winner's close-up
const widthFor=n=>lerp(280,480,step(20,700,n)),sizeFor=n=>clamp(Math.sqrt(2*widthFor(n)*430/Math.max(1,n))*.72,20,74);
// every name gets its own build: [height, width]. The same name always gets the same one, and it never changes the odds.
const BUILDS=[[1,1],[1.12,.95],[.9,1.08],[1.05,1.06],[1.18,1],[.94,.94],[1,1.12],[1.08,.9]];
function look4(name){let h=2166136261;for(const c of name.toLowerCase())h=Math.imul(h^c.charCodeAt(0),16777619)>>>0;h=(h^(h>>>13))>>>0;const [tall,bulk]=BUILDS[h%BUILDS.length];return{tall,bulk,skin:(h>>>8)%4,hat:(h>>>12)%5===0}}
function muster(list){
  const n=list.length,g=Math.PI*(3-Math.sqrt(5)),spots=shuffle([...Array(n).keys()]);T=st.dur;HW=widthFor(n);L=clamp(95*T,900,6500);size=sizeFor(n);
  const ry=n<9?120:215,rx=HW*(n<9?.62:.86);
  F=list.map((name,i)=>{const r=Math.sqrt((spots[i]+.5)/n),a=spots[i]*g+.4,x=Math.cos(a)*r*rx,z=-L+Math.sin(a)*r*ry;
    // o1, o2: this turtle's own rhythm of sprints and pauses, drawn the same way for everyone
    return{name,x,z,nx:x,nz:z,col:i%10,...look4(name),s:size,s0:size,yaw:0,step:rnd(6),seed:rnd(9),tilt:rnd(.22,-.22),age:-1,go:0,dx:0,dz:0,vx:0,vz:0,o1:rnd(TAU),o2:rnd(TAU),w1:rnd(1,.6),w2:rnd(1,.6),wx:rnd(TAU),lag:0,late:rnd(.55),out:null,look:0,peek:i%3===1||n<4&&i===0}});
  alive=F.slice();lead=alive.slice(0,24);P=[];cast=[];tracks=[];trackAt=0;shot=null;lastShot=-9;champ=null;G?.env.dress();if(G)G.ready=false;
}
function dust(x,z,n,s){const y=land(x,z);for(let i=0;i<n&&P.length<400;i++)P.push({k:0,x,y:y+s*4,z,vx:rnd(70,-70)*s,vy:rnd(80,20)*s,vz:rnd(70,-70)*s,l:rnd(.7,.3),m:.7,r:rnd(7,3)*s})}
function spray(x,z,n,s){const y=SEA+2;for(let i=0;i<n&&P.length<400;i++){const a=rnd(TAU),v=rnd(150,30)*s;P.push({k:1,x:x+Math.cos(a)*14*s,y,z:z+Math.sin(a)*14*s,vx:Math.cos(a)*v,vy:rnd(330,110)*s,vz:Math.sin(a)*v,l:rnd(1.2,.6),m:1.2,r:rnd(3.4,1)*s})}}
function turn(f,to,k){let d=(to-f.yaw)%TAU;if(d>Math.PI)d-=TAU;if(d<-Math.PI)d+=TAU;f.yaw+=d*Math.min(1,k)}
// Turtles drop out steadily until only the finalists are left. Who drops out when was already settled by the draw.
const finalists=n=>n<=3?n:n<=7?3:n<=20?4:5;
function schedule(order,T){
  const n=order.length,k=finalists(n),m=n-k,l=Math.log(n/k);
  ev=order.slice(0,m).map((v,i)=>({v,t:T*(.16+.66*(l?1-Math.log((n-i-1)/k)/l:1))}));for(let i=0;i<ev.length-1;i++)ev[i].t+=(ev[i+1].t-ev[i].t)*rnd(.6);
  // the winner is the last in the drawn order; the other finalists finish behind in that order
  order.slice(m).reverse().forEach((f,i)=>f.lag=i?.2+i*.3+rnd(.14):0);order.slice(0,m).forEach(f=>f.lag=rnd(3,1.5));
}
const WHY=[n=>`A gull carries ${n} back to the nest`,n=>`A crab tips ${n} over`,n=>`${n} stops for a nap`,n=>`${n} heads the wrong way`];
function strand(e){
  const v=e.v;v.out={k:e.kind,t:now};e.at=now;e.x=v.x;e.z=v.z;alive.splice(alive.indexOf(v),1);
  if(e.kind===0){squawk();dust(v.x,v.z,6,v.s/70)}else if(e.kind===1){clack();boing();dust(v.x,v.z,8,v.s/70);if(!calm.matches&&alive.length<30)shake=1.6}else if(e.kind===2)snore();else boing(.14);
  const p=document.createElement('p');p.textContent=WHY[e.kind](v.name);$('feed').append(p);while($('feed').children.length>4)$('feed').firstChild.remove();
  if(v.li){v.li.className='out';$('roster').append(v.li)}
}
function sim(dt,t){
  if(mode==='idle'||mode==='intro'){for(const f of F)f.age=-1;return}
  size+=(clamp(sizeFor(alive.length),20,74)-size)*Math.min(1,dt*.8);
  const hd=Math.min(1.3,T*.14),q=clamp((elp-hd*.5)/(T-hd*.5),0,1),left=T-elp,v=L/(T-hd*.5)*rate,S=clamp(v*1.15/rate,22,115)*(1+clamp(F.length/200,0,1)),end=step(.76,.99,q),amp=S*step(.02,.2,q)*(1-end),wander=(L/(T-hd*.5))/S;
  paceNow=mode==='race'&&q>0?v:0;const lanes=lerp(1,F.length>30?.5:.66,step(.1,.8,q));
  for(const f of F){
    f.age+=dt*(f.age<0?0:1);if(f.age<0&&(elp>f.late*hd*1.5||mode==='won')){f.age=0;crack(.4);pop(.16);if(F.length<150||Math.random()<.2)dust(f.nx,f.nz,3,f.s/80)}
    if(f.out){const o=f.out,a=t-o.t;f.go+=((o.k===3&&a<4?.8:0)-f.go)*Math.min(1,dt*6);if(o.k===3&&a<4){turn(f,Math.PI+(f.seed%1-.5),dt*4);f.x+=Math.sin(f.yaw)*42*dt;f.z+=Math.cos(f.yaw)*42*dt;f.step+=dt*1.5}continue}
    f.s+=(size-f.s)*Math.min(1,dt*2);if(f.age<0)continue;
    if(mode==='won'){swimIn(f,dt,t);continue}
    const E=elp-hd,n=.62*Math.sin(E*wander*.8*f.w1+f.o1)+.38*Math.sin(E*wander*1.5*f.w2+f.o2),z0=f.nz;
    let z=lerp(z0,0,q)+amp*n-end*f.lag*f.s;z=Math.min(z,-left*(L/T)*.3-(f.lag?f.lag*f.s*.8:0));
    f.dx*=1-Math.min(1,dt*1.2);f.dz*=1-Math.min(1,dt*1.6);
    const x=f.nx*lanes+Math.sin(E*wander*.55*f.w2+f.wx)*Math.min(34,S*.4)*step(0,.15,q)*(1-end*.6)+f.dx;z+=f.dz*(1-end);
    const k=Math.min(1,dt*(6+30*end)),ox=f.x,oz=f.z;f.x+=(x-f.x)*k;f.z+=(z-f.z)*Math.min(1,dt*(9+60*end));if(mode==='race'&&elp>=T)f.z=z;
    f.vx+=((f.x-ox)/dt-f.vx)*Math.min(1,dt*6);f.vz+=((f.z-oz)/dt-f.vz)*Math.min(1,dt*6);const sp=Math.hypot(f.vx,f.vz);
    turn(f,Math.atan2(f.vx,Math.max(f.vz,sp*.3)+12),dt*6);f.go+=(clamp(sp/(f.s*.7),.15,1)-f.go)*Math.min(1,dt*6);f.step+=dt*clamp(sp/(f.s*.62),.35,3.3);
    if(F.length<=120&&G?.p.track&&Math.floor(f.step*2)!==f.st2){f.st2=Math.floor(f.step*2);const s=f.st2%2?1:-1,c=Math.cos(f.yaw),sn=Math.sin(f.yaw),w=f.s*.4;tracks[trackAt++%TRACKS]=[f.x+c*s*w,f.z-sn*s*w,f.yaw+s*.6,f.s];if(sp>f.s&&Math.random()<.25)dust(f.x+c*s*w,f.z-sn*s*w,1,f.s/110)}
  }
  // keep shells from overlapping
  alive.sort((a,b)=>a.z-b.z);
  if(mode==='race')for(let i=0;i<alive.length;i++){const a=alive[i];if(a.age<.5)continue;for(let j=i+1;j<alive.length&&alive[j].z-a.z<size*1.05;j++){const b=alive[j];if(b.age<.5)continue;const dx=b.x-a.x,dz=b.z-a.z,w=size*.8;if(Math.abs(dx)<w){const p=(w-Math.abs(dx))*(1-dz/(size*1.05))*Math.min(1,dt*5)*.5*(dx<0?-1:1);a.dx-=p;b.dx+=p}}}
  lead=alive.slice(-24).reverse();
}
// after the finish everyone still racing makes it into the water too
function swimIn(f,dt,t){
  const c=f===champ,goal=c?52+f.s*.2:6+(f.o1*9)%26,sp=c?lerp(170,0,step(goal*.55,goal,f.z)):lerp(f.s*1.5,0,step(goal-40,goal,f.z)*.97);f.z+=sp*dt;if(!c&&Math.abs(f.x-champ.x)<f.s*2.3)f.x+=(f.x<champ.x?-1:1)*70*dt;
  if(f.z>-4&&!f.wet){f.wet=true;spray(f.x,f.z,c?70:16,f.s/60*(c?1:.6));if(!c&&every('dip',200))splash(.2)}
  f.go+=(clamp(sp/60,0,1)-f.go)*Math.min(1,dt*5);f.step+=dt*1.9;f.swim=!c&&f.z>12?1:0;if(!f.cheer)turn(f,0,dt*4);
}
const busy=k=>cast.reduce((n,e)=>n+(e.kind===k&&now-(e.at||now)<1.2),0);
function battle(real){
  elp=Math.min(T,elp+real*rate);
  for(let i=evi;i<ev.length&&ev[i].t-elp<1.1*rate;i++){const e=ev[i];if(e.set)continue;e.set=true;const c=[2,3];if(busy(0)<6)c.push(0,0,0);if(busy(1)<6)c.push(1,1,1);e.kind=c[pick(c.length)];e.dir=Math.random()<.5?-1:1;e.at=now+(e.t-elp)/rate;if(e.kind<2)cast.push(e);
    if(lively()&&rate===1&&!shot&&alive.length<=26&&rt-lastShot>4.2&&T-e.t>5&&T>=15){shot={v:e.v,t0:rt,yaw:(G.yaw%TAU)+(Math.random()<.5?-.5:.5)};if(Math.cos(shot.yaw)<.1)shot.yaw=.7}}
  while(evi<ev.length&&ev[evi].t<=elp)strand(ev[evi++]);
  if(G)G.env.uSurge.value=lerp(0,1.1,step(1.2,0,(T-elp)/rate));
}
function victory(){
  mode='won';phaseT=0;wonShown=false;champ=ev.champ;shot=null;champ.go=1;
  $('ctl').hidden=true;cheerLv=1;fanfare();if(!calm.matches)shake=3;
  st.log.push({name:champ.name,of:F.length,removed:false});save();
}
function start(){
  let list=names();const er=$('err');er.hidden=true;
  if(list.length<2){er.textContent=list.length?'Only one name left. Add at least one more to race.':'Add at least two names first.';er.hidden=false;if(document.fullscreenElement||!$('win').hidden){$('msg').textContent=er.textContent;$('msg').hidden=false}return}
  list=list.slice(0,MAX);audio();readTime();elp=0;evi=0;rate=1;paused=false;$('pause').textContent='Pause';muster(list);
  const order=shuffle(F.slice());schedule(order,T);ev.champ=order.at(-1); // the whole order is drawn here, every name with the same chance
  const ul=$('roster');ul.textContent='';for(const f of F){f.li=document.createElement('li');f.li.textContent=f.name;ul.append(f.li)}
  $('feed').textContent='';$('win').hidden=true;$('hud').hidden=false;$('setup').hidden=true;$('fight').hidden=false;$('ctl').hidden=true;if(G)G.env.uSurge.value=0;
  mode='intro';phaseT=0;lastN=0;lastTick=99;sprint=false;beat=0;nextBeat=0;save();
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
  $('again').textContent=e.removed?`Start round ${st.log.length+1}`:'Race again';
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
    if(mode==='intro'){const n=3-Math.floor(phaseT/.75);if(n!==lastN){lastN=n;if(n>0){shout(n);drum(0,.5);crack(.6)}else{mode='race';phaseT=0;shout('Hatch!');horn();$('ctl').hidden=false;cheerLv=.8}}}
    else if(mode==='race'){if(phaseT>.8&&!$('shout').hidden)shout('');battle(real)}
    if(mode==='won'){
      if(phaseT<HOLD)shout(phaseT>.12&&phaseT<HOLD-.25?'Splash!':'');
      if(phaseT>.9){champ.cheer=true;champ.crown=true;if(G)turn(champ,G.yaw,dt*6);if(!calm.matches&&every('hop',480))spray(champ.x,champ.z,7,champ.s/95)}
      if(phaseT>HOLD+.6&&!wonShown)showWin();
      if(phaseT>.6&&!calm.matches&&P.length<220)for(let i=0;i<2;i++)P.push({k:2,x:champ.x+rnd(170,-170),y:rnd(240,170),z:champ.z+rnd(170,-170),vx:rnd(20,-20),vy:rnd(-45,-80),vz:rnd(20,-20),l:6,m:6,r:rnd(3.2,1.7),c:COL[Math.random()*10|0],a:rnd(6)});
    }
    const n=Math.min(6,Math.ceil(real/.034))||1,h=Math.min(real/n,.04);for(let i=0;i<n;i++)sim(h,now);
    if(mode==='race'&&elp>=T)victory();
    for(const p of P){p.l-=dt;p.x+=p.vx*dt;p.y+=p.vy*dt;p.z+=p.vz*dt;if(p.k===1)p.vy-=620*dt;if(p.k===0){p.vx*=1-dt*3;p.vy-=160*dt;p.vz*=1-dt*3}}
    P=P.filter(p=>p.l>0&&p.y>(p.k===1?SEA-2:-60));cast=cast.filter(e=>!e.v.out||now-e.at<2.6);
    cheerLv+=((mode==='won'?.8:mode==='race'?(T-elp<8?.6:.25):.04)-cheerLv)*Math.min(1,dt*.9);shake*=1-Math.min(1,dt*8);
  }
  music();
  render(now,dt);hud();
}
const cut=s=>s.length>16?s.slice(0,15)+'…':s;
let m4,co,v3;
function render(t,dt){
  if(!G||!G.live)return;m4??=new THREE.Matrix4();co??=new THREE.Color();v3??=V(0,0,0);
  camera(dt);const E=G.env,Q=G.p;E.uT.value=t;E.uC.value=calm.matches?0:cheerLv;
  const reach=G.d+1500;E.draw(Q,t,G.tz,G.q===1?reach*.7:reach);
  for(const f of F)if(Math.abs(f.z-G.tz)<G.d+900||Math.abs(f.nz-G.tz)<1500)pose(f,t);
  if(!M)return;pests(t);
  if(Q.track)for(const k of tracks)if(k&&Math.abs(k[1]-G.tz)<1100&&k[1]<-24){m4.makeRotationY(k[2]);m4.scale(v3.set(k[3]*.17,1,k[3]*.09));m4.setPosition(k[0],land(k[0],k[1])+.5,k[1]);Q.track.add(m4)}
  for(const p of P){const q=p.k===2?Q.chip:p.k?Q.drop:Q.dust,r=p.k===2?p.r:p.r*clamp(p.l/p.m,.05,1);
    if(p.k===2){m4.makeRotationFromEuler(new THREE.Euler(t*3+p.a,t*2+p.a,p.a));m4.scale(v3.set(r*2,r*.2,r))}else m4.makeScale(r,r,r);
    m4.setPosition(p.x,p.y,p.z);q.add(m4,p.k===2?co.set(p.c):p.k?null:co.set('#e8c496'))}
  G.all??=(function all(o){return!o?[]:o.flush?[o]:Object.values(o).flatMap(all)})(Q);for(const q of G.all)q.flush();
  paint(t);
  // name tags, drawn flat on top so they stay sharp
  ctx.setTransform(D,0,0,D,0,0);ctx.clearRect(0,0,W,H);if(mode==='won')return;
  const racing=mode==='race',first=racing&&elp>T*.12?lead[0]:null,show=F.length<=60?F:racing?lead.slice(0,alive.length<=60?24:3):[],tags=[];
  for(const f of show){const o=f.out;if(o&&(t-o.t>2.4))continue;const y0=o?.k===0?f.hy:land(f.x,f.z);v3.set(f.x,y0+f.s*(f.age<0?.62:.6),f.z).project(G.cam);if(v3.z>1||Math.abs(v3.x)>1.1)continue;
    const x=(v3.x+1)*W/2,y=(1-v3.y)*H/2,d=v3.z;v3.set(f.x,y0,f.z).project(G.cam);tags.push([d,x,y,Math.abs((1-v3.y)*H/2-y),f])}
  tags.sort((a,b)=>b[0]-a[0]);ctx.textAlign='center';ctx.lineJoin='round';
  for(const [,x,y,h,f] of tags){const px=clamp(h*.4,12,19);ctx.font=`800 ${px}px "Barlow",system-ui,sans-serif`;ctx.globalAlpha=f.out?.7:1;
    ctx.strokeStyle='#0d2b33';ctx.lineWidth=4;ctx.fillStyle=f===first?'#ffd84a':'#fff';const n=cut(f.name)+(f.out?.k===2?' zZz'.slice(0,2+Math.floor(t*2)%3):'');ctx.strokeText(n,x,y-5);ctx.fillText(n,x,y-5)}
  ctx.globalAlpha=1;
}
function set(id,v){const e=$(id);if(e.textContent!==v)e.textContent=v}
function hud(){
  const run=mode!=='idle',left=run?T-elp:st.dur;
  set('clock',fmt(left));$('bar').firstChild.style.transform=`scaleX(${run?left/T:1})`;$('hud').classList.toggle('last',mode==='race'&&left<=5);
  const n=alive.length;set('left',!run?`${n} ${n===1?'egg':'eggs'} in the nest`:n<=finalists(F.length)&&mode==='race'?'Final sprint':mode==='won'?'Home at last':`${n} still racing`);
  if(run)set('rhead',`${n} of ${F.length} still racing`);
}

/* ---------- panel ---------- */
const PRE=[[10,'10 s'],[20,'20 s'],[30,'30 s'],[60,'1 min'],[120,'2 min'],[300,'5 min']];
function save(){try{localStorage.setItem(KEY,JSON.stringify(st));localStorage.setItem(SHARED,st.text)}catch{}}
function readTime(){st.dur=clamp(Math.round((+$('mins').value||0)*60+(+$('secs').value||0)),5,3600);showTime()}
function showTime(){$('mins').value=Math.floor(st.dur/60);$('secs').value=st.dur%60;marks()}
function marks(){for(const b of $('pre').children)b.setAttribute('aria-pressed',+b.dataset.s===st.dur)}
function draw(){ // everything in the side panel
  const a=names(),dup=a.length-new Set(a).size;set('count',`Names (${a.length})`);
  set('hint',a.length>MAX?`Only the first ${MAX.toLocaleString()} names will race.`:dup?`${dup} repeated ${dup===1?'name':'names'}. Each copy races, so repeats have a better chance.`:st.text===SAMPLE?'Sample names. Paste your own list over them.':'One name per line.');
  $('dedupe').hidden=!dup;$('start').textContent=st.log.length?`Start round ${st.log.length+1}`:'Start the race';
  $('hist').hidden=!st.log.length;const ol=$('log');ol.textContent='';
  st.log.map((e,i)=>[e,i]).reverse().forEach(([e,i])=>{const li=document.createElement('li'),d=document.createElement('div'),b=document.createElement('b'),s=document.createElement('span');
    b.textContent=e.name;s.textContent=`Round ${i+1}, beat ${e.of-1}${e.removed?', removed from list':''}`;d.append(b,s);li.append(d);
    if(e.removed){const x=document.createElement('button');x.className='link';x.textContent='Put back';x.onclick=()=>toggleOut(e);li.append(x)}ol.append(li)});
}
function preview(){if(mode==='idle'){elp=0;if(G)G.env.uSurge.value=0;muster(names().slice(0,MAX))}}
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
function pause(){if(mode!=='race')return;paused=!paused;$('pause').textContent=paused?'Resume':'Pause';shout(paused?'Paused':'')}
$('pause').onclick=pause;
$('skip').onclick=()=>{if(mode!=='race')return;if(paused)pause();rate=Math.max(1,(T-elp)/2)};
function sound(on){st.sound=on;$('muted').setAttribute('aria-pressed',on);$('vol').value=Math.round((on?st.vol:0)*100);if(ac)master.gain.setTargetAtTime(level(),ac.currentTime,.02);save()}
$('vol').addEventListener('input',()=>{const v=$('vol').value/100;if(v)st.vol=v;audio();sound(v>0)});
$('vol').addEventListener('change',()=>{if(mode!=='race')bar(784)});
$('drums').addEventListener('change',()=>{st.drums=$('drums').checked;save()});
if(calm.matches){$('action').disabled=true;$('actionnote').textContent='Off because this device is set to reduce motion.'}
$('action').addEventListener('change',()=>{st.action=$('action').checked;shot=null;save()});
$('test').onclick=()=>{audio();if(!st.sound)sound(true);horn();setTimeout(squawk,500);setTimeout(()=>splash(.5),1100)};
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
const FILES={three:'../vendor/three-0.160.0.min.js',models:'turtles-models.js'},local=window.trustedTypes?.createPolicy('local-files',{createScriptURL:k=>{if(!Object.hasOwn(FILES,k))throw new TypeError('blocked');return FILES[k]}})??{createScriptURL:k=>FILES[k]};
function script(k){return new Promise((ok,no)=>{const e=document.createElement('script');e.src=local.createScriptURL(k);e.onload=ok;e.onerror=()=>no(new Error('a game file did not load'));document.head.append(e)})}
// The level being tried is written down first, so if the page crashes the next visit starts one level lower.
const GFX='turtles-gfx-1',mem={get(){try{return JSON.parse(localStorage.getItem(GFX))||{}}catch{return{}}},set(v){try{localStorage.setItem(GFX,JSON.stringify(v))}catch{}}};
const say=t=>{$('no3d').hidden=!t;$('no3d').textContent=t};
async function load3d(){
  $('start').disabled=true;say('Loading the beach…');
  try{
    await wait(60);const was=mem.get();let drop=(was.drop||0)+(was.trying?1:0);
    if(!window.THREE)await within(script('three'),45000);
    if(!window.TURTLES)await within(script('models'),45000);
    const top=st.gfx==null||st.gfx==='auto'?(phone?1:2):+st.gfx;
    for(let q=Math.max(0,top-drop);;q--){
      mem.set({drop:top-q,trying:true});say(q?'Waiting for sunrise…':'Drawing the turtles…');await wait(60);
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
  }catch(e){reset3d();mem.set({});console.warn(e);say(`The 3D beach couldn't start (${String(e.message||e).slice(0,120)}). The draw still works: press Start.`)}
  $('start').disabled=false;
}
function flatPicture(){const gl=G.R.getContext(),w=gl.drawingBufferWidth,b=new Uint8Array(w*4);gl.readPixels(0,gl.drawingBufferHeight>>1,w,1,gl.RGBA,gl.UNSIGNED_BYTE,b);for(let i=4;i<b.length;i+=4)if(Math.abs(b[i]-b[0])>12)return false;return true}
function reset3d(){const g=G;G=null;part.ink=null;try{g?.R.dispose();g?.R.forceContextLoss()}catch{}const o=$('gl'),n=o.cloneNode();o.replaceWith(n)}
$('gfx').addEventListener('change',()=>{st.gfx=$('gfx').value;save();mem.set({});shot=null;reset3d();load3d()});
addEventListener('pagehide',()=>{const v=mem.get();if(v.trying)mem.set({drop:v.drop})}); // leaving early is not a crash
boot();
}
